'use strict';
const ExcelIO = (function () {
  const EVENT_TYPE_NAMES = {
    study: 'Cuộc họp',
    homework: 'Việc cần nộp',
    deadline: 'Deadline',
    exam: 'Lịch hẹn',
    work: 'Làm thêm',
    personal: 'Cá nhân',
    fun: 'Giải trí',
    group: 'Sự kiện nhóm'
  };
  const EVENT_TYPE_COLORS = {
    study: '#3F4FB5',
    homework: '#2B5EA3',
    deadline: '#D97368',
    exam: '#7E4062',
    work: '#C08A5E',
    personal: '#236E52',
    fun: '#246B60',
    group: '#8A5E08'
  };
  function tIO(text) {
    if (window.UniI18n && typeof window.UniI18n.t === 'function') {
      return window.UniI18n.t(text);
    }
    return text;
  }
  /* ---------- 1. KIỂM TRA THƯ VIỆN & TẢI FILE ---------- */
  function checkLib() {
    if (!window.XLSX) {
      toast(tIO('Không tải được thư viện Excel (SheetJS). Bạn vẫn có thể dùng định dạng CSV / ICS / OneNote ngoại tuyến.'), 'error');
      return false;
    }
    return true;
  }
  function downloadBlob(content, filename, mimeType) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 150);
    toast(tIO('Yay! Đã xuất file') + ' ' + filename + ' ' + tIO('thành công.'));
  }
  function downloadWorkbook(wb, filename) {
    XLSX.writeFile(wb, filename);
    toast(tIO('Yay! Đã xuất file') + ' ' + filename + ' ' + tIO('thành công.'));
  }
  /* ---------- 2. TIỆN ÍCH CHUẨN HÓA, CSV, ZIP, QUOTED-PRINTABLE ---------- */
  function normalizeKey(key) {
    return String(key == null ? '' : key)
      .toLowerCase()
      .replace(/đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }
  function pick(row, candidates) {
    const keys = Object.keys(row || {});
    for (const cand of candidates) {
      const target = normalizeKey(cand);
      const found = keys.find(k => normalizeKey(k) === target);
      if (found !== undefined) return row[found];
    }
    return '';
  }
  function pad2(num) {
    return String(num).padStart(2, '0');
  }
  function csvEscapeCell(val) {
    const str = String(val == null ? '' : val);
    if (/[",\r\n]/.test(str)) return '"' + str.replace(/"/g, '""') + '"';
    return str;
  }
  function toCsvText(headers, rows) {
    const lines = [headers.map(csvEscapeCell).join(',')];
    rows.forEach(row => {
      lines.push(headers.map(h => csvEscapeCell(row[h])).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
  }
  function parseCsvText(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    const matrix = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell);
        if (row.some(c => c.trim() !== '')) matrix.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
    if (cell.length || row.length) {
      row.push(cell);
      if (row.some(c => c.trim() !== '')) matrix.push(row);
    }
    if (matrix.length < 2) return [];
    const headers = matrix[0].map(h => h.trim());
    return matrix.slice(1).map(cols => {
      const obj = {};
      headers.forEach((h, idx) => {
        if (h) obj[h] = cols[idx] !== undefined ? cols[idx].trim() : '';
      });
      return obj;
    });
  }
  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(String(e.target.result || ''));
      reader.onerror = () => reject(new Error(tIO('Không đọc được tệp văn bản')));
      reader.readAsText(file, 'utf-8');
    });
  }
  function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.onerror = () => reject(new Error(tIO('Không đọc được tệp nhị phân')));
      reader.readAsArrayBuffer(file);
    });
  }
  async function inflateRawBytes(bytes) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error(tIO('Trình duyệt không hỗ trợ giải nén ZIP trực tiếp. Hãy giải nén và chọn các file .ics.'));
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const outBuf = await new Response(stream).arrayBuffer();
    return new Uint8Array(outBuf);
  }
  /** Giải nén các file lịch trình văn bản (.ics/.csv/.html/.mht/.txt/.md) từ gói .zip (VD: Google Calendar Export) */
  async function extractZipTextFiles(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    const decoder = new TextDecoder('utf-8');
    const results = [];
    // Tìm End of Central Directory (0x06054b50)
    let eocdOffset = -1;
    const minSearch = Math.max(0, bytes.length - 65557);
    for (let pos = bytes.length - 22; pos >= minSearch; pos--) {
      if (view.getUint32(pos, true) === 0x06054b50) {
        eocdOffset = pos;
        break;
      }
    }
    const entries = [];
    if (eocdOffset !== -1) {
      const cdCount = view.getUint16(eocdOffset + 10, true);
      let cdPos = view.getUint32(eocdOffset + 16, true);
      for (let idx = 0; idx < cdCount && cdPos + 46 <= bytes.length; idx++) {
        if (view.getUint32(cdPos, true) !== 0x02014b50) break;
        const method = view.getUint16(cdPos + 10, true);
        const compSize = view.getUint32(cdPos + 20, true);
        const nameLen = view.getUint16(cdPos + 28, true);
        const extraLen = view.getUint16(cdPos + 30, true);
        const commentLen = view.getUint16(cdPos + 32, true);
        const localHeaderOffset = view.getUint32(cdPos + 42, true);
        const name = decoder.decode(bytes.subarray(cdPos + 46, cdPos + 46 + nameLen));
        entries.push({ name: name, method: method, compSize: compSize, localHeaderOffset: localHeaderOffset });
        cdPos += 46 + nameLen + extraLen + commentLen;
      }
    } else {
      // Dự phòng duyệt theo Local File Header (0x04034b50)
      let pos = 0;
      while (pos + 30 <= bytes.length && view.getUint32(pos, true) === 0x04034b50) {
        const method = view.getUint16(pos + 8, true);
        const compSize = view.getUint32(pos + 18, true);
        const nameLen = view.getUint16(pos + 26, true);
        const extraLen = view.getUint16(pos + 28, true);
        const name = decoder.decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
        entries.push({ name: name, method: method, compSize: compSize, localHeaderOffset: pos });
        pos += 30 + nameLen + extraLen + compSize;
      }
    }
    const supportedExt = /\.(ics|ical|ifb|icalendar|csv|html|htm|mht|mhtml|txt|md)$/i;
    for (const entry of entries) {
      if (!entry.name || entry.name.endsWith('/') || entry.name.startsWith('__MACOSX/')) continue;
      if (!supportedExt.test(entry.name)) continue;
      const lh = entry.localHeaderOffset;
      if (lh + 30 > bytes.length || view.getUint32(lh, true) !== 0x04034b50) continue;
      const lhNameLen = view.getUint16(lh + 26, true);
      const lhExtraLen = view.getUint16(lh + 28, true);
      const dataStart = lh + 30 + lhNameLen + lhExtraLen;
      const dataEnd = dataStart + entry.compSize;
      if (dataEnd > bytes.length) continue;
      const rawSlice = bytes.subarray(dataStart, dataEnd);
      let fileBytes = null;
      if (entry.method === 0) {
        fileBytes = rawSlice;
      } else if (entry.method === 8) {
        fileBytes = await inflateRawBytes(rawSlice);
      }
      if (fileBytes) {
        results.push({ name: entry.name, text: decoder.decode(fileBytes) });
      }
    }
    return results;
  }
  /** Giải mã quoted-printable (OneNote .mht / .mhtml) */
  function decodeQuotedPrintable(str) {
    const cleaned = String(str || '').replace(/=\r?\n/g, '');
    const byteList = [];
    for (let i = 0; i < cleaned.length; i++) {
      if (cleaned[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(cleaned.slice(i + 1, i + 3))) {
        byteList.push(parseInt(cleaned.slice(i + 1, i + 3), 16));
        i += 2;
      } else {
        const code = cleaned.charCodeAt(i);
        if (code < 128) byteList.push(code);
        else {
          const encoded = new TextEncoder().encode(cleaned[i]);
          encoded.forEach(b => byteList.push(b));
        }
      }
    }
    try {
      return new TextDecoder('utf-8').decode(new Uint8Array(byteList));
    } catch (err) {
      return cleaned;
    }
  }
  function extractMhtmlHtml(raw) {
    const text = String(raw || '');
    const boundaryMatch = text.match(/boundary="?([^"\r\n;]+)"?/i);
    if (!boundaryMatch) {
      return /Content-Transfer-Encoding:\s*quoted-printable/i.test(text) ? decodeQuotedPrintable(text) : text;
    }
    const boundary = boundaryMatch[1];
    const parts = text.split('--' + boundary);
    for (const part of parts) {
      if (/Content-Type:\s*text\/html/i.test(part)) {
        const splitIdx = part.search(/\r?\n\r?\n/);
        if (splitIdx === -1) continue;
        const headers = part.slice(0, splitIdx);
        let body = part.slice(splitIdx).replace(/^\r?\n\r?\n/, '');
        if (/Content-Transfer-Encoding:\s*quoted-printable/i.test(headers)) {
          body = decodeQuotedPrintable(body);
        } else if (/Content-Transfer-Encoding:\s*base64/i.test(headers)) {
          try {
            const bin = atob(body.replace(/\s+/g, ''));
            const arr = Uint8Array.from(bin, c => c.charCodeAt(0));
            body = new TextDecoder('utf-8').decode(arr);
          } catch (err) { /* keep raw */ }
        }
        return body;
      }
    }
    return text;
  }
  /* ---------- 3. PHÂN TÍCH NGÀY & GIỜ ĐA ĐỊNH DẠNG ---------- */
  function parseExcelDate(value, preferMDY) {
    if (value === '' || value == null) return '';
    let candidate = '';
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      candidate = value.getFullYear() + '-' + pad2(value.getMonth() + 1) + '-' + pad2(value.getDate());
    } else if (typeof value === 'number') {
      const d = window.XLSX && XLSX.SSF ? XLSX.SSF.parse_date_code(value) : null;
      if (d) candidate = d.y + '-' + pad2(d.m) + '-' + pad2(d.d);
    } else {
      const str = String(value).trim();
      let m = str.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
      if (m) {
        candidate = m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
      } else {
        m = str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
        if (m) {
          const p1 = Number(m[1]), p2 = Number(m[2]), yr = m[3];
          if (preferMDY && p1 <= 12 && p2 <= 31) {
            candidate = yr + '-' + pad2(p1) + '-' + pad2(p2);
          } else if (p2 > 12 && p1 <= 12) {
            candidate = yr + '-' + pad2(p1) + '-' + pad2(p2);
          } else {
            candidate = yr + '-' + pad2(p2) + '-' + pad2(p1);
          }
        }
      }
    }
    return isValidDateStr(candidate) ? candidate : '';
  }
  function excelTime(v) {
    if (typeof v === 'number' && !Number.isNaN(v)) {
      const min = Math.min(23 * 60 + 59, Math.max(0, Math.round((((v % 1) + 1) % 1) * 1440)));
      return pad2(Math.floor(min / 60)) + ':' + pad2(min % 60);
    }
    return String(v == null ? '' : v).trim();
  }
  function parseValidTime(str) {
    const raw = String(str || '').trim();
    if (!raw) return '';
    // Hỗ trợ 12h AM/PM (Google Calendar CSV: "9:30 AM", "02:15:00 PM")
    const ampm = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
    if (ampm) {
      let hh = Number(ampm[1]);
      const mm = Number(ampm[2]);
      const suffix = ampm[3].toUpperCase();
      if (hh < 1 || hh > 12 || mm < 0 || mm > 59) return '';
      if (suffix === 'AM' && hh === 12) hh = 0;
      if (suffix === 'PM' && hh !== 12) hh += 12;
      return pad2(hh) + ':' + pad2(mm);
    }
    // Hỗ trợ 24h ("08:30", "8:30:00", "8h30")
    const m = raw.match(/^(\d{1,2})[:hH](\d{2})(?::\d{2})?$/);
    if (!m) return '';
    const hh = Number(m[1]), mm = Number(m[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
    return pad2(hh) + ':' + pad2(mm);
  }
  function addMinutesToTime(hhmm, deltaMins) {
    const parts = hhmm.split(':').map(Number);
    const total = parts[0] * 60 + parts[1] + deltaMins;
    const clamped = Math.min(23 * 60 + 59, Math.max(0, total));
    return pad2(Math.floor(clamped / 60)) + ':' + pad2(clamped % 60);
  }
  function guessEventType(title, categoryHint) {
    const hay = normalizeKey(String(title || '') + ' ' + String(categoryHint || ''));
    if (/sinhnhat|birthday|canhan|personal|kham|bacsi|giaodinh/.test(hay)) return 'personal';
    if (/deadline|hanchot|due|nopbai|submission/.test(hay)) return 'deadline';
    if (/thi|exam|kiemtra|lichhen|appointment|interview|phongvan/.test(hay)) return 'exam';
    if (/baitap|homework|assignment|lab|thuchanh/.test(hay)) return 'homework';
    if (/lamthem|parttime|ca\s*lam|shift|work/.test(hay)) return 'work';
    if (/nhom|group|team|clb|club/.test(hay)) return 'group';
    if (/giaitri|fun|xemphim|movie|du\s*lich|party|concert/.test(hay)) return 'fun';
    return 'study';
  }
  function mapEventType(rawType, title) {
    const typeMap = {
      'cuộc họp': 'study', 'việc cần nộp': 'homework', 'lịch hẹn': 'exam',
      'lịch học': 'study', 'bài tập': 'homework', 'deadline': 'deadline',
      'thi cử': 'exam', 'làm thêm': 'work', 'cá nhân': 'personal',
      'giải trí': 'fun', 'sự kiện nhóm': 'group',
      'study': 'study', 'homework': 'homework', 'exam': 'exam',
      'work': 'work', 'personal': 'personal', 'fun': 'fun', 'group': 'group',
      'meeting': 'study', 'class': 'study', 'assignment': 'homework',
      'deliverable': 'homework', 'appointment': 'exam', 'part-time work': 'work',
      'entertainment': 'fun', 'leisure': 'fun', 'group event': 'group'
    };
    const key = String(rawType || '').trim().toLowerCase();
    if (key && typeMap[key]) return typeMap[key];
    return guessEventType(title, rawType);
  }
  /* ---------- 4. XUẤT FILE EXPENSE (EXCEL NHIỀU SHEET / CSV / MẪU) ---------- */
  function buildTransactionRows(transactions, categories) {
    return (transactions || []).map(t => {
      const cat = (categories || []).find(c => c.id === t.categoryId);
      return {
        'Tên giao dịch': t.name,
        'Số tiền': Number(t.amount),
        'Loại': t.type === 'income' ? 'Thu' : 'Chi',
        'Ngày': t.date,
        'Danh mục': cat ? cat.name : '',
        'Ví / Tài khoản': t.wallet || '',
        'Ghi chú': t.note || '',
        'Tags': (t.tags || []).join(', ')
      };
    });
  }
  /** Xuất toàn bộ dữ liệu Expense ra Excel nhiều sheet (Giao dịch, Tổng quan, Ngân sách, Danh mục) */
  function exportTransactions(transactions, categories, budgets, wallets) {
    if (!checkLib()) return;
    const txs = transactions || UniDB.getTransactions();
    const cats = categories || UniDB.getCategories();
    const bgs = budgets || (typeof UniDB !== 'undefined' ? UniDB.getBudgets() : []);
    const txHeaders = ['Tên giao dịch', 'Số tiền', 'Loại', 'Ngày', 'Danh mục', 'Ví / Tài khoản', 'Ghi chú', 'Tags'];
    const txRows = buildTransactionRows(txs, cats);
    const wsTx = XLSX.utils.json_to_sheet(txRows, { header: txHeaders });
    wsTx['!cols'] = [{ wch: 26 }, { wch: 15 }, { wch: 8 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 24 }, { wch: 18 }];
    // Sheet 2: Tổng quan thu chi & phân bổ theo danh mục
    const totalIncome = txs.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
    const totalExpense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
    const summaryRows = [
      { 'Chỉ số': 'Tổng thu (VND)', 'Giá trị': totalIncome, 'Ghi chú': txs.filter(t => t.type === 'income').length + ' giao dịch' },
      { 'Chỉ số': 'Tổng chi (VND)', 'Giá trị': totalExpense, 'Ghi chú': txs.filter(t => t.type === 'expense').length + ' giao dịch' },
      { 'Chỉ số': 'Số dư ròng (VND)', 'Giá trị': totalIncome - totalExpense, 'Ghi chú': 'Ngày xuất: ' + todayStr() },
      { 'Chỉ số': '', 'Giá trị': '', 'Ghi chú': '' },
      { 'Chỉ số': '--- CHI TIÊU THEO DANH MỤC ---', 'Giá trị': '', 'Ghi chú': '' }
    ];
    const catTotals = {};
    txs.filter(t => t.type === 'expense').forEach(t => {
      const cat = cats.find(c => c.id === t.categoryId);
      const label = cat ? cat.name : 'Khác';
      catTotals[label] = (catTotals[label] || 0) + Number(t.amount || 0);
    });
    Object.entries(catTotals).sort((a, b) => b[1] - a[1]).forEach(([name, total]) => {
      const pct = totalExpense > 0 ? Math.round((total / totalExpense) * 100) + '%' : '0%';
      summaryRows.push({ 'Chỉ số': name, 'Giá trị': total, 'Ghi chú': pct });
    });
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows, { header: ['Chỉ số', 'Giá trị', 'Ghi chú'] });
    wsSummary['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 24 }];
    // Sheet 3: Ngân sách
    const budgetHeaders = ['Tháng', 'Danh mục', 'Hạn mức', 'Đã chi', 'Còn lại'];
    const budgetRows = bgs.map(b => {
      const cat = cats.find(c => c.id === b.categoryId);
      const spent = txs
        .filter(t => t.type === 'expense' && t.categoryId === b.categoryId && monthStrOf(t.date) === b.month)
        .reduce((s, t) => s + Number(t.amount || 0), 0);
      return {
        'Tháng': b.month,
        'Danh mục': cat ? cat.name : b.categoryId,
        'Hạn mức': Number(b.limit || 0),
        'Đã chi': spent,
        'Còn lại': Number(b.limit || 0) - spent
      };
    });
    const wsBudget = XLSX.utils.json_to_sheet(budgetRows, { header: budgetHeaders });
    wsBudget['!cols'] = [{ wch: 12 }, { wch: 18 }, { wch: 15 }, { wch: 15 }, { wch: 15 }];
    // Sheet 4: Danh mục
    const catHeaders = ['Tên danh mục', 'Loại', 'Biểu tượng', 'Màu'];
    const catRows = cats.map(c => ({
      'Tên danh mục': c.name,
      'Loại': c.type === 'income' ? 'Thu' : 'Chi',
      'Biểu tượng': c.icon || '',
      'Màu': c.color || ''
    }));
    const wsCat = XLSX.utils.json_to_sheet(catRows, { header: catHeaders });
    wsCat['!cols'] = [{ wch: 20 }, { wch: 10 }, { wch: 12 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsTx, 'Giao dịch');
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Tổng quan');
    XLSX.utils.book_append_sheet(wb, wsBudget, 'Ngân sách');
    XLSX.utils.book_append_sheet(wb, wsCat, 'Danh mục');
    downloadWorkbook(wb, 'unispace_chi_tieu_' + todayStr() + '.xlsx');
  }
  /** Xuất giao dịch ra file CSV UTF-8 BOM (hoạt động cả khi ngoại tuyến) */
  function exportTransactionsCSV(transactions, categories) {
    const txs = transactions || UniDB.getTransactions();
    const cats = categories || UniDB.getCategories();
    const headers = ['Tên giao dịch', 'Số tiền', 'Loại', 'Ngày', 'Danh mục', 'Ví / Tài khoản', 'Ghi chú', 'Tags'];
    const rows = buildTransactionRows(txs, cats);
    downloadBlob(toCsvText(headers, rows), 'unispace_chi_tieu_' + todayStr() + '.csv', 'text/csv;charset=utf-8');
  }
  /** Tải file Excel mẫu cho Expense */
  function downloadExpenseTemplate() {
    const sampleRows = [
      { 'Tên giao dịch': 'Lương tháng', 'Số tiền': 8000000, 'Loại': 'Thu', 'Ngày': todayStr(), 'Danh mục': 'Lương', 'Ví / Tài khoản': 'MBbank', 'Ghi chú': 'Thu nhập cố định', 'Tags': 'luong' },
      { 'Tên giao dịch': 'Cơm trưa văn phòng', 'Số tiền': 45000, 'Loại': 'Chi', 'Ngày': todayStr(), 'Danh mục': 'Ăn uống', 'Ví / Tài khoản': 'Ví MoMo', 'Ghi chú': 'Ăn cùng đồng nghiệp', 'Tags': 'an-uong' },
      { 'Tên giao dịch': 'Đổ xăng xe máy', 'Số tiền': 70000, 'Loại': 'Chi', 'Ngày': todayStr(), 'Danh mục': 'Di chuyển', 'Ví / Tài khoản': 'Ví tiền mặt', 'Ghi chú': '', 'Tags': 'di-chuyen' }
    ];
    const headers = ['Tên giao dịch', 'Số tiền', 'Loại', 'Ngày', 'Danh mục', 'Ví / Tài khoản', 'Ghi chú', 'Tags'];
    if (window.XLSX) {
      const ws = XLSX.utils.json_to_sheet(sampleRows, { header: headers });
      ws['!cols'] = [{ wch: 24 }, { wch: 14 }, { wch: 8 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 24 }, { wch: 14 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Giao dịch');
      downloadWorkbook(wb, 'unispace_mau_chi_tieu.xlsx');
    } else {
      downloadBlob(toCsvText(headers, sampleRows), 'unispace_mau_chi_tieu.csv', 'text/csv;charset=utf-8');
    }
  }
  /* ---------- 5. XUẤT FILE SCHEDULE (ICS / ONENOTE / EXCEL / CSV / MẪU) ---------- */
  function escapeIcsText(str) {
    return String(str == null ? '' : str)
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }
  function formatIcsLocalDateTime(dateStr, hhmm) {
    const cleanDate = String(dateStr || todayStr()).replace(/-/g, '');
    const cleanTime = String(hhmm || '08:00').replace(':', '') + '00';
    return cleanDate + 'T' + cleanTime;
  }
  function formatIcsUtcStamp() {
    const d = new Date();
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) +
      'T' + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }
  /** Xuất lịch trình chuẩn iCalendar (.ics) — tương thích Google Calendar, Apple Calendar, Outlook */
  function exportScheduleICS(events, tasks) {
    const evList = events || [];
    const tkList = tasks || [];
    const stamp = formatIcsUtcStamp();
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//UniSpace//Smart Schedule//VI',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:UniSpace Schedule'
    ];
    evList.forEach(e => {
      if (!e || !e.date) return;
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + (e.id || uid()) + '@unispace.app');
      lines.push('DTSTAMP:' + stamp);
      if (e.allDay) {
        const startCompact = e.date.replace(/-/g, '');
        const nextDayCompact = addDaysStr(e.date, 1).replace(/-/g, '');
        lines.push('DTSTART;VALUE=DATE:' + startCompact);
        lines.push('DTEND;VALUE=DATE:' + nextDayCompact);
      } else {
        lines.push('DTSTART:' + formatIcsLocalDateTime(e.date, e.start || '08:00'));
        lines.push('DTEND:' + formatIcsLocalDateTime(e.date, e.end || '09:00'));
      }
      lines.push('SUMMARY:' + escapeIcsText(e.title || 'Sự kiện'));
      if (e.location) lines.push('LOCATION:' + escapeIcsText(e.location));
      if (e.desc) lines.push('DESCRIPTION:' + escapeIcsText(e.desc));
      if (e.type) lines.push('CATEGORIES:' + escapeIcsText(EVENT_TYPE_NAMES[e.type] || e.type));
      lines.push('END:VEVENT');
    });
    tkList.forEach(t => {
      if (!t || !t.title) return;
      lines.push('BEGIN:VTODO');
      lines.push('UID:task-' + (t.id || uid()) + '@unispace.app');
      lines.push('DTSTAMP:' + stamp);
      if (t.deadline) lines.push('DUE;VALUE=DATE:' + t.deadline.replace(/-/g, ''));
      lines.push('SUMMARY:' + escapeIcsText(t.title));
      if (t.subject) lines.push('CATEGORIES:' + escapeIcsText(t.subject));
      const prioNum = t.priority === 'high' ? 1 : t.priority === 'low' ? 9 : 5;
      lines.push('PRIORITY:' + prioNum);
      lines.push('STATUS:' + (t.done ? 'COMPLETED' : 'NEEDS-ACTION'));
      lines.push('END:VTODO');
    });
    lines.push('END:VCALENDAR');
    downloadBlob(lines.join('\r\n') + '\r\n', 'unispace_lich_trinh_' + todayStr() + '.ics', 'text/calendar;charset=utf-8');
  }
  /** Xuất lịch trình dạng trang HTML tối ưu cho Microsoft OneNote (bảng lịch trình + checklist công việc) */
  function exportScheduleOneNote(events, tasks) {
    const evList = (events || []).slice().sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
    const tkList = (tasks || []).slice().sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''));
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const evHtml = evList.map(e =>
      '<tr><td>' + esc(e.title) + '</td><td>' + esc(e.date) + '</td><td>' +
      esc(e.allDay ? 'Cả ngày' : ((e.start || '') + ' - ' + (e.end || ''))) + '</td><td>' +
      esc(EVENT_TYPE_NAMES[e.type] || e.type || '') + '</td><td>' +
      esc(e.location || '') + '</td><td>' + esc(e.desc || '') + '</td></tr>'
    ).join('');
    const tkHtml = tkList.map(t =>
      '<li data-tag="' + (t.done ? 'to-do:completed' : 'to-do') + '">' +
      (t.done ? '[x] ' : '[ ] ') + esc(t.title) +
      (t.deadline ? ' (' + esc(t.deadline) + ')' : '') +
      (t.subject ? ' — ' + esc(t.subject) : '') + '</li>'
    ).join('');
    const docHtml = [
      '<!DOCTYPE html>',
      '<html lang="vi">',
      '<head><meta charset="UTF-8"><title>UniSpace Schedule — OneNote Export (' + todayStr() + ')</title>',
      '<style>body{font-family:Calibri,"Be Vietnam Pro",sans-serif;color:#1f2937;max-width:920px;margin:24px auto;padding:0 16px;line-height:1.5;}',
      'h1{color:#1f4e3d;margin-bottom:4px;}h2{color:#111827;margin-top:24px;}',
      'table{width:100%;border-collapse:collapse;margin-top:10px;}th,td{border:1px solid #d1d5db;padding:8px 10px;text-align:left;font-size:14px;}',
      'th{background:#f3f4f6;font-weight:700;}ul{padding-left:20px;}li{margin:6px 0;}</style></head>',
      '<body>',
      '<h1>UniSpace — Lịch trình &amp; Công việc</h1>',
      '<p>Ngày xuất: ' + todayStr() + ' • Định dạng tương thích Microsoft OneNote</p>',
      '<h2>Lịch trình (' + evList.length + ')</h2>',
      '<table><thead><tr><th>Tên sự kiện</th><th>Ngày</th><th>Thời gian</th><th>Loại</th><th>Địa điểm</th><th>Mô tả</th></tr></thead><tbody>' +
      (evHtml || '<tr><td colspan="6">Chưa có sự kiện</td></tr>') + '</tbody></table>',
      '<h2>Công việc &amp; Checklist (' + tkList.length + ')</h2>',
      '<ul>' + (tkHtml || '<li>Chưa có công việc</li>') + '</ul>',
      '</body></html>'
    ].join('\n');
    downloadBlob(docHtml, 'unispace_lich_trinh_onenote_' + todayStr() + '.html', 'text/html;charset=utf-8');
  }
  /** Xuất lịch trình chuẩn Google Calendar CSV */
  function exportScheduleCSV(events) {
    const headers = ['Subject', 'Start Date', 'Start Time', 'End Date', 'End Time', 'All Day Event', 'Description', 'Location'];
    const rows = (events || []).map(e => ({
      'Subject': e.title || '',
      'Start Date': e.date || '',
      'Start Time': e.allDay ? '' : (e.start || ''),
      'End Date': e.date || '',
      'End Time': e.allDay ? '' : (e.end || ''),
      'All Day Event': e.allDay ? 'True' : 'False',
      'Description': e.desc || '',
      'Location': e.location || ''
    }));
    downloadBlob(toCsvText(headers, rows), 'unispace_lich_trinh_' + todayStr() + '.csv', 'text/csv;charset=utf-8');
  }
  /** Xuất lịch trình ra Excel (1 sheet) */
  function exportEvents(events) {
    if (!checkLib()) return;
    const rows = (events || []).map(e => ({
      'Tên sự kiện': e.title,
      'Ngày': e.date,
      'Bắt đầu': e.allDay ? '' : e.start,
      'Kết thúc': e.allDay ? '' : e.end,
      'Cả ngày': e.allDay ? 'Có' : 'Không',
      'Loại': EVENT_TYPE_NAMES[e.type] || e.type,
      'Địa điểm': e.location || '',
      'Mô tả': e.desc || '',
      'Màu': e.color || ''
    }));
    const headers = ['Tên sự kiện', 'Ngày', 'Bắt đầu', 'Kết thúc', 'Cả ngày', 'Loại', 'Địa điểm', 'Mô tả', 'Màu'];
    const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
    ws['!cols'] = [{ wch: 26 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 9 }, { wch: 14 }, { wch: 18 }, { wch: 26 }, { wch: 10 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Lịch trình');
    downloadWorkbook(wb, 'unispace_lich_trinh_' + todayStr() + '.xlsx');
  }
  /** Xuất danh sách công việc ra Excel */
  function exportTasks(tasks) {
    if (!checkLib()) return;
    const prioNames = { low: 'Thấp', medium: 'Trung bình', high: 'Cao' };
    const rows = (tasks || []).map(t => ({
      'Công việc': t.title,
      'Deadline': t.deadline,
      'Ưu tiên': prioNames[t.priority] || t.priority,
      'Dự án': t.subject || '',
      'Trạng thái': t.done ? 'Đã xong' : 'Chưa xong'
    }));
    const headers = ['Công việc', 'Deadline', 'Ưu tiên', 'Dự án', 'Trạng thái'];
    const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
    ws['!cols'] = [{ wch: 34 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Công việc');
    downloadWorkbook(wb, 'unispace_cong_viec_' + todayStr() + '.xlsx');
  }
  /** Xuất gộp lịch trình + công việc trong 1 file Excel nhiều sheet */
  function exportSchedule(events, tasks) {
    if (!checkLib()) return;
    const evHeaders = ['Tên sự kiện', 'Ngày', 'Bắt đầu', 'Kết thúc', 'Cả ngày', 'Loại', 'Địa điểm', 'Mô tả', 'Màu'];
    const evRows = (events || []).map(e => ({
      'Tên sự kiện': e.title,
      'Ngày': e.date,
      'Bắt đầu': e.allDay ? '' : e.start,
      'Kết thúc': e.allDay ? '' : e.end,
      'Cả ngày': e.allDay ? 'Có' : 'Không',
      'Loại': EVENT_TYPE_NAMES[e.type] || e.type,
      'Địa điểm': e.location || '',
      'Mô tả': e.desc || '',
      'Màu': e.color || ''
    }));
    const prioNames = { low: 'Thấp', medium: 'Trung bình', high: 'Cao' };
    const taskHeaders = ['Công việc', 'Deadline', 'Ưu tiên', 'Dự án', 'Trạng thái'];
    const taskRows = (tasks || []).map(t => ({
      'Công việc': t.title,
      'Deadline': t.deadline,
      'Ưu tiên': prioNames[t.priority] || t.priority,
      'Dự án': t.subject || '',
      'Trạng thái': t.done ? 'Đã xong' : 'Chưa xong'
    }));
    const wsEv = XLSX.utils.json_to_sheet(evRows, { header: evHeaders });
    wsEv['!cols'] = [{ wch: 26 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 9 }, { wch: 14 }, { wch: 18 }, { wch: 26 }, { wch: 10 }];
    const wsTask = XLSX.utils.json_to_sheet(taskRows, { header: taskHeaders });
    wsTask['!cols'] = [{ wch: 34 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsEv, 'Lịch trình');
    XLSX.utils.book_append_sheet(wb, wsTask, 'Công việc');
    downloadWorkbook(wb, 'unispace_lich_trinh_' + todayStr() + '.xlsx');
  }
  /** Tải file Excel mẫu cho Schedule */
  function downloadScheduleTemplate() {
    const evSample = [
      { 'Tên sự kiện': 'Họp kế hoạch tuần', 'Ngày': todayStr(), 'Bắt đầu': '09:00', 'Kết thúc': '10:30', 'Cả ngày': 'Không', 'Loại': 'Cuộc họp', 'Địa điểm': 'Phòng 302', 'Mô tả': 'Thống nhất tiến độ dự án', 'Màu': '#3F4FB5' },
      { 'Tên sự kiện': 'Nộp báo cáo cuối kỳ', 'Ngày': addDaysStr(todayStr(), 2), 'Bắt đầu': '', 'Kết thúc': '', 'Cả ngày': 'Có', 'Loại': 'Deadline', 'Địa điểm': 'Cổng trực tuyến', 'Mô tả': 'Kiểm tra lại slide trước khi nộp', 'Màu': '#D97368' }
    ];
    const tkSample = [
      { 'Công việc': 'Hoàn thiện slide thuyết trình', 'Deadline': addDaysStr(todayStr(), 1), 'Ưu tiên': 'Cao', 'Dự án': 'Đồ án', 'Trạng thái': 'Chưa xong' }
    ];
    if (window.XLSX) {
      const wsEv = XLSX.utils.json_to_sheet(evSample);
      wsEv['!cols'] = [{ wch: 24 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 9 }, { wch: 14 }, { wch: 18 }, { wch: 28 }, { wch: 10 }];
      const wsTk = XLSX.utils.json_to_sheet(tkSample);
      wsTk['!cols'] = [{ wch: 30 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 12 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, wsEv, 'Lịch trình');
      XLSX.utils.book_append_sheet(wb, wsTk, 'Công việc');
      downloadWorkbook(wb, 'unispace_mau_lich_trinh.xlsx');
    } else {
      exportScheduleCSV(evSample.map(r => ({
        title: r['Tên sự kiện'], date: r['Ngày'], start: r['Bắt đầu'], end: r['Kết thúc'],
        allDay: r['Cả ngày'] === 'Có', location: r['Địa điểm'], desc: r['Mô tả']
      })));
    }
  }
  /* ---------- 6. ĐỌC & NHẬP FILE EXPENSE (.XLSX / .XLS / .CSV) ---------- */
  function readWorkbookSheets(file) {
    return readFileAsArrayBuffer(file).then(buf => {
      const wb = XLSX.read(buf, { type: 'array' });
      return wb.SheetNames.map(name => ({
        name: name,
        rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: '' })
      }));
    });
  }
  function isDuplicateTx(tx, existing) {
    return existing.some(e =>
      e.name.toLowerCase() === tx.name.toLowerCase() &&
      Number(e.amount) === Number(tx.amount) &&
      e.date === tx.date && e.type === tx.type);
  }
  function parseTransactionRows(rawRows, sourceLabel) {
    const categories = UniDB.getCategories();
    const existing = UniDB.getTransactions().slice();
    const errors = [];
    const enCatAliases = {
      food: 'an uong', fooddining: 'an uong', dining: 'an uong', work: 'cong viec', study: 'hoc tap',
      shopping: 'mua sam', transport: 'di chuyen', transportation: 'di chuyen', living: 'sinh hoat phi',
      livingexpenses: 'sinh hoat phi', entertainment: 'giai tri', health: 'suc khoe', bills: 'hoa don',
      other: 'khac', family: 'tien gia dinh', familyallowance: 'tien gia dinh', salary: 'luong',
      parttime: 'lam them', parttimework: 'lam them', scholarship: 'hoc bong', bonus: 'thuong'
    };
    const rows = (rawRows || []).map((row, idx) => {
      const name = String(pick(row, ['Tên giao dịch', 'Tên', 'Name', 'Title', 'Diễn giải', 'Nội dung', 'Mô tả', 'Description'])).trim();
      const amountRaw = pick(row, ['Số tiền', 'Số tiền (VND)', 'Amount', 'Giá trị', 'Value', 'Total']);
      let amount = NaN;
      if (typeof amountRaw === 'number') {
        amount = amountRaw;
      } else {
        let amountText = String(amountRaw).replace(/[^\d.,-]/g, '');
        if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(amountText)) amountText = amountText.replace(/\./g, '').replace(',', '.');
        else if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(amountText)) amountText = amountText.replace(/,/g, '');
        else if (/^-?\d{1,3}([.,]\d{3})+$/.test(amountText)) amountText = amountText.replace(/[.,]/g, '');
        else if (/^-?\d+,\d+$/.test(amountText)) amountText = amountText.replace(',', '.');
        amount = Number(amountText);
      }
      const typeRaw = String(pick(row, ['Loại', 'Type', 'Thu/Chi', 'Loại giao dịch'])).trim().toLowerCase();
      const typeNorm = normalizeKey(typeRaw);
      let type = (typeNorm === 'thu' || typeNorm === 'thunhap' || typeNorm === 'income' || typeNorm === 'in' || typeNorm === 'credit') ? 'income' : 'expense';
      if (!typeNorm && Number.isFinite(amount) && amount < 0) {
        type = 'expense';
        amount = Math.abs(amount);
      } else if (typeNorm && Number.isFinite(amount) && amount < 0) {
        amount = Math.abs(amount);
      }
      const date = parseExcelDate(pick(row, ['Ngày', 'Ngày giao dịch', 'Date', 'Thời gian', 'Transaction Date']), false);
      const catName = String(pick(row, ['Danh mục', 'Category', 'Nhóm'])).trim();
      const wallet = String(pick(row, ['Ví / Tài khoản', 'Ví', 'Wallet', 'Tài khoản', 'Account'])).trim() || UniDB.getDefaultWallet();
      const note = String(pick(row, ['Ghi chú', 'Note', 'Memo'])).trim();
      const tagsRaw = String(pick(row, ['Tags', 'Tag'])).trim();
      const normCat = normalizeKey(catName);
      const mappedCat = enCatAliases[normCat] ? normalizeKey(enCatAliases[normCat]) : normCat;
      let category = categories.find(c => (normalizeKey(c.name) === normCat || normalizeKey(c.name) === mappedCat) && c.type === type);
      if (!category) category = categories.find(c => c.name === 'Khác' && c.type === type) || categories.find(c => c.type === type);
      const result = {
        name: name, amount: amount, type: type, date: date,
        categoryId: category ? category.id : '',
        categoryName: category ? category.name : catName,
        wallet: wallet, note: note,
        tags: tagsRaw ? tagsRaw.split(',').map(s => s.trim()).filter(Boolean) : [],
        valid: true, duplicate: false, error: ''
      };
      if (!name) { result.valid = false; result.error = 'Thiếu tên giao dịch'; }
      else if (!Number.isFinite(amount) || amount <= 0) { result.valid = false; result.error = 'Số tiền không hợp lệ'; }
      else if (!date) { result.valid = false; result.error = 'Ngày không hợp lệ (dùng dd/mm/yyyy hoặc yyyy-mm-dd)'; }
      else if (isDuplicateTx(result, existing)) { result.duplicate = true; }
      else { existing.push(result); }
      if (!result.valid) errors.push('Dòng ' + (idx + 2) + ': ' + result.error);
      return result;
    });
    return { rows: rows, errors: errors, sourceLabel: sourceLabel || 'Excel' };
  }
  function importTransactions(file) {
    const ext = String((file && file.name) || '').split('.').pop().toLowerCase();
    if (ext === 'csv') {
      return readFileAsText(file).then(text => parseTransactionRows(parseCsvText(text), 'CSV (.csv)'));
    }
    if (!checkLib()) return Promise.reject(new Error(tIO('Thiếu thư viện Excel (SheetJS)')));
    return readWorkbookSheets(file).then(sheets => {
      const txSheet = sheets.find(sh => {
        const nk = normalizeKey(sh.name);
        return nk.includes('giaodich') || nk.includes('transaction') || nk.includes('expense');
      }) || sheets[0];
      return parseTransactionRows(txSheet ? txSheet.rows : [], 'Excel (.' + (ext || 'xlsx') + ')');
    });
  }
  /* ---------- 7. ĐỌC & NHẬP FILE SCHEDULE (ICS / ZIP / ONENOTE / EXCEL / CSV) ---------- */
  function unescapeIcsText(str) {
    return String(str == null ? '' : str)
      .replace(/\\n/gi, '\n')
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\\\/g, '\\')
      .trim();
  }
  function parseIcsDateTime(rawVal, paramStr) {
    const val = String(rawVal || '').trim();
    const isDateOnly = /VALUE=DATE\b/i.test(paramStr || '') || /^\d{8}$/.test(val);
    const dm = val.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (isDateOnly && dm) {
      const dateStr = dm[1] + '-' + dm[2] + '-' + dm[3];
      return isValidDateStr(dateStr) ? { date: dateStr, time: '', allDay: true } : null;
    }
    const dtm = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i);
    if (!dtm) return null;
    const yr = Number(dtm[1]), mo = Number(dtm[2]), dy = Number(dtm[3]);
    const hh = Number(dtm[4]), mm = Number(dtm[5]), ss = Number(dtm[6] || 0);
    if (dtm[7]) {
      const utcDate = new Date(Date.UTC(yr, mo - 1, dy, hh, mm, ss));
      if (Number.isNaN(utcDate.getTime())) return null;
      return {
        date: utcDate.getFullYear() + '-' + pad2(utcDate.getMonth() + 1) + '-' + pad2(utcDate.getDate()),
        time: pad2(utcDate.getHours()) + ':' + pad2(utcDate.getMinutes()),
        allDay: false
      };
    }
    const dateStr = dtm[1] + '-' + dtm[2] + '-' + dtm[3];
    if (!isValidDateStr(dateStr)) return null;
    return { date: dateStr, time: pad2(hh) + ':' + pad2(mm), allDay: false };
  }
  function parseIcsDurationMinutes(durStr) {
    const m = String(durStr || '').trim().match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
    if (!m) return 0;
    const weeks = Number(m[2] || 0);
    const days = Number(m[3] || 0);
    const hours = Number(m[4] || 0);
    const mins = Number(m[5] || 0);
    return (weeks * 7 + days) * 1440 + hours * 60 + mins;
  }
  /** Mở rộng RRULE iCalendar an toàn (tối đa 24 buổi để tránh phình dữ liệu) */
  function expandIcsRruleDates(baseDateStr, rruleStr) {
    if (!rruleStr || !isValidDateStr(baseDateStr)) return [baseDateStr];
    const parts = {};
    String(rruleStr).split(';').forEach(pair => {
      const idx = pair.indexOf('=');
      if (idx !== -1) parts[pair.slice(0, idx).toUpperCase()] = pair.slice(idx + 1).toUpperCase();
    });
    const freq = parts.FREQ;
    if (!freq) return [baseDateStr];
    const interval = Math.max(1, parseInt(parts.INTERVAL || '1', 10) || 1);
    const maxCount = Math.min(24, Math.max(1, parseInt(parts.COUNT || '12', 10) || 12));
    let untilStr = '';
    if (parts.UNTIL) {
      const u = parseIcsDateTime(parts.UNTIL, '');
      if (u) untilStr = u.date;
    }
    const dayCodeMap = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
    const byDays = parts.BYDAY
      ? parts.BYDAY.split(',').map(code => dayCodeMap[code.replace(/^[+-]?\d+/, '')]).filter(v => v !== undefined)
      : [];
    const out = [baseDateStr];
    const baseParts = baseDateStr.split('-').map(Number);
    if (freq === 'WEEKLY' && byDays.length) {
      const startDate = new Date(baseParts[0], baseParts[1] - 1, baseParts[2]);
      for (let offset = 1; offset <= 365 && out.length < maxCount; offset++) {
        const cur = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + offset);
        const weeksSince = Math.floor(offset / 7);
        if (weeksSince % interval !== 0) continue;
        if (!byDays.includes(cur.getDay())) continue;
        const dStr = cur.getFullYear() + '-' + pad2(cur.getMonth() + 1) + '-' + pad2(cur.getDate());
        if (untilStr && dStr > untilStr) break;
        if (!out.includes(dStr)) out.push(dStr);
      }
      return out;
    }
    for (let step = 1; out.length < maxCount && step < 48; step++) {
      let nextDate = null;
      if (freq === 'DAILY') {
        nextDate = new Date(baseParts[0], baseParts[1] - 1, baseParts[2] + step * interval);
      } else if (freq === 'WEEKLY') {
        nextDate = new Date(baseParts[0], baseParts[1] - 1, baseParts[2] + step * 7 * interval);
      } else if (freq === 'MONTHLY') {
        nextDate = new Date(baseParts[0], baseParts[1] - 1 + step * interval, baseParts[2]);
      } else if (freq === 'YEARLY') {
        // Giới hạn sự kiện lặp hàng năm (VD: Sinh nhật) tối đa 3 năm để lịch gọn gàng
        if (out.length >= 3) break;
        nextDate = new Date(baseParts[0] + step * interval, baseParts[1] - 1, baseParts[2]);
      } else {
        break;
      }
      const dStr = nextDate.getFullYear() + '-' + pad2(nextDate.getMonth() + 1) + '-' + pad2(nextDate.getDate());
      if (untilStr && dStr > untilStr) break;
      out.push(dStr);
    }
    return out;
  }
  function parseIcsText(rawText, existingEvents, existingTasks, calendarHint) {
    // Unfold dòng dài theo RFC 5545
    const unfolded = String(rawText || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
    const lines = unfolded.split('\n');
    const rows = [];
    const errors = [];
    const taskRows = [];
    const taskErrors = [];
    let calName = calendarHint || '';
    let blockType = '';
    let props = {};
    function flushBlock() {
      if (blockType === 'VEVENT') {
        const title = unescapeIcsText(props.SUMMARY ? props.SUMMARY.val : '');
        const startInfo = props.DTSTART ? parseIcsDateTime(props.DTSTART.val, props.DTSTART.params) : null;
        const endInfo = props.DTEND ? parseIcsDateTime(props.DTEND.val, props.DTEND.params) : null;
        const location = unescapeIcsText(props.LOCATION ? props.LOCATION.val : '');
        const desc = unescapeIcsText(props.DESCRIPTION ? props.DESCRIPTION.val : '');
        const categories = unescapeIcsText(props.CATEGORIES ? props.CATEGORIES.val : '') || calName;
        const rrule = props.RRULE ? props.RRULE.val : '';
        if (!title && !startInfo) return;
        if (!title || !startInfo) {
          const errMsg = !title ? 'Thiếu tên sự kiện (SUMMARY)' : 'Thiếu hoặc sai ngày bắt đầu (DTSTART)';
          rows.push({
            title: title || '(Không tên)', date: startInfo ? startInfo.date : '',
            start: startInfo ? (startInfo.time || '08:00') : '', end: '',
            allDay: false, type: 'study', location: location, desc: desc,
            color: EVENT_TYPE_COLORS.study, valid: false, duplicate: false, error: errMsg
          });
          errors.push('ICS: ' + errMsg);
          return;
        }
        const allDay = Boolean(startInfo.allDay);
        let startTime = allDay ? '00:00' : (startInfo.time || '08:00');
        let endTime = allDay ? '23:59' : '';
        if (!allDay) {
          if (endInfo && !endInfo.allDay && endInfo.date === startInfo.date && endInfo.time > startTime) {
            endTime = endInfo.time;
          } else if (props.DURATION && props.DURATION.val) {
            const durMins = parseIcsDurationMinutes(props.DURATION.val);
            endTime = addMinutesToTime(startTime, durMins > 0 ? Math.min(durMins, 720) : 60);
          } else {
            endTime = addMinutesToTime(startTime, 60);
          }
          if (endTime <= startTime) {
            if (startTime >= '23:59') { startTime = '23:30'; endTime = '23:59'; }
            else endTime = addMinutesToTime(startTime, 30);
          }
        }
        const evType = mapEventType(categories, title);
        const evColor = EVENT_TYPE_COLORS[evType] || '#3F4FB5';
        const dates = expandIcsRruleDates(startInfo.date, rrule);
        dates.forEach(occDate => {
          const item = {
            title: title,
            date: occDate,
            start: startTime,
            end: endTime,
            allDay: allDay,
            type: evType,
            location: location,
            desc: desc,
            color: evColor,
            valid: true,
            duplicate: false,
            error: ''
          };
          const isDup = existingEvents.some(e =>
            e.title.toLowerCase() === item.title.toLowerCase() &&
            e.date === item.date &&
            (e.allDay ? 'allday' : e.start) === (item.allDay ? 'allday' : item.start)
          );
          if (isDup) item.duplicate = true;
          else existingEvents.push(item);
          rows.push(item);
        });
      } else if (blockType === 'VTODO') {
        const title = unescapeIcsText(props.SUMMARY ? props.SUMMARY.val : '');
        if (!title) return;
        const dueInfo = props.DUE ? parseIcsDateTime(props.DUE.val, props.DUE.params) : null;
        const deadline = (dueInfo && dueInfo.date) ? dueInfo.date : todayStr();
        const prioNum = parseInt(props.PRIORITY ? props.PRIORITY.val : '5', 10);
        const priority = (prioNum >= 1 && prioNum <= 3) ? 'high' : (prioNum >= 7 && prioNum <= 9) ? 'low' : 'medium';
        const statusVal = String(props.STATUS ? props.STATUS.val : '').toUpperCase();
        const done = statusVal === 'COMPLETED';
        const subject = unescapeIcsText(props.CATEGORIES ? props.CATEGORIES.val : '') || calName;
        const task = {
          title: title, deadline: deadline, priority: priority, subject: subject,
          done: done, valid: true, duplicate: false, error: ''
        };
        if (existingTasks.some(t => t.title.toLowerCase() === task.title.toLowerCase() && (t.deadline || '') === task.deadline)) {
          task.duplicate = true;
        } else {
          existingTasks.push(task);
        }
        taskRows.push(task);
      }
    }
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line === 'BEGIN:VEVENT' || line === 'BEGIN:VTODO') {
        blockType = line.slice(6);
        props = {};
        continue;
      }
      if (line === 'END:VEVENT' || line === 'END:VTODO') {
        flushBlock();
        blockType = '';
        props = {};
        continue;
      }
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const left = line.slice(0, colonIdx);
      const val = line.slice(colonIdx + 1);
      const semiIdx = left.indexOf(';');
      const propName = (semiIdx === -1 ? left : left.slice(0, semiIdx)).toUpperCase();
      const params = semiIdx === -1 ? '' : left.slice(semiIdx + 1);
      if (!blockType && propName === 'X-WR-CALNAME' && val) {
        calName = unescapeIcsText(val);
      } else if (blockType && !props[propName]) {
        props[propName] = { val: val, params: params };
      }
    }
    return { rows: rows, errors: errors, taskRows: taskRows, taskErrors: taskErrors };
  }
  function parseTaskRows(rawTaskRows, existingTasks) {
    const existing = existingTasks || UniDB.getTasks().slice();
    const errors = [];
    const prioMap = {
      thap: 'low', low: 'low',
      trungbinh: 'medium', medium: 'medium',
      cao: 'high', high: 'high'
    };
    const rows = (rawTaskRows || []).map((row, idx) => {
      const title = String(pick(row, ['Công việc', 'Task', 'Tiêu đề', 'Title', 'Checklist'])).trim();
      const deadline = parseExcelDate(pick(row, ['Deadline', 'Hạn chót', 'Ngày', 'Due date', 'Due']), false);
      const prioRaw = normalizeKey(pick(row, ['Ưu tiên', 'Priority']));
      const subject = String(pick(row, ['Dự án', 'Môn học', 'Subject', 'Project'])).trim();
      const statusRaw = normalizeKey(pick(row, ['Trạng thái', 'Status', 'Done']));
      const done = statusRaw === 'daxong' || statusRaw === 'done' || statusRaw === 'completed' || statusRaw === 'true' || statusRaw === '1' || statusRaw === 'x';
      const result = {
        title: title,
        deadline: deadline || todayStr(),
        priority: prioMap[prioRaw] || 'medium',
        subject: subject,
        done: done,
        valid: true, duplicate: false, error: ''
      };
      if (!title) { result.valid = false; result.error = 'Thiếu tên công việc'; }
      else if (existing.some(t => t.title.toLowerCase() === title.toLowerCase() && (t.deadline || '') === result.deadline)) {
        result.duplicate = true;
      } else {
        existing.push(result);
      }
      if (!result.valid) errors.push('Công việc dòng ' + (idx + 2) + ': ' + result.error);
      return result;
    });
    return { taskRows: rows, taskErrors: errors };
  }
  function parseEventTableRows(rawRows, existingEvents, preferMDY) {
    const existing = existingEvents || UniDB.getEvents().slice();
    const errors = [];
    const rows = (rawRows || []).map((row, idx) => {
      const title = String(pick(row, ['Tên sự kiện', 'Subject', 'Event', 'Tên', 'Title', 'Sự kiện', 'Nội dung'])).trim();
      const hasGoogleDateCol = Object.keys(row).some(k => normalizeKey(k) === 'startdate');
      const dateVal = pick(row, ['Ngày', 'Start Date', 'Date', 'Ngày bắt đầu']);
      const date = parseExcelDate(dateVal, preferMDY || hasGoogleDateCol);
      let startRaw = excelTime(pick(row, ['Bắt đầu', 'Start Time', 'Start', 'Từ']));
      let endRaw = excelTime(pick(row, ['Kết thúc', 'End Time', 'End', 'Đến']));
      const timeRangeRaw = String(pick(row, ['Thời gian', 'Giờ', 'Time'])).trim();
      if (!startRaw && timeRangeRaw) {
        const rangeMatch = timeRangeRaw.match(/(\d{1,2}[:hH]\d{2}(?:\s*[AP]M)?)\s*[-–—]\s*(\d{1,2}[:hH]\d{2}(?:\s*[AP]M)?)/i);
        if (rangeMatch) {
          startRaw = rangeMatch[1];
          endRaw = rangeMatch[2];
        } else if (/cả ngày|all\s*day/i.test(timeRangeRaw)) {
          startRaw = '';
          endRaw = '';
        } else {
          startRaw = timeRangeRaw;
        }
      }
      const allDayRaw = String(pick(row, ['Cả ngày', 'All Day Event', 'All day'])).trim().toLowerCase();
      const typeRaw = String(pick(row, ['Loại', 'Type', 'Categories', 'Category'])).trim();
      const location = String(pick(row, ['Địa điểm', 'Location', 'Phòng'])).trim();
      const desc = String(pick(row, ['Mô tả', 'Description', 'Ghi chú', 'Note'])).trim();
      const color = String(pick(row, ['Màu', 'Color'])).trim();
      const parsedStart = parseValidTime(startRaw);
      const parsedEnd = parseValidTime(endRaw);
      const hasInvalidStart = Boolean(startRaw) && !parsedStart;
      const hasInvalidEnd = Boolean(endRaw) && !parsedEnd;
      const allDay = allDayRaw === 'có' || allDayRaw === 'yes' || allDayRaw === 'true' || allDayRaw === '1' || /cả ngày|all\s*day/i.test(timeRangeRaw);
      let computedStart = allDay ? '00:00' : (parsedStart || '08:00');
      let computedEnd = allDay ? '23:59' : parsedEnd;
      if (!allDay && !computedEnd) {
        if (parsedStart) {
          if (parsedStart >= '23:59') { computedStart = '23:30'; computedEnd = '23:59'; }
          else computedEnd = addMinutesToTime(parsedStart, 60);
        } else {
          computedEnd = '09:00';
        }
      }
      const evType = mapEventType(typeRaw, title);
      const result = {
        title: title, date: date,
        start: computedStart, end: computedEnd,
        allDay: allDay,
        type: evType,
        location: location, desc: desc,
        color: safeColor(color, EVENT_TYPE_COLORS[evType] || '#3F4FB5'),
        valid: true, duplicate: false, error: ''
      };
      if (!title) { result.valid = false; result.error = 'Thiếu tên sự kiện'; }
      else if (!date) { result.valid = false; result.error = 'Ngày không hợp lệ'; }
      else if (!allDay && (hasInvalidStart || hasInvalidEnd)) { result.valid = false; result.error = 'Giờ không hợp lệ (dùng HH:MM)'; }
      else if (!allDay && result.end <= result.start) { result.valid = false; result.error = 'Giờ kết thúc phải sau giờ bắt đầu'; }
      else if (existing.some(e => e.title.toLowerCase() === title.toLowerCase() && e.date === date && (e.allDay ? 'allday' : e.start) === (allDay ? 'allday' : result.start))) {
        result.duplicate = true;
      } else {
        existing.push(result);
      }
      if (!result.valid) errors.push('Dòng ' + (idx + 2) + ': ' + result.error);
      return result;
    });
    return { rows: rows, errors: errors };
  }
  /** Phân tích trang OneNote / HTML / MHTML / Markdown / Text thành Lịch trình & Công việc */
  function parseOneNoteOrText(rawContent, isHtml, existingEvents, existingTasks) {
    const rows = [];
    const errors = [];
    const taskRows = [];
    const taskErrors = [];
    const textLines = [];
    if (isHtml && typeof DOMParser === 'function') {
      const doc = new DOMParser().parseFromString(rawContent, 'text/html');
      // 1. Đọc tất cả các bảng OneNote / HTML
      doc.querySelectorAll('table').forEach(table => {
        const trs = Array.from(table.querySelectorAll('tr'));
        if (trs.length < 2) return;
        const headers = Array.from(trs[0].querySelectorAll('th,td')).map(c => c.textContent.trim());
        const normHeaders = headers.map(normalizeKey);
        const isTaskTable = normHeaders.some(h => h === 'congviec' || h === 'task' || h === 'checklist');
        const isEventTable = normHeaders.some(h => ['tensukien', 'subject', 'event', 'sukien', 'ngay', 'date', 'startdate'].includes(h));
        if (!isTaskTable && !isEventTable) return;
        const objects = trs.slice(1).map(tr => {
          const cells = Array.from(tr.querySelectorAll('td,th')).map(c => c.textContent.trim());
          const obj = {};
          headers.forEach((h, idx) => { if (h) obj[h] = cells[idx] || ''; });
          return obj;
        }).filter(obj => Object.values(obj).some(v => v && v !== 'Chưa có sự kiện'));
        if (isTaskTable) {
          const parsedTk = parseTaskRows(objects, existingTasks);
          taskRows.push.apply(taskRows, parsedTk.taskRows);
          taskErrors.push.apply(taskErrors, parsedTk.taskErrors);
        } else {
          const parsedEv = parseEventTableRows(objects, existingEvents, false);
          rows.push.apply(rows, parsedEv.rows);
          errors.push.apply(errors, parsedEv.errors);
        }
      });
      // 2. Đọc các dòng danh sách / checklist OneNote (ngoài bảng)
      doc.querySelectorAll('li, p').forEach(el => {
        if (el.closest('table')) return;
        const tag = (el.getAttribute('data-tag') || '').toLowerCase();
        const checkbox = el.querySelector('input[type="checkbox"]');
        let line = el.textContent.replace(/\s+/g, ' ').trim();
        if (!line || line === 'Chưa có công việc') return;
        if (tag.includes('to-do') && !/^\[[ xX]\]/.test(line)) {
          line = (tag.includes('completed') ? '[x] ' : '[ ] ') + line;
        } else if (checkbox && !/^\[[ xX]\]/.test(line)) {
          line = (checkbox.checked ? '[x] ' : '[ ] ') + line;
        }
        textLines.push(line);
      });
    } else {
      String(rawContent || '').replace(/\r\n/g, '\n').split('\n').forEach(line => {
        const clean = line.trim();
        if (clean) textLines.push(clean);
      });
    }
    // 3. Phân tích từng dòng checklist / lịch trình tự nhiên từ OneNote / Text / Markdown
    const dateRegex = /(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4})/;
    const timeRangeRegex = /(\d{1,2}[:hH]\d{2}(?:\s*[AP]M)?)\s*[-–—]\s*(\d{1,2}[:hH]\d{2}(?:\s*[AP]M)?)/i;
    const singleTimeRegex = /\b(\d{1,2}[:hH]\d{2}(?:\s*[AP]M)?)\b/i;
    textLines.forEach(rawLine => {
      // Bỏ qua tiêu đề phụ / ngày xuất
      if (/^(ngày xuất|exported|---|\|[-:\s|]+\|$)/i.test(rawLine)) return;
      // Dòng bảng Markdown/Pipe: "2026-12-20 | 09:00-11:00 | Học nhóm | Thư viện"
      if (rawLine.includes('|')) {
        const cols = rawLine.replace(/^\||\|$/g, '').split('|').map(s => s.trim()).filter(Boolean);
        if (cols.length >= 2) {
          const dateCol = cols.find(c => dateRegex.test(c));
          if (dateCol) {
            const parsedDate = parseExcelDate(dateCol.match(dateRegex)[1], false);
            if (parsedDate) {
              const timeCol = cols.find(c => timeRangeRegex.test(c) || singleTimeRegex.test(c));
              const others = cols.filter(c => c !== dateCol && c !== timeCol);
              const title = others[0] || '';
              const location = others[1] || '';
              if (title) {
                let start = '08:00', end = '09:00', allDay = !timeCol;
                if (timeCol) {
                  const rm = timeCol.match(timeRangeRegex);
                  if (rm) {
                    start = parseValidTime(rm[1]) || '08:00';
                    end = parseValidTime(rm[2]) || addMinutesToTime(start, 60);
                  } else {
                    start = parseValidTime(timeCol.match(singleTimeRegex)[1]) || '08:00';
                    end = addMinutesToTime(start, 60);
                  }
                }
                const evType = guessEventType(title, '');
                const item = {
                  title: title, date: parsedDate, start: allDay ? '00:00' : start, end: allDay ? '23:59' : end,
                  allDay: allDay, type: evType, location: location, desc: '',
                  color: EVENT_TYPE_COLORS[evType] || '#3F4FB5', valid: true, duplicate: false, error: ''
                };
                if (existingEvents.some(e => e.title.toLowerCase() === item.title.toLowerCase() && e.date === item.date && (e.allDay ? 'allday' : e.start) === (item.allDay ? 'allday' : item.start))) {
                  item.duplicate = true;
                } else {
                  existingEvents.push(item);
                }
                rows.push(item);
                return;
              }
            }
          }
        }
      }
      // Dòng checklist OneNote / Markdown: "- [ ] Nộp bài (20/12/2026)" hoặc "☐ Làm báo cáo 2026-12-20"
      const todoMatch = rawLine.match(/^(?:[-*•]\s*)?(?:\[([ xX])\]|([☐☑✓✔]))\s*(.+)$/);
      if (todoMatch) {
        const done = Boolean((todoMatch[1] && todoMatch[1].toLowerCase() === 'x') || (todoMatch[2] && todoMatch[2] !== '☐'));
        let body = todoMatch[3].trim();
        let deadline = todayStr();
        const dm = body.match(dateRegex);
        if (dm) {
          const parsedD = parseExcelDate(dm[1], false);
          if (parsedD) {
            deadline = parsedD;
            body = body.replace(new RegExp('[(\\[\\s]*' + dm[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[)\\]\\s]*'), ' ').trim();
          }
        }
        let subject = '';
        const subjMatch = body.match(/\s+[—–-]\s+([^—–-]+)$/);
        if (subjMatch) {
          subject = subjMatch[1].trim();
          body = body.slice(0, subjMatch.index).trim();
        }
        if (body) {
          const task = {
            title: body, deadline: deadline, priority: 'medium', subject: subject,
            done: done, valid: true, duplicate: false, error: ''
          };
          if (existingTasks.some(t => t.title.toLowerCase() === task.title.toLowerCase() && (t.deadline || '') === task.deadline)) {
            task.duplicate = true;
          } else {
            existingTasks.push(task);
          }
          taskRows.push(task);
        }
        return;
      }
      // Dòng sự kiện có ngày (và tùy chọn giờ, @địa điểm): "17/12/2026 08:00 - 09:30 Họp nhóm @Phòng 302"
      const dm = rawLine.match(dateRegex);
      if (dm) {
        const parsedDate = parseExcelDate(dm[1], false);
        if (!parsedDate) return;
        let rest = rawLine.replace(dm[1], ' ').replace(/^[-*•:,|\s]+/, '').trim();
        let start = '00:00', end = '23:59', allDay = true;
        const rm = rest.match(timeRangeRegex);
        if (rm) {
          const s = parseValidTime(rm[1]), e = parseValidTime(rm[2]);
          if (s && e && e > s) {
            start = s; end = e; allDay = false;
            rest = rest.replace(rm[0], ' ').trim();
          }
        } else {
          const sm = rest.match(singleTimeRegex);
          if (sm) {
            const s = parseValidTime(sm[1]);
            if (s) {
              start = s; end = addMinutesToTime(s, 60); allDay = false;
              rest = rest.replace(sm[0], ' ').trim();
            }
          }
        }
        let location = '';
        const locMatch = rest.match(/@([^\s,|][^,|]*)$/);
        if (locMatch) {
          location = locMatch[1].trim();
          rest = rest.slice(0, locMatch.index).trim();
        }
        const title = rest.replace(/^[-–—:|\s]+|[-–—:|\s]+$/g, '').trim();
        if (!title) return;
        const evType = guessEventType(title, '');
        const item = {
          title: title, date: parsedDate, start: start, end: end,
          allDay: allDay, type: evType, location: location, desc: '',
          color: EVENT_TYPE_COLORS[evType] || '#3F4FB5', valid: true, duplicate: false, error: ''
        };
        if (existingEvents.some(e => e.title.toLowerCase() === item.title.toLowerCase() && e.date === item.date && (e.allDay ? 'allday' : e.start) === (item.allDay ? 'allday' : item.start))) {
          item.duplicate = true;
        } else {
          existingEvents.push(item);
        }
        rows.push(item);
      }
    });
    return { rows: rows, errors: errors, taskRows: taskRows, taskErrors: taskErrors };
  }
  async function parseSingleScheduleEntry(name, textOrFile, existingEvents, existingTasks) {
    const ext = String(name || '').split('.').pop().toLowerCase();
    if (ext === 'ics' || ext === 'ical' || ext === 'ifb' || ext === 'icalendar') {
      const content = typeof textOrFile === 'string' ? textOrFile : await readFileAsText(textOrFile);
      const hint = String(name || '').replace(/\.[^.]+$/, '');
      const res = parseIcsText(content, existingEvents, existingTasks, hint);
      return Object.assign(res, { sourceLabel: 'Google Calendar / iCalendar (.' + ext + ')' });
    }
    if (ext === 'zip') {
      const buf = typeof textOrFile === 'string' ? new TextEncoder().encode(textOrFile).buffer : await readFileAsArrayBuffer(textOrFile);
      const innerFiles = await extractZipTextFiles(buf);
      if (!innerFiles.length) {
        throw new Error(tIO('Không tìm thấy tệp lịch (.ics, .csv, .html) hợp lệ bên trong file ZIP.'));
      }
      const combined = { rows: [], errors: [], taskRows: [], taskErrors: [] };
      for (const entry of innerFiles) {
        const sub = await parseSingleScheduleEntry(entry.name, entry.text, existingEvents, existingTasks);
        combined.rows.push.apply(combined.rows, sub.rows);
        combined.errors.push.apply(combined.errors, sub.errors);
        combined.taskRows.push.apply(combined.taskRows, sub.taskRows);
        combined.taskErrors.push.apply(combined.taskErrors, sub.taskErrors);
      }
      return Object.assign(combined, { sourceLabel: 'Google Calendar ZIP (' + innerFiles.length + ' file)' });
    }
    if (ext === 'mht' || ext === 'mhtml') {
      const raw = typeof textOrFile === 'string' ? textOrFile : await readFileAsText(textOrFile);
      const html = extractMhtmlHtml(raw);
      const res = parseOneNoteOrText(html, true, existingEvents, existingTasks);
      return Object.assign(res, { sourceLabel: 'OneNote MHTML (.' + ext + ')' });
    }
    if (ext === 'html' || ext === 'htm') {
      const html = typeof textOrFile === 'string' ? textOrFile : await readFileAsText(textOrFile);
      const res = parseOneNoteOrText(html, true, existingEvents, existingTasks);
      return Object.assign(res, { sourceLabel: 'OneNote / HTML (.' + ext + ')' });
    }
    if (ext === 'txt' || ext === 'md') {
      const txt = typeof textOrFile === 'string' ? textOrFile : await readFileAsText(textOrFile);
      const res = parseOneNoteOrText(txt, false, existingEvents, existingTasks);
      return Object.assign(res, { sourceLabel: 'OneNote / Text (.' + ext + ')' });
    }
    if (ext === 'csv') {
      const txt = typeof textOrFile === 'string' ? textOrFile : await readFileAsText(textOrFile);
      const rawRows = parseCsvText(txt);
      const isTaskCsv = rawRows.length > 0 && Object.keys(rawRows[0]).some(k => normalizeKey(k) === 'congviec' || normalizeKey(k) === 'task');
      if (isTaskCsv) {
        const parsedTk = parseTaskRows(rawRows, existingTasks);
        return { rows: [], errors: [], taskRows: parsedTk.taskRows, taskErrors: parsedTk.taskErrors, sourceLabel: 'CSV (.csv)' };
      }
      const parsedEv = parseEventTableRows(rawRows, existingEvents, false);
      return { rows: parsedEv.rows, errors: parsedEv.errors, taskRows: [], taskErrors: [], sourceLabel: 'Google Calendar / CSV (.csv)' };
    }
    if (ext === 'xlsx' || ext === 'xls') {
      if (!checkLib()) throw new Error(tIO('Thiếu thư viện Excel (SheetJS)'));
      const sheets = await readWorkbookSheets(textOrFile);
      const taskSheet = sheets.find(sh => {
        const nk = normalizeKey(sh.name);
        if (nk.includes('congviec') || nk.includes('task')) return true;
        return sh.rows.length > 0 && Object.keys(sh.rows[0]).some(k => normalizeKey(k) === 'congviec');
      });
      const eventSheet = sheets.find(sh => sh !== taskSheet) || (taskSheet && sheets.length === 1 ? null : sheets[0]);
      const parsedEv = eventSheet ? parseEventTableRows(eventSheet.rows, existingEvents, false) : { rows: [], errors: [] };
      const parsedTk = taskSheet ? parseTaskRows(taskSheet.rows, existingTasks) : { taskRows: [], taskErrors: [] };
      return {
        rows: parsedEv.rows, errors: parsedEv.errors,
        taskRows: parsedTk.taskRows, taskErrors: parsedTk.taskErrors,
        sourceLabel: 'Excel (.' + ext + ')'
      };
    }
    throw new Error(tIO('Định dạng tệp chưa được hỗ trợ:') + ' .' + ext);
  }
  /** Nhập 1 hoặc nhiều file lịch trình (.ics, .zip, OneNote .html/.mht/.txt/.md, .xlsx/.xls, .csv) */
  async function importEvents(fileOrList) {
    const files = (fileOrList && typeof fileOrList.length === 'number' && !(fileOrList instanceof File))
      ? Array.from(fileOrList)
      : (fileOrList ? [fileOrList] : []);
    if (!files.length) throw new Error(tIO('Chưa chọn tệp nào.'));
    const existingEvents = UniDB.getEvents().slice();
    const existingTasks = UniDB.getTasks().slice();
    const combined = { rows: [], errors: [], taskRows: [], taskErrors: [], sourceLabels: [] };
    for (const file of files) {
      const res = await parseSingleScheduleEntry(file.name, file, existingEvents, existingTasks);
      combined.rows.push.apply(combined.rows, res.rows || []);
      combined.errors.push.apply(combined.errors, res.errors || []);
      combined.taskRows.push.apply(combined.taskRows, res.taskRows || []);
      combined.taskErrors.push.apply(combined.taskErrors, res.taskErrors || []);
      if (res.sourceLabel && !combined.sourceLabels.includes(res.sourceLabel)) {
        combined.sourceLabels.push(res.sourceLabel);
      }
    }
    return {
      rows: combined.rows,
      errors: combined.errors,
      taskRows: combined.taskRows,
      taskErrors: combined.taskErrors,
      sourceLabel: combined.sourceLabels.join(' + ')
    };
  }
  /* Bọc các hàm cần SheetJS để tự nạp thư viện khi người dùng thực sự dùng.
   * Nhờ vậy ~880 KB không còn nằm trên đường tải trang. */
  function withXLSX(fn) {
    return function () {
      const args = arguments;
      const self = this;
      if (window.XLSX) return fn.apply(self, args);
      if (window.UniLibs && typeof window.UniLibs.ensureXLSX === 'function') {
        return window.UniLibs.ensureXLSX().then(function () { return fn.apply(self, args); }).catch(function () { return null; });
      }
      return fn.apply(self, args);
    };
  }
  return {
    exportTransactions: withXLSX(exportTransactions),
    exportTransactionsCSV: exportTransactionsCSV,
    downloadExpenseTemplate: withXLSX(downloadExpenseTemplate),
    exportEvents: withXLSX(exportEvents),
    exportTasks: withXLSX(exportTasks),
    exportSchedule: withXLSX(exportSchedule),
    exportScheduleICS: exportScheduleICS,
    exportScheduleOneNote: exportScheduleOneNote,
    exportScheduleCSV: exportScheduleCSV,
    downloadScheduleTemplate: withXLSX(downloadScheduleTemplate),
    importTransactions: withXLSX(importTransactions),
    importEvents: withXLSX(importEvents)
  };
})();
window.ExcelIO = ExcelIO;
