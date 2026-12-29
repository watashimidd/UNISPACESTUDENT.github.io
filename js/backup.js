'use strict';
/* ==========================================================================
   UniSpace — SAO LƯU & KHÔI PHỤC (Backup & Restore)
   --------------------------------------------------------------------------
   Toàn bộ dữ liệu của UniSpace nằm trong localStorage. Module này:
     1. Thu thập TOÀN BỘ dữ liệu người dùng + cài đặt vào một file JSON có
        cấu trúc, phiên bản và checksum.
     2. Đọc – xác thực – xem trước file sao lưu TRƯỚC khi ghi bất cứ thứ gì.
     3. Phát hiện bản ghi trùng (ưu tiên ID ổn định, fallback theo nội dung).
     4. Cho người dùng chọn 3 chiến lược: Gộp / Nhập không gộp / Thay thế.
     5. Luôn tạo snapshot an toàn trước khi ghi, tự động rollback nếu lỗi.
   Không có backend/cloud nào được giả định — mọi thứ chạy trên localStorage.
   ========================================================================== */
window.UniBackup = (function () {
  /* ---------- 1. HẰNG SỐ ---------- */
  const APP_ID = 'unispace';
  const APP_NAME = 'UniSpace';
  const BACKUP_VERSION = 1;   // Phiên bản ĐỊNH DẠNG file sao lưu
  const SCHEMA_VERSION = 2;   // Phiên bản LƯỢC ĐỒ dữ liệu bên trong
  const MIN_SCHEMA_VERSION = 1;
  const HISTORY_KEY = 'unispace_backup_history';
  const SNAPSHOT_KEY = 'unispace_safety_snapshots';
  const MAX_HISTORY = 12;
  const MAX_SNAPSHOTS = 4;
  const STRATEGY = { MERGE: 'merge', IMPORT: 'import', REPLACE: 'replace' };
  const CONFLICT = { KEEP: 'keep', BACKUP: 'backup', SKIP: 'skip', IMPORT: 'import' };
  /* ---------- 2. TIỆN ÍCH ---------- */
  function t(vi, en) {
    const lang = window.UniI18n && typeof window.UniI18n.getLanguage === 'function'
      ? window.UniI18n.getLanguage()
      : (document.documentElement.lang === 'en' ? 'en' : 'vi');
    return lang === 'en' ? en : vi;
  }
  function uidSafe() {
    if (typeof uid === 'function') return uid();
    return 'id_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function str(value) {
    return String(value == null ? '' : value);
  }
  function normText(value) {
    return str(value).trim().toLowerCase().replace(/\s+/g, ' ');
  }
  function toNumber(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  function isDateStr(value) {
    const text = str(value).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
    const parts = text.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.getFullYear() === parts[0] && d.getMonth() === parts[1] - 1 && d.getDate() === parts[2];
  }
  function isTimeStr(value) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(str(value).trim());
  }
  function isMonthStr(value) {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(str(value).trim());
  }
  function isHexColor(value) {
    return /^#[0-9a-f]{3,8}$/i.test(str(value).trim());
  }
  function safeColorValue(value, fallback) {
    const text = str(value).trim();
    return isHexColor(text) ? text : fallback;
  }
  function clone(value) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (e) {
      return null;
    }
  }
  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  /** Bỏ các khóa nguy hiểm có thể làm hỏng prototype khi JSON.parse */
  const BLOCKED_KEYS = { __proto__: true, constructor: true, prototype: true };
  function sanitizeObject(raw) {
    const out = {};
    if (!isPlainObject(raw)) return out;
    Object.keys(raw).forEach(function (key) {
      if (BLOCKED_KEYS[key]) return;
      out[key] = raw[key];
    });
    return out;
  }
  /** Copy các trường phụ (createdAt, recurringRuleId, ...) để không mất dữ liệu */
  function copyExtras(source, target, knownKeys) {
    Object.keys(sanitizeObject(source)).forEach(function (key) {
      if (knownKeys.indexOf(key) !== -1) return;
      const value = source[key];
      const type = typeof value;
      if (type === 'function' || type === 'undefined' || type === 'symbol') return;
      target[key] = value;
    });
    return target;
  }
  function byteSize(text) {
    if (typeof Blob === 'function') {
      try { return new Blob([text]).size; } catch (e) { /* fall through */ }
    }
    return encodeURIComponent(text).replace(/%[0-9A-F]{2}/g, 'x').length;
  }
  function formatSize(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function formatDateTime(value) {
    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '—';
    return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fileStamp(date) {
    const d = date instanceof Date ? date : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      '-' + pad2(d.getHours()) + pad2(d.getMinutes());
  }
  /** FNV-1a 32-bit — dùng để phát hiện file bị sửa/hỏng */
  function checksum(text) {
    let hash = 2166136261;
    const data = str(text);
    for (let i = 0; i < data.length; i++) {
      hash ^= data.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
  function readRaw(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeRaw(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  }
  function removeRaw(key) {
    try { localStorage.removeItem(key); return true; } catch (e) { return false; }
  }
  function parseJsonSafe(text, fallback) {
    try { return JSON.parse(text); } catch (e) { return fallback; }
  }
  /* ---------- 3. ĐỊNH NGHĨA TẬP DỮ LIỆU (nguồn sự thật duy nhất) ---------- */
  /*
     Mỗi collection:
       id        : tên trường trong file backup
       storage   : khóa localStorage
       label     : nhãn hiển thị
       build(raw): { record } hoặc { error } — chuẩn hóa + xác thực
       fingerprint(record): khóa so trùng thứ cấp khi thiếu/khoác ID
  */
  function buildTransaction(raw) {
    if (!isPlainObject(raw)) return { error: t('Bản ghi không phải object', 'Record is not an object') };
    const name = str(raw.name).trim();
    const amount = Math.abs(toNumber(raw.amount));
    const date = str(raw.date).trim().slice(0, 10);
    if (!name) return { error: t('Thiếu tên giao dịch', 'Missing transaction name') };
    if (!(amount > 0)) return { error: t('Số tiền không hợp lệ', 'Invalid amount') };
    if (!isDateStr(date)) return { error: t('Ngày không hợp lệ', 'Invalid date') };
    const record = {
      id: str(raw.id).trim() || uidSafe(),
      name: name,
      amount: amount,
      type: raw.type === 'income' ? 'income' : 'expense',
      date: date,
      categoryId: str(raw.categoryId),
      wallet: str(raw.wallet).trim() || 'Ví tiền mặt',
      note: str(raw.note),
      tags: Array.isArray(raw.tags) ? raw.tags.map(x => str(x)).filter(Boolean) : []
    };
    return {
      record: copyExtras(raw, record, ['id', 'name', 'amount', 'type', 'date', 'categoryId', 'wallet', 'note', 'tags'])
    };
  }
  function buildRecurring(raw) {
    if (!isPlainObject(raw)) return { error: t('Bản ghi không phải object', 'Record is not an object') };
    const name = str(raw.name).trim();
    const amount = Math.abs(toNumber(raw.amount));
    const startDate = str(raw.startDate).trim().slice(0, 10);
    const freq = ['none', 'daily', 'weekly', 'monthly'].indexOf(str(raw.freq)) !== -1 ? str(raw.freq) : 'monthly';
    if (!name) return { error: t('Thiếu tên quy tắc', 'Missing rule name') };
    if (!(amount > 0)) return { error: t('Số tiền không hợp lệ', 'Invalid amount') };
    if (!isDateStr(startDate)) return { error: t('Ngày bắt đầu không hợp lệ', 'Invalid start date') };
    const record = {
      id: str(raw.id).trim() || uidSafe(),
      name: name,
      amount: amount,
      type: raw.type === 'income' ? 'income' : 'expense',
      freq: freq,
      startDate: startDate,
      count: Math.max(1, Math.min(240, Math.round(toNumber(raw.count) || 12))),
      generatedCount: Math.max(0, Math.round(toNumber(raw.generatedCount) || 0)),
      categoryId: str(raw.categoryId),
      wallet: str(raw.wallet).trim() || 'Ví tiền mặt',
      note: str(raw.note),
      active: raw.active !== false,
      nextDate: isDateStr(raw.nextDate) ? str(raw.nextDate).slice(0, 10) : ''
    };
    return { record: copyExtras(raw, record, Object.keys(record)) };
  }
  function buildCategory(raw) {
    if (!isPlainObject(raw)) return { error: t('Bản ghi không phải object', 'Record is not an object') };
    const name = str(raw.name).trim();
    if (!name) return { error: t('Thiếu tên danh mục', 'Missing category name') };
    const record = {
      id: str(raw.id).trim() || uidSafe(),
      name: name,
      type: raw.type === 'income' ? 'income' : 'expense',
      color: safeColorValue(raw.color, '#5B8DEF'),
      icon: str(raw.icon).slice(0, 8) || '📦'
    };
    return { record: copyExtras(raw, record, Object.keys(record)) };
  }
  function buildBudget(raw) {
    if (!isPlainObject(raw)) return { error: t('Bản ghi không phải object', 'Record is not an object') };
    const month = str(raw.month).trim().slice(0, 7);
    const categoryId = str(raw.categoryId).trim();
    const limit = Math.abs(toNumber(raw.limit));
    if (!isMonthStr(month)) return { error: t('Tháng không hợp lệ', 'Invalid month') };
    if (!categoryId) return { error: t('Thiếu danh mục', 'Missing category') };
    if (!(limit > 0)) return { error: t('Hạn mức không hợp lệ', 'Invalid limit') };
    const record = { id: str(raw.id).trim() || uidSafe(), month: month, categoryId: categoryId, limit: limit };
    return { record: copyExtras(raw, record, Object.keys(record)) };
  }
  function buildEvent(raw) {
    if (!isPlainObject(raw)) return { error: t('Bản ghi không phải object', 'Record is not an object') };
    const title = str(raw.title).trim();
    const date = str(raw.date).trim().slice(0, 10);
    if (!title) return { error: t('Thiếu tên sự kiện', 'Missing event title') };
    if (!isDateStr(date)) return { error: t('Ngày không hợp lệ', 'Invalid date') };
    const allDay = raw.allDay === true;
    const record = {
      id: str(raw.id).trim() || uidSafe(),
      title: title,
      date: date,
      start: isTimeStr(raw.start) ? str(raw.start).trim() : '08:00',
      end: isTimeStr(raw.end) ? str(raw.end).trim() : '09:00',
      type: str(raw.type) || 'personal',
      color: safeColorValue(raw.color, '#5B8DEF'),
      location: str(raw.location),
      desc: str(raw.desc),
      allDay: allDay,
      reminder: str(raw.reminder) || 'none'
    };
    return { record: copyExtras(raw, record, Object.keys(record)) };
  }
  function buildTask(raw) {
    if (!isPlainObject(raw)) return { error: t('Bản ghi không phải object', 'Record is not an object') };
    const title = str(raw.title).trim();
    if (!title) return { error: t('Thiếu tên công việc', 'Missing task title') };
    const deadline = str(raw.deadline).trim().slice(0, 10);
    const priority = ['high', 'medium', 'low'].indexOf(str(raw.priority)) !== -1 ? str(raw.priority) : 'medium';
    const record = {
      id: str(raw.id).trim() || uidSafe(),
      title: title,
      deadline: isDateStr(deadline) ? deadline : '',
      priority: priority,
      done: raw.done === true,
      subject: str(raw.subject)
    };
    return { record: copyExtras(raw, record, Object.keys(record)) };
  }
  function buildNote(raw) {
    if (!isPlainObject(raw)) return { error: t('Bản ghi không phải object', 'Record is not an object') };
    const title = str(raw.title).trim();
    const content = str(raw.content);
    if (!title && !content) return { error: t('Ghi chú rỗng', 'Empty note') };
    const record = {
      id: str(raw.id).trim() || uidSafe(),
      title: title || t('Ghi chú', 'Note'),
      content: content,
      color: safeColorValue(raw.color, '#EFEAFF'),
      createdAt: isDateStr(raw.createdAt) ? str(raw.createdAt).slice(0, 10) : (typeof todayStr === 'function' ? todayStr() : '')
    };
    return { record: copyExtras(raw, record, Object.keys(record)) };
  }
  function buildGroupExpense(raw) {
    if (!isPlainObject(raw)) return null;
    const amount = Math.abs(toNumber(raw.amount));
    const shares = {};
    if (isPlainObject(raw.shares)) {
      Object.keys(sanitizeObject(raw.shares)).forEach(function (member) {
        shares[str(member)] = toNumber(raw.shares[member]);
      });
    }
    const record = {
      id: str(raw.id).trim() || uidSafe(),
      title: str(raw.title).trim() || t('Khoản chi', 'Expense'),
      amount: amount,
      payer: str(raw.payer),
      splitMode: str(raw.splitMode) || 'equal',
      shares: shares,
      date: isDateStr(raw.date) ? str(raw.date).slice(0, 10) : (typeof todayStr === 'function' ? todayStr() : '')
    };
    return copyExtras(raw, record, Object.keys(record));
  }
  function buildGroup(raw) {
    if (!isPlainObject(raw)) return { error: t('Bản ghi không phải object', 'Record is not an object') };
    const name = str(raw.name).trim();
    if (!name) return { error: t('Thiếu tên nhóm', 'Missing group name') };
    const members = Array.isArray(raw.members)
      ? raw.members.map(m => str(m).trim()).filter(Boolean)
      : [];
    const expenses = Array.isArray(raw.expenses)
      ? raw.expenses.map(buildGroupExpense).filter(Boolean)
      : [];
    const record = {
      id: str(raw.id).trim() || uidSafe(),
      name: name,
      members: members.length ? Array.from(new Set(members)) : [t('Khách', 'Guest')],
      expenses: expenses
    };
    return { record: copyExtras(raw, record, Object.keys(record)) };
  }
  const COLLECTIONS = [
    {
      id: 'transactions',
      storage: 'unispace_transactions',
      label: 'Giao dịch',
      labelEn: 'Transactions',
      build: buildTransaction,
      fingerprint: r => ['tx', r.date, r.type, r.amount, normText(r.name), str(r.categoryId), normText(r.wallet), normText(r.note)].join('|')
    },
    {
      id: 'recurringTxs',
      storage: 'unispace_recurring_txs',
      label: 'Giao dịch định kỳ',
      labelEn: 'Recurring rules',
      build: buildRecurring,
      fingerprint: r => ['rule', normText(r.name), r.amount, r.type, r.freq, r.startDate, str(r.categoryId)].join('|')
    },
    {
      id: 'categories',
      storage: 'unispace_categories',
      label: 'Danh mục',
      labelEn: 'Categories',
      build: buildCategory,
      fingerprint: r => ['cat', r.type, normText(r.name)].join('|')
    },
    {
      id: 'budgets',
      storage: 'unispace_budgets',
      label: 'Ngân sách',
      labelEn: 'Budgets',
      build: buildBudget,
      fingerprint: r => ['budget', r.month, str(r.categoryId)].join('|')
    },
    {
      id: 'events',
      storage: 'unispace_events',
      label: 'Lịch trình',
      labelEn: 'Schedule',
      build: buildEvent,
      fingerprint: r => ['ev', normText(r.title), r.date, r.start, r.end, normText(r.location)].join('|')
    },
    {
      id: 'tasks',
      storage: 'unispace_tasks',
      label: 'Công việc',
      labelEn: 'Tasks',
      build: buildTask,
      fingerprint: r => ['task', normText(r.title), r.deadline, normText(r.subject)].join('|')
    },
    {
      id: 'notes',
      storage: 'unispace_notes',
      label: 'Ghi chú',
      labelEn: 'Notes',
      build: buildNote,
      fingerprint: r => ['note', normText(r.title), checksum(normText(r.content)), r.createdAt].join('|')
    },
    {
      id: 'groups',
      storage: 'unispace_groups',
      label: 'Nhóm chia tiền',
      labelEn: 'Shared groups',
      build: buildGroup,
      fingerprint: r => ['group', normText(r.name), r.members.map(normText).sort().join(',')].join('|')
    }
  ];
  const WALLETS_KEY = 'unispace_wallets';
  /* Cài đặt / tùy chọn người dùng: giá trị vô hướng (chuỗi) */
  const SETTINGS = [
    { id: 'theme', storage: 'unispace_theme', label: 'Theme', labelEn: 'Theme', validate: v => ['light', 'dark', 'latte', 'monet'].indexOf(str(v)) !== -1 },
    { id: 'language', storage: 'unispace_language', label: 'Ngôn ngữ', labelEn: 'Language', validate: v => ['vi', 'en'].indexOf(str(v)) !== -1 },
    { id: 'role', storage: 'unispace_role', label: 'Vai trò', labelEn: 'Role', validate: v => ['work', 'student'].indexOf(str(v)) !== -1 },
    { id: 'fontScale', storage: 'unispace_font_scale', label: 'Cỡ chữ', labelEn: 'Font size', validate: v => ['90', '100', '112', '125'].indexOf(str(v)) !== -1 },
    { id: 'contrast', storage: 'unispace_contrast', label: 'Tương phản', labelEn: 'Contrast', validate: v => ['normal', 'high'].indexOf(str(v)) !== -1 },
    { id: 'defaultWallet', storage: 'unispace_default_wallet', label: 'Ví mặc định', labelEn: 'Default wallet', json: true, validate: () => true },
    { id: 'userName', storage: 'unispace_user_name', label: 'Tên hiển thị', labelEn: 'Display name', validate: () => true },
    { id: 'userAvatar', storage: 'unispace_user_avatar', label: 'Ảnh đại diện', labelEn: 'Avatar', validate: v => !v || /^data:image\//i.test(str(v)) }
  ];
  function readSettingRaw(setting) {
    const raw = readRaw(setting.storage);
    if (raw === null) return null;
    // unispace_theme / _language / _role ... lưu dạng chuỗi JSON hoặc chuỗi thô
    const parsed = parseJsonSafe(raw, undefined);
    if (typeof parsed === 'string') return parsed;
    return raw;
  }
  /* ---------- 4. THU THẬP DỮ LIỆU & TẠO BACKUP ---------- */
  function readCollection(collection) {
    const parsed = parseJsonSafe(readRaw(collection.storage), []);
    return Array.isArray(parsed) ? parsed : [];
  }
  function readWallets() {
    const parsed = parseJsonSafe(readRaw(WALLETS_KEY), []);
    return Array.isArray(parsed) ? parsed.map(x => str(x)).filter(Boolean) : [];
  }
  function readCommunityQuotes() {
    const parsed = parseJsonSafe(readRaw('unispace_community_quotes'), []);
    return Array.isArray(parsed) ? parsed : [];
  }
  /** Thống kê nhanh dữ liệu hiện có (dùng cho UI + backup) */
  function summarizeCurrentData() {
    const summary = { collections: {}, settings: {}, totalRecords: 0, size: 0 };
    COLLECTIONS.forEach(function (collection) {
      const list = readCollection(collection);
      summary.collections[collection.id] = list.length;
      summary.totalRecords += list.length;
    });
    summary.collections.wallets = readWallets().length;
    summary.totalRecords += summary.collections.wallets;
    summary.settings = SETTINGS.reduce(function (acc, setting) {
      const value = readSettingRaw(setting);
      if (value !== null && value !== '') acc[setting.id] = setting.id === 'userAvatar' ? '(ảnh)' : value;
      return acc;
    }, {});
    try {
      summary.size = byteSize(JSON.stringify(snapshotRawEntries()));
    } catch (e) {
      summary.size = 0;
    }
    return summary;
  }
  /** Toàn bộ khóa localStorage của UniSpace dạng { key: rawString } */
  function snapshotRawEntries() {
    const entries = [];
    const keys = [WALLETS_KEY, 'unispace_user', 'unispace_seeded', 'unispace_seed_stamp', 'unispace_community_quotes'];
    COLLECTIONS.forEach(c => keys.push(c.storage));
    SETTINGS.forEach(s => keys.push(s.storage));
    Array.from(new Set(keys)).forEach(function (key) {
      entries.push({ key: key, raw: readRaw(key) });
    });
    return entries;
  }
  /** Tạo bundle sao lưu đầy đủ từ dữ liệu hiện tại */
  function createBundle() {
    const createdAt = new Date();
    const data = {};
    const counts = {};
    COLLECTIONS.forEach(function (collection) {
      const list = readCollection(collection);
      data[collection.id] = list;
      counts[collection.id] = list.length;
    });
    const wallets = readWallets();
    data.wallets = wallets;
    counts.wallets = wallets.length;
    const settings = {};
    SETTINGS.forEach(function (setting) {
      const value = readSettingRaw(setting);
      if (value !== null) settings[setting.id] = value;
    });
    settings.communityQuotes = readCommunityQuotes();
    const userRecord = parseJsonSafe(readRaw('unispace_user'), null);
    if (isPlainObject(userRecord)) data.user = sanitizeObject(userRecord);
    const payload = {
      app: APP_NAME,
      appId: APP_ID,
      backupVersion: BACKUP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      createdAt: createdAt.toISOString(),
      createdAtLabel: formatDateTime(createdAt),
      generator: 'UniSpace Backup & Restore',
      user: {
        name: str(settings.userName || (userRecord && userRecord.name) || 'Khách'),
        identifier: checksum(str(settings.userName || (userRecord && userRecord.name) || 'Khách')),
        role: str(settings.role || 'work'),
        email: str(userRecord && userRecord.email || '')
      },
      environment: {
        language: str(settings.language || 'vi'),
        theme: str(settings.theme || 'light'),
        appVersion: '4.0',
        location: typeof location !== 'undefined' ? str(location.origin + location.pathname) : ''
      },
      counts: counts,
      data: data,
      settings: settings
    };
    const integritySource = JSON.stringify({ data: payload.data, settings: payload.settings, counts: payload.counts });
    payload.integrity = {
      algorithm: 'fnv1a-32',
      checksum: checksum(integritySource),
      records: Object.keys(counts).reduce((sum, key) => sum + (Number(counts[key]) || 0), 0)
    };
    return payload;
  }
  /** Chuỗi JSON để tải xuống */
  function buildBackupJson(bundle) {
    return JSON.stringify(bundle || createBundle(), null, 2);
  }
  /** Tên file sao lưu */
  function backupFileName(date) {
    const safeName = normText((USER_NAME_SNAPSHOT() || 'unispace')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20);
    return 'unispace-backup-' + (safeName ? safeName + '-' : '') + fileStamp(date) + '.json';
  }
  function USER_NAME_SNAPSHOT() {
    const raw = readRaw('unispace_user_name');
    if (!raw) return '';
    return parseJsonSafe(raw, raw) || '';
  }
  /** Tải file JSON về máy */
  function triggerDownload(text, fileName) {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  /** Tạo + tải backup, đồng thời ghi vào lịch sử cục bộ */
  function downloadBackup() {
    const now = new Date();
    const bundle = createBundle();
    const json = JSON.stringify(bundle, null, 2);
    const fileName = backupFileName(now);
    triggerDownload(json, fileName);
    addHistoryEntry({
      fileName: fileName,
      createdAt: now.toISOString(),
      size: byteSize(json),
      counts: bundle.counts,
      records: bundle.integrity ? bundle.integrity.records : 0,
      checksum: bundle.integrity ? bundle.integrity.checksum : ''
    });
    return { bundle: bundle, json: json, fileName: fileName, size: byteSize(json) };
  }
  /* ---------- 5. LỊCH SỬ BACKUP & SNAPSHOT AN TOÀN ---------- */
  function readHistory() {
    const list = parseJsonSafe(readRaw(HISTORY_KEY), []);
    return Array.isArray(list) ? list.filter(isPlainObject) : [];
  }
  function writeHistory(list) {
    if (!writeRaw(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)))) {
      // Không đủ dung lượng — thử lại với danh sách ngắn hơn
      writeRaw(HISTORY_KEY, JSON.stringify(list.slice(0, 3)));
    }
  }
  function addHistoryEntry(entry) {
    const list = readHistory();
    list.unshift(Object.assign({ id: uidSafe() }, entry));
    writeHistory(list);
  }
  function clearHistory() {
    const removed = readHistory().length;
    removeRaw(HISTORY_KEY);
    return removed;
  }
  function readSnapshots() {
    const list = parseJsonSafe(readRaw(SNAPSHOT_KEY), []);
    return Array.isArray(list) ? list.filter(isPlainObject) : [];
  }
  function writeSnapshots(list) {
    const trimmed = list.slice(0, MAX_SNAPSHOTS);
    if (writeRaw(SNAPSHOT_KEY, JSON.stringify(trimmed))) return true;
    // Hết dung lượng: bỏ bớt snapshot cũ rồi thử lại
    for (let keep = trimmed.length - 1; keep >= 0; keep--) {
      if (keep === 0) break;
      if (writeRaw(SNAPSHOT_KEY, JSON.stringify(trimmed.slice(0, keep)))) return true;
    }
    return false;
  }
  /**
   * Tạo snapshot an toàn (bản chụp nguyên trạng localStorage).
   * Trả về { ok, snapshot } hoặc { ok:false, error }.
   */
  function createSafetySnapshot(reason) {
    const snapshot = {
      id: uidSafe(),
      createdAt: new Date().toISOString(),
      reason: str(reason) || 'restore',
      entries: snapshotRawEntries(),
      counts: COLLECTIONS.reduce(function (acc, c) {
        acc[c.id] = readCollection(c).length;
        return acc;
      }, {})
    };
    const list = readSnapshots();
    list.unshift(snapshot);
    if (!writeSnapshots(list)) {
      return { ok: false, error: t('Không đủ dung lượng để tạo bản chụp an toàn. Hãy giải phóng bộ nhớ trình duyệt (ví dụ xóa lịch sử backup) rồi thử lại.', 'Not enough browser storage to create a safety snapshot. Free up storage (e.g. clear backup history) and try again.') };
    }
    return { ok: true, snapshot: snapshot };
  }
  function restoreSnapshotEntries(entries) {
    (entries || []).forEach(function (entry) {
      if (!entry || !entry.key) return;
      if (entry.raw === null || typeof entry.raw === 'undefined') removeRaw(entry.key);
      else writeRaw(entry.key, entry.raw);
    });
  }
  function deleteSnapshot(id) {
    const list = readSnapshots().filter(s => s.id !== id);
    writeSnapshots(list);
    return list;
  }
  /** Khôi phục nguyên trạng một snapshot an toàn */
  function restoreSnapshot(id) {
    const snapshot = readSnapshots().find(s => s.id === id);
    if (!snapshot) return { ok: false, error: t('Không tìm thấy bản chụp.', 'Snapshot not found.') };
    const safety = createSafetySnapshot('snapshot-restore');
    if (!safety.ok) return safety;
    try {
      restoreSnapshotEntries(snapshot.entries);
      const verify = verifySnapshotApplied(snapshot);
      if (!verify.ok) {
        restoreSnapshotEntries(safety.snapshot.entries);
        return { ok: false, error: verify.error };
      }
      notifyDataChanged(true);
      return { ok: true, snapshot: snapshot };
    } catch (error) {
      restoreSnapshotEntries(safety.snapshot.entries);
      return { ok: false, error: (error && error.message) || String(error) };
    }
  }
  function verifySnapshotApplied(snapshot) {
    for (let i = 0; i < snapshot.entries.length; i++) {
      const entry = snapshot.entries[i];
      if (readRaw(entry.key) !== entry.raw) {
        return { ok: false, error: t('Dữ liệu sau khi khôi phục không khớp bản chụp (khóa ' + entry.key + ').', 'Restored data does not match the snapshot (key ' + entry.key + ').') };
      }
    }
    return { ok: true };
  }
  /* ---------- 6. ĐỌC, XÁC THỰC & MIGRATE FILE BACKUP ---------- */
  function fail(message, code) {
    return { ok: false, code: code || 'invalid', error: message };
  }
  /**
   * Chuyển các định dạng cũ/khác về bundle chuẩn.
   * Hỗ trợ: bundle chuẩn UniSpace + bản "dump phẳng" chỉ có mảng dữ liệu.
   */
  function normalizeBundle(raw) {
    if (!isPlainObject(raw)) {
      return fail(t('File không chứa một object JSON hợp lệ.', 'The file does not contain a valid JSON object.'), 'format');
    }
    if (raw.appId === APP_ID || raw.app === APP_NAME) {
      return { ok: true, bundle: raw, legacy: false };
    }
    const knownKeys = COLLECTIONS.map(c => c.id).concat(['wallets', 'settings']);
    const hasFlatData = knownKeys.some(key => Array.isArray(raw[key]) || isPlainObject(raw[key]));
    if (hasFlatData) {
      // Định dạng cũ: { transactions: [...], tasks: [...] }
      const converted = {
        app: APP_NAME,
        appId: APP_ID,
        backupVersion: 1,
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        generator: 'UniSpace legacy import',
        user: { name: 'Khách' },
        data: {},
        settings: {}
      };
      COLLECTIONS.forEach(function (collection) {
        if (Array.isArray(raw[collection.id])) converted.data[collection.id] = raw[collection.id];
      });
      if (Array.isArray(raw.wallets)) converted.data.wallets = raw.wallets;
      if (isPlainObject(raw.settings)) converted.settings = raw.settings;
      return { ok: true, bundle: converted, legacy: true };
    }
    return fail(t('Đây không phải file sao lưu của UniSpace (thiếu trường "appId").', 'This is not a UniSpace backup file (missing "appId").'), 'format');
  }
  /** Migration theo phiên bản lược đồ. Mỗi bước nâng schemaVersion lên 1. */
  const MIGRATIONS = {
    // v1 -> v2: bổ sung ví, chuẩn hóa số tiền & thêm mảng tags
    1: function (bundle) {
      if (!bundle.data) bundle.data = {};
      if (!Array.isArray(bundle.data.wallets)) bundle.data.wallets = [];
      if (!isPlainObject(bundle.settings)) bundle.settings = {};
      Object.keys(bundle.data).forEach(function (key) {
        if (Array.isArray(bundle.data[key])) {
          bundle.data[key] = bundle.data[key].map(function (record) {
            if (!isPlainObject(record)) return record;
            const copy = sanitizeObject(record);
            if (copy.tags === undefined && (key === 'transactions')) copy.tags = [];
            return copy;
          });
        }
      });
      bundle.schemaVersion = 2;
      return bundle;
    }
  };
  function migrateBundle(bundle) {
    const notes = [];
    let version = Number(bundle.schemaVersion);
    if (!Number.isFinite(version)) version = 1;
    if (version < MIN_SCHEMA_VERSION) {
      return fail(t('File sao lưu dùng lược đồ quá cũ (v' + version + ').', 'Backup schema is too old (v' + version + ').'), 'schema');
    }
    if (version > SCHEMA_VERSION) {
      return fail(t('File sao lưu được tạo bởi phiên bản UniSpace mới hơn (lược đồ v' + version + ' > v' + SCHEMA_VERSION + '). Hãy cập nhật ứng dụng trước khi khôi phục.', 'This backup was created by a newer UniSpace version (schema v' + version + ' > v' + SCHEMA_VERSION + '). Update the app before restoring.'), 'schema');
    }
    while (version < SCHEMA_VERSION) {
      const step = MIGRATIONS[version];
      if (!step) {
        return fail(t('Không có đường nâng cấp từ lược đồ v' + version + '.', 'No migration path from schema v' + version + '.'), 'schema');
      }
      bundle = step(bundle);
      version = Number(bundle.schemaVersion) || (version + 1);
      notes.push('schema v' + version);
    }
    return { ok: true, bundle: bundle, notes: notes };
  }
  /** Kiểm tra toàn vẹn nội dung file (cảnh báo, không chặn) */
  function checkIntegrity(bundle) {
    if (!bundle.integrity || !bundle.integrity.checksum) {
      return { ok: true, warning: t('File không có checksum (có thể do phiên bản cũ).', 'File has no checksum (possibly an older version).') };
    }
    const source = JSON.stringify({ data: bundle.data, settings: bundle.settings, counts: bundle.counts });
    const actual = checksum(source);
    if (actual !== bundle.integrity.checksum) {
      return { ok: false, warning: t('Checksum không khớp — file có thể đã bị sửa hoặc hỏng trong quá trình tải.', 'Checksum mismatch — the file may have been edited or corrupted during download.') };
    }
    return { ok: true, warning: '' };
  }
  /**
   * Xác thực + chuẩn hóa một bundle: trả về bundle đã migrate kèm dữ liệu sạch.
   * Không ghi gì vào localStorage.
   */
  function validateBundle(raw) {
    const normalized = normalizeBundle(raw);
    if (!normalized.ok) return normalized;
    const versionCheck = migrateBundle(normalized.bundle);
    if (!versionCheck.ok) return versionCheck;
    const bundle = versionCheck.bundle;
    if (!isPlainObject(bundle.data) && !isPlainObject(bundle.settings)) {
      return fail(t('File sao lưu không có phần dữ liệu.', 'Backup file has no data section.'), 'format');
    }
    const warnings = [];
    if (normalized.legacy) warnings.push(t('Đã nhận diện file sao lưu định dạng cũ.', 'Legacy backup format detected.'));
    if (Number(bundle.backupVersion) > BACKUP_VERSION) {
      warnings.push(t('File được tạo bởi phiên bản sao lưu mới hơn (v' + bundle.backupVersion + ').', 'File was created by a newer backup version (v' + bundle.backupVersion + ').'));
    }
    const integrity = checkIntegrity(bundle);
    if (integrity.warning) warnings.push(integrity.warning);
    const cleaned = {
      data: {},
      invalid: {},
      settings: {},
      ignoredSettings: {}
    };
    COLLECTIONS.forEach(function (collection) {
      const source = bundle.data && Array.isArray(bundle.data[collection.id]) ? bundle.data[collection.id] : [];
      const accepted = [];
      const rejected = [];
      source.forEach(function (rawRecord, index) {
        const built = collection.build(rawRecord);
        if (built && built.record) accepted.push(built.record);
        else rejected.push({ index: index, error: (built && built.error) || t('Không đọc được', 'Unreadable'), record: rawRecord });
      });
      cleaned.data[collection.id] = accepted;
      cleaned.invalid[collection.id] = rejected;
    });
    const walletSource = bundle.data && Array.isArray(bundle.data.wallets) ? bundle.data.wallets : [];
    cleaned.data.wallets = Array.from(new Set(walletSource.map(w => str(w).trim()).filter(Boolean)));
    // Hồ sơ người dùng (email, initials, avatar...) — object đơn, không phải danh sách
    cleaned.data.user = isPlainObject(bundle.data && bundle.data.user) ? sanitizeObject(bundle.data.user) : null;
    SETTINGS.forEach(function (setting) {
      const value = bundle.settings ? bundle.settings[setting.id] : undefined;
      if (value === undefined || value === null) return;
      if (setting.validate(value)) cleaned.settings[setting.id] = str(value);
      else cleaned.ignoredSettings[setting.id] = t('Giá trị không hợp lệ, sẽ bỏ qua.', 'Invalid value, skipped.');
    });
    if (bundle.settings && Array.isArray(bundle.settings.communityQuotes)) {
      cleaned.settings.communityQuotes = bundle.settings.communityQuotes.filter(q =>
        isPlainObject(q) && typeof q.text === 'string' && (q.language === 'vi' || q.language === 'en'));
    }
    const totals = { records: 0, invalid: 0 };
    COLLECTIONS.forEach(function (collection) {
      totals.records += cleaned.data[collection.id].length;
      totals.invalid += cleaned.invalid[collection.id].length;
    });
    totals.records += cleaned.data.wallets.length;
    return {
      ok: true,
      bundle: bundle,
      meta: {
        createdAt: bundle.createdAt || '',
        createdAtLabel: bundle.createdAt ? formatDateTime(bundle.createdAt) : '—',
        user: bundle.user && bundle.user.name ? str(bundle.user.name) : '—',
        schemaVersion: Number(bundle.schemaVersion) || 1,
        backupVersion: Number(bundle.backupVersion) || 1,
        legacy: normalized.legacy,
        notes: versionCheck.notes || []
      },
      warnings: warnings,
      data: cleaned.data,
      invalid: cleaned.invalid,
      settings: cleaned.settings,
      ignoredSettings: cleaned.ignoredSettings,
      totals: totals
    };
  }
  /* ---------- 7. PHÁT HIỆN TRÙNG LẶP & LẬP KẾ HOẠCH ---------- */
  function recordsEqual(a, b) {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch (e) {
      return false;
    }
  }
  function indexExisting(list, collection) {
    const byId = new Map();
    const byFingerprint = new Map();
    list.forEach(function (record) {
      if (!isPlainObject(record)) return;
      if (record.id) byId.set(str(record.id), record);
      let fp = '';
      try { fp = collection.fingerprint(record); } catch (e) { fp = ''; }
      if (fp && !byFingerprint.has(fp)) byFingerprint.set(fp, record);
    });
    return { byId: byId, byFingerprint: byFingerprint };
  }
  /**
   * Lập kế hoạch khôi phục — KHÔNG ghi dữ liệu.
   * options: { strategy, conflict, collections: [id] }
   */
  function buildRestorePlan(validation, options) {
    const opts = options || {};
    const strategy = [STRATEGY.MERGE, STRATEGY.IMPORT, STRATEGY.REPLACE].indexOf(opts.strategy) !== -1
      ? opts.strategy : STRATEGY.MERGE;
    const conflict = Object.keys(CONFLICT).map(k => CONFLICT[k]).indexOf(opts.conflict) !== -1
      ? opts.conflict : CONFLICT.SKIP;
    const selected = Array.isArray(opts.collections) && opts.collections.length
      ? opts.collections
      : COLLECTIONS.map(c => c.id).concat(['wallets']);
    const plan = {
      strategy: strategy,
      conflict: conflict,
      collections: [],
      totals: {
        incoming: 0, existing: 0, create: 0, keep: 0, update: 0,
        skip: 0, replace: 0, invalid: 0, duplicate: 0, identical: 0
      },
      selected: selected
    };
    COLLECTIONS.forEach(function (collection) {
      if (selected.indexOf(collection.id) === -1) return;
      const existing = readCollection(collection);
      const incoming = validation.data[collection.id] || [];
      const invalid = validation.invalid[collection.id] || [];
      const index = indexExisting(existing, collection);
      const actions = [];
      incoming.forEach(function (record) {
        const matchedById = record.id ? index.byId.get(str(record.id)) : null;
        const fp = collection.fingerprint(record);
        const matchedByContent = index.byFingerprint.get(fp) || null;
        const match = matchedById || matchedByContent;
        const isIdentical = !!match && recordsEqual(match, record);
        let action = 'create';
        let reason = 'new';
        if (strategy === STRATEGY.REPLACE) {
          action = 'replace';
          reason = match ? 'overwrite' : 'new';
        } else if (strategy === STRATEGY.IMPORT) {
          action = match ? 'create-new-id' : 'create';
          reason = match ? (isIdentical ? 'duplicate' : 'conflict') : 'new';
        } else if (!match) {
          action = 'create';
          reason = 'new';
        } else if (isIdentical && !matchedById) {
          action = 'skip';
          reason = 'duplicate';
        } else if (isIdentical && matchedById) {
          action = 'skip';
          reason = 'duplicate';
        } else {
          reason = 'conflict';
          if (conflict === CONFLICT.BACKUP) action = 'update';
          else if (conflict === CONFLICT.IMPORT) action = 'create-new-id';
          else if (conflict === CONFLICT.KEEP) action = 'keep';
          else action = 'skip';
        }
        actions.push({
          record: record,
          action: action,
          reason: reason,
          matchId: match ? str(match.id || '') : '',
          matchedBy: matchedById ? 'id' : (matchedByContent ? 'content' : '')
        });
      });
      const counts = actions.reduce(function (acc, item) {
        acc.total++;
        if (item.action === 'create') acc.create++;
        else if (item.action === 'create-new-id') acc.create++;
        else if (item.action === 'update') acc.update++;
        else if (item.action === 'keep') acc.keep++;
        else if (item.action === 'replace') acc.replace++;
        else if (item.action === 'skip') acc.skip++;
        if (item.reason === 'duplicate') acc.identical++;
        if (item.reason === 'conflict' || item.reason === 'overwrite') acc.duplicate++;
        return acc;
      }, { total: 0, create: 0, update: 0, keep: 0, skip: 0, replace: 0, identical: 0, duplicate: 0 });
      plan.collections.push({
        id: collection.id,
        label: collection.label,
        labelEn: collection.labelEn,
        existing: existing.length,
        incoming: incoming.length,
        invalid: invalid,
        actions: actions,
        counts: counts
      });
      plan.totals.incoming += incoming.length;
      plan.totals.existing += existing.length;
      plan.totals.create += counts.create;
      plan.totals.update += counts.update;
      plan.totals.keep += counts.keep;
      plan.totals.skip += counts.skip;
      plan.totals.replace += counts.replace;
      plan.totals.invalid += invalid.length;
      plan.totals.identical += counts.identical;
      plan.totals.duplicate += counts.duplicate;
    });
    /* Danh sách ví (mảng chuỗi) — xử lý riêng */
    if (selected.indexOf('wallets') !== -1) {
      const existingWallets = readWallets();
      const incomingWallets = validation.data.wallets || [];
      const existingSet = new Set(existingWallets.map(normText));
      const actions = incomingWallets.map(function (name) {
        const isDup = existingSet.has(normText(name));
        return { record: name, action: strategy === STRATEGY.REPLACE ? 'replace' : (isDup ? 'skip' : 'create'), reason: isDup ? 'duplicate' : 'new' };
      });
      const counts = actions.reduce(function (acc, item) {
        acc.total++;
        if (item.action === 'create' || item.action === 'replace') acc.create++;
        else acc.skip++;
        if (item.reason === 'duplicate') acc.identical++;
        return acc;
      }, { total: 0, create: 0, update: 0, keep: 0, skip: 0, replace: 0, identical: 0, duplicate: 0 });
      plan.collections.push({
        id: 'wallets',
        label: 'Ví',
        labelEn: 'Wallets',
        existing: existingWallets.length,
        incoming: incomingWallets.length,
        invalid: [],
        actions: actions,
        counts: counts
      });
      plan.totals.incoming += incomingWallets.length;
      plan.totals.existing += existingWallets.length;
      plan.totals.create += counts.create;
      plan.totals.skip += counts.skip;
      plan.totals.identical += counts.identical;
      plan.totals.duplicate += counts.duplicate;
      if (strategy === STRATEGY.REPLACE) plan.totals.replace += counts.replace;
    }
    return plan;
  }
  /* ---------- 8. ÁP DỤNG KHÔI PHỤC (AN TOÀN + ROLLBACK) ---------- */
  function ensureUniqueIds(list) {
    const seen = new Set();
    let regenerated = 0;
    list.forEach(function (record) {
      if (!isPlainObject(record)) return;
      const id = str(record.id);
      if (!id || seen.has(id)) {
        record.originalId = record.originalId || id || '';
        record.id = uidSafe();
        regenerated++;
      }
      seen.add(str(record.id));
    });
    return regenerated;
  }
  /** Dựng mảng cuối cùng cho một collection theo kế hoạch */
  function buildFinalList(plan, collectionPlan) {
    const strategy = plan.strategy;
    const incoming = collectionPlan.actions.map(a => a.record);
    if (strategy === STRATEGY.REPLACE) {
      const finalList = clone(incoming) || [];
      ensureUniqueIds(finalList);
      return { list: finalList, created: 0, updated: 0, skipped: 0, kept: 0, replaced: finalList.length };
    }
    if (collectionPlan.id === 'wallets') {
      const existing = readWallets();
      const existingSet = new Set(existing.map(normText));
      const finalList = existing.slice();
      let created = 0, skipped = 0;
      incoming.forEach(function (name) {
        if (walletExists(existingSet, name)) { skipped++; return; }
        existingSet.add(normText(name));
        finalList.push(name);
        created++;
      });
      return { list: finalList, created: created, updated: 0, skipped: skipped, kept: 0, replaced: 0 };
    }
    const collection = COLLECTIONS.find(c => c.id === collectionPlan.id);
    const existing = readCollection(collection);
    const finalList = clone(existing) || [];
    const idIndex = new Map();
    finalList.forEach(function (record, i) {
      if (isPlainObject(record) && record.id) idIndex.set(str(record.id), i);
    });
    let created = 0, updated = 0, skipped = 0, kept = 0;
    collectionPlan.actions.forEach(function (item) {
      if (item.action === 'skip') { skipped++; return; }
      if (item.action === 'keep') { kept++; return; }
      if (item.action === 'update') {
        const position = idIndex.get(str(item.matchId));
        if (typeof position === 'number') {
          const merged = clone(item.record) || item.record;
          finalList[position] = merged;
          updated++;
        } else {
          finalList.push(clone(item.record));
          created++;
        }
        return;
      }
      // create / create-new-id
      let record = clone(item.record) || item.record;
      if (item.action === 'create-new-id' || idIndex.has(str(record.id))) {
        record.originalId = record.originalId || str(record.id);
        record.id = uidSafe();
      }
      idIndex.set(str(record.id), finalList.length);
      finalList.push(record);
      created++;
    });
    ensureUniqueIds(finalList);
    return { list: finalList, created: created, updated: updated, skipped: skipped, kept: kept, replaced: 0 };
  }
  function walletExists(set, value) {
    return set.has(normText(value));
  }
  /**
   * Áp dụng khôi phục.
   * options: { strategy, conflict, collections, restoreSettings }
   * Trả về { ok, summary } hoặc { ok:false, error, rolledBack }.
   */
  function applyRestore(validation, options) {
    const opts = options || {};
    const plan = buildRestorePlan(validation, opts);
    const restoreSettings = opts.restoreSettings !== false;
    // 1) Snapshot an toàn — bắt buộc trước khi ghi bất cứ thứ gì
    const safety = createSafetySnapshot('restore:' + plan.strategy);
    if (!safety.ok) return { ok: false, error: safety.error, rolledBack: false };
    const writes = [];
    const summary = {
      strategy: plan.strategy,
      conflict: plan.conflict,
      created: 0, updated: 0, skipped: 0, kept: 0, replaced: 0,
      collections: [],
      snapshotId: safety.snapshot.id,
      settingsRestored: []
    };
    try {
      // 2) Dựng & ghi từng collection
      plan.collections.forEach(function (collectionPlan) {
        const built = buildFinalList(plan, collectionPlan);
        writes.push({ key: collectionPlan.id === 'wallets' ? WALLETS_KEY : (COLLECTIONS.find(c => c.id === collectionPlan.id) || {}).storage, value: built.list });
        summary.created += built.created;
        summary.updated += built.updated;
        summary.skipped += built.skipped;
        summary.kept += built.kept;
        summary.replaced += built.replaced || 0;
        summary.collections.push({
          id: collectionPlan.id,
          label: collectionPlan.label,
          created: built.created,
          updated: built.updated,
          skipped: built.skipped,
          kept: built.kept,
          total: built.list.length
        });
      });
      // 2b) Kiểm tra trước dung lượng còn trống để tránh ghi dở dang
      const needed = writes.reduce(function (sum, write) {
        const nextSize = byteSize(JSON.stringify(write.value));
        const prevSize = byteSize(readRaw(write.key) || '');
        return sum + Math.max(0, nextSize - prevSize);
      }, 0);
      if (needed > 0 && !hasFreeSpace(needed + 2048)) {
        throw new Error(t('Không đủ dung lượng trống trong trình duyệt để khôi phục (cần thêm khoảng ' + formatSize(needed) + '). Dữ liệu hiện tại không bị thay đổi.',
          'Not enough free browser storage to restore (about ' + formatSize(needed) + ' more needed). Your current data is unchanged.'));
      }
      // 3) Ghi dữ liệu (ghi trước, xác minh sau; lỗi -> rollback)
      for (let i = 0; i < writes.length; i++) {
        const write = writes[i];
        if (!write.key) throw new Error('Không xác định được khóa lưu trữ cho ' + write.key);
        if (!writeRaw(write.key, JSON.stringify(write.value))) {
          throw new Error(t('Trình duyệt từ chối ghi dữ liệu (có thể do hết dung lượng).', 'Browser refused to write data (storage may be full).'));
        }
      }
      // 4) Ghi cài đặt nếu người dùng chọn
      if (restoreSettings) {
        const settingsToWrite = validation.settings || {};
        Object.keys(settingsToWrite).forEach(function (id) {
          if (id === 'communityQuotes') {
            writeRaw('unispace_community_quotes', JSON.stringify(settingsToWrite[id]));
            summary.settingsRestored.push('communityQuotes');
            return;
          }
          const setting = SETTINGS.find(s => s.id === id);
          if (!setting) return;
          // Mỗi khóa có định dạng lưu riêng: phần lớn lưu chuỗi thô, riêng ví mặc định lưu JSON
          writeRaw(setting.storage, setting.json ? JSON.stringify(str(settingsToWrite[id])) : str(settingsToWrite[id]));
          summary.settingsRestored.push(id);
        });
        const userRecord = validation.data.user;
        if (isPlainObject(userRecord)) {
          writeRaw('unispace_user', JSON.stringify(userRecord));
          summary.settingsRestored.push('userRecord');
        }
        // Đánh dấu đã có dữ liệu để không seed lại demo
        if (!readRaw('unispace_seeded')) writeRaw('unispace_seeded', '1');
      }
      // 5) Xác minh sau khi ghi
      const verification = verifyApplied(writes);
      if (!verification.ok) {
        throw new Error(verification.error);
      }
      // 6) Đánh dấu dữ liệu là "do người dùng tạo" để tính năng đổi vai trò
      //    không seed lại dữ liệu demo đè lên dữ liệu vừa khôi phục
      writeRaw('unispace_seed_stamp', 'restored-' + Date.now());
      // 7) Hoàn tất — vẽ lại toàn bộ giao diện (toast do lớp UI hiển thị)
      notifyDataChanged(false);
      applyRestoredSettings(summary.settingsRestored);
      return { ok: true, summary: summary, plan: plan, snapshotId: safety.snapshot.id };
    } catch (error) {
      // Rollback về trạng thái hợp lệ gần nhất
      restoreSnapshotEntries(safety.snapshot.entries);
      const verify = verifySnapshotApplied(safety.snapshot);
      return {
        ok: false,
        error: (error && error.message) || str(error),
        rolledBack: verify.ok,
        rollbackError: verify.ok ? '' : verify.error
      };
    }
  }
  /** Thử cấp phát tạm để ước lượng dung lượng trống trước khi ghi */
  function hasFreeSpace(bytes) {
    const probeKey = 'unispace_space_probe';
    try {
      localStorage.setItem(probeKey, 'x'.repeat(Math.max(0, Math.floor(bytes))));
      localStorage.removeItem(probeKey);
      return true;
    } catch (e) {
      try { localStorage.removeItem(probeKey); } catch (cleanupError) { /* bỏ qua */ }
      return false;
    }
  }
  function verifyApplied(writes) {
    for (let i = 0; i < writes.length; i++) {
      const write = writes[i];
      const raw = readRaw(write.key);
      const parsed = parseJsonSafe(raw, null);
      if (!Array.isArray(parsed)) {
        return { ok: false, error: t('Dữ liệu sau khôi phục không đọc được ở khóa ' + write.key + '.', 'Restored data could not be read at key ' + write.key + '.') };
      }
      if (parsed.length !== write.value.length) {
        return { ok: false, error: t('Số bản ghi sau khôi phục không khớp (' + write.key + ').', 'Restored record count mismatch (' + write.key + ').') };
      }
      if (write.key !== WALLETS_KEY) {
        const ids = new Set();
        for (let j = 0; j < parsed.length; j++) {
          const record = parsed[j];
          if (!isPlainObject(record)) {
            return { ok: false, error: t('Có bản ghi hỏng trong ' + write.key + '.', 'Corrupted record found in ' + write.key + '.') };
          }
          const id = str(record.id);
          if (id && ids.has(id)) {
            return { ok: false, error: t('Trùng ID sau khôi phục trong ' + write.key + '.', 'Duplicate id after restore in ' + write.key + '.') };
          }
          if (id) ids.add(id);
        }
      }
    }
    return { ok: true };
  }
  /** Đọc lại một cài đặt đúng định dạng lưu của nó (chuỗi thô hoặc JSON) */
  function currentSettingValue(id) {
    const setting = SETTINGS.find(s => s.id === id);
    if (!setting) return '';
    const value = readSettingRaw(setting);
    return value === null ? '' : str(value);
  }
  function applyRestoredSettings(ids) {
    if (!ids || !ids.length) return;
    if (ids.indexOf('theme') !== -1 && typeof window.applyTheme === 'function') {
      try { window.applyTheme(currentSettingValue('theme') || 'light', true); } catch (e) { /* theme không bắt buộc */ }
    }
    if (ids.indexOf('fontScale') !== -1 && typeof window.applyFontScale === 'function') {
      try { window.applyFontScale(currentSettingValue('fontScale') || '100', true); } catch (e) { /* bỏ qua */ }
    }
    if (ids.indexOf('contrast') !== -1 && typeof window.applyContrast === 'function') {
      try { window.applyContrast(currentSettingValue('contrast') || 'normal', true); } catch (e) { /* bỏ qua */ }
    }
    if (ids.indexOf('language') !== -1 && window.UniI18n && typeof window.UniI18n.setLanguage === 'function') {
      try { window.UniI18n.setLanguage(currentSettingValue('language') || 'vi'); } catch (e) { /* bỏ qua */ }
    }
  }
  /** Báo cho toàn bộ trang vẽ lại sau khi dữ liệu thay đổi */
  function notifyDataChanged(loud) {
    try {
      window.dispatchEvent(new Event('unispace:change'));
      window.dispatchEvent(new CustomEvent('unispace:restored', { detail: {} }));
    } catch (e) { /* CustomEvent không khả dụng ở môi trường rất cũ */ }
    if (loud && typeof window.toast === 'function') {
      window.toast(t('Đã khôi phục dữ liệu thành công.', 'Data restored successfully.'));
    }
  }
  /* ---------- 9. GIAO DIỆN ---------- */
  const state = {
    pending: null,      // { validation, fileName, size, rawText }
    strategy: STRATEGY.MERGE,
    conflict: CONFLICT.SKIP,
    selected: COLLECTIONS.map(c => c.id).concat(['wallets']),
    restoreSettings: true,
    busy: false
  };
  function el(id) { return document.getElementById(id); }
  function collectionLabel(collectionPlan) {
    return t(collectionPlan.label, collectionPlan.labelEn || collectionPlan.label);
  }
  function buildModal() {
    if (el('backupModal')) return;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'backupModal';
    overlay.innerHTML =
      '<div class="modal wide bk-modal" role="dialog" aria-modal="true" aria-labelledby="backupModalTitle">' +
        '<div class="modal-header">' +
          '<h3 id="backupModalTitle">' +
            '<span class="bk-title-icon" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>' +
            '</span> Sao lưu &amp; Khôi phục' +
          '</h3>' +
          '<button type="button" class="modal-close" data-close aria-label="Đóng">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="bk-tabs" role="tablist" aria-label="Sao lưu và khôi phục">' +
          '<button type="button" class="bk-tab active" role="tab" data-bk-tab="backup" aria-selected="true">Sao lưu</button>' +
          '<button type="button" class="bk-tab" role="tab" data-bk-tab="restore" aria-selected="false">Khôi phục</button>' +
          '<button type="button" class="bk-tab" role="tab" data-bk-tab="safety" aria-selected="false">Bản chụp an toàn</button>' +
        '</div>' +
        '<div class="modal-body bk-body">' +
          /* ----- TAB: SAO LƯU ----- */
          '<section class="bk-panel active" id="bkPanel-backup" role="tabpanel">' +
            '<p class="text-soft bk-lead">Sao lưu toàn bộ giao dịch, ngân sách, danh mục, lịch trình, công việc, ghi chú, nhóm chia tiền, ví và cài đặt vào một file JSON duy nhất.</p>' +
            '<div class="bk-stats" id="bkStats"></div>' +
            '<div class="bk-actions">' +
              '<button type="button" class="btn btn-primary" id="bkCreateBtn">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>' +
                ' Tạo bản sao lưu &amp; tải xuống' +
              '</button>' +
              '<button type="button" class="btn btn-ghost" id="bkPreviewJsonBtn">Xem nội dung JSON</button>' +
            '</div>' +
            '<div id="bkPreviewJsonWrap" class="bk-json-wrap" hidden><pre class="bk-json" id="bkPreviewJson"></pre></div>' +
            '<h4 class="bk-subtitle">Lịch sử sao lưu trên thiết bị này</h4>' +
            '<p class="text-faint bk-hint">Chỉ lưu thông tin mô tả của các lần sao lưu (thời điểm, dung lượng) — file sao lưu vẫn nằm trong thư mục Tải xuống của bạn.</p>' +
            '<div id="bkHistory" class="bk-history"></div>' +
            '<div class="bk-actions end"><button type="button" class="btn btn-ghost btn-sm" id="bkClearHistoryBtn">Xóa lịch sử</button></div>' +
          '</section>' +
          /* ----- TAB: KHÔI PHỤC ----- */
          '<section class="bk-panel" id="bkPanel-restore" role="tabpanel">' +
            '<div class="bk-drop" id="bkDrop" tabindex="0" role="button" aria-label="Chọn file sao lưu JSON">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>' +
              '<strong>Chọn hoặc kéo thả file sao lưu (.json)</strong>' +
              '<span class="text-faint">Dữ liệu hiện tại sẽ KHÔNG bị thay đổi cho tới khi bạn xác nhận.</span>' +
            '</div>' +
            '<input type="file" id="bkFileInput" accept="application/json,.json" hidden>' +
            '<div id="bkFileStatus" class="bk-file-status" hidden></div>' +
            '<div id="bkPreview" hidden></div>' +
            '<div id="bkOptions" hidden>' +
              '<h4 class="bk-subtitle">1. Chọn cách khôi phục</h4>' +
              '<div class="bk-strategies" id="bkStrategy">' +
                '<label class="bk-strategy">' +
                  '<input type="radio" name="bkStrategy" value="merge" checked>' +
                  '<span class="bk-strategy-body"><strong>Gộp dữ liệu</strong>' +
                  '<span>Giữ nguyên dữ liệu hiện có, chỉ thêm bản ghi mới và xử lý bản ghi trùng theo lựa chọn bên dưới.</span></span>' +
                '</label>' +
                '<label class="bk-strategy">' +
                  '<input type="radio" name="bkStrategy" value="import">' +
                  '<span class="bk-strategy-body"><strong>Khôi phục không gộp</strong>' +
                  '<span>Nhập toàn bộ bản ghi trong file thành bản ghi mới (tự sinh ID mới), cho phép tồn tại bản ghi trùng.</span></span>' +
                '</label>' +
                '<label class="bk-strategy bk-strategy-danger">' +
                  '<input type="radio" name="bkStrategy" value="replace">' +
                  '<span class="bk-strategy-body"><strong>Thay thế dữ liệu</strong>' +
                  '<span>Xóa dữ liệu hiện tại của các mục đã chọn và thay bằng dữ liệu trong file. Luôn tạo bản chụp an toàn trước khi thay.</span></span>' +
                '</label>' +
              '</div>' +
              '<div class="bk-field" id="bkConflictWrap">' +
                '<label for="bkConflict">2. Khi gặp bản ghi trùng, xử lý thế nào?</label>' +
                '<select class="select" id="bkConflict">' +
                  '<option value="skip">Bỏ qua bản ghi trùng (giữ dữ liệu hiện tại)</option>' +
                  '<option value="keep">Giữ bản ghi hiện tại</option>' +
                  '<option value="backup">Dùng bản ghi trong file (ghi đè)</option>' +
                  '<option value="import">Nhập thành bản ghi riêng (ID mới)</option>' +
                '</select>' +
              '</div>' +
              '<h4 class="bk-subtitle">3. Chọn dữ liệu cần khôi phục</h4>' +
              '<div class="bk-collections" id="bkCollections"></div>' +
              '<label class="bk-toggle-row"><input type="checkbox" id="bkRestoreSettings" checked>' +
                '<span>Khôi phục cả cài đặt (theme, ngôn ngữ, cỡ chữ, tên hiển thị…)</span></label>' +
              '<label class="bk-toggle-row bk-danger-row" id="bkReplaceConfirmRow" hidden>' +
                '<input type="checkbox" id="bkReplaceConfirm">' +
                '<span>Tôi hiểu rằng dữ liệu hiện tại của các mục đã chọn sẽ bị xóa và thay thế.</span></label>' +
              '<div class="bk-actions">' +
                '<button type="button" class="btn btn-ghost" id="bkResetBtn">Hủy và chọn file khác</button>' +
                '<button type="button" class="btn btn-primary" id="bkRestoreBtn">Khôi phục dữ liệu</button>' +
              '</div>' +
              '<div id="bkResult" class="bk-result" hidden></div>' +
            '</div>' +
          '</section>' +
          /* ----- TAB: BẢN CHỤP AN TOÀN ----- */
          '<section class="bk-panel" id="bkPanel-safety" role="tabpanel">' +
            '<p class="text-soft bk-lead">Mỗi lần khôi phục, UniSpace tự động chụp lại toàn bộ dữ liệu hiện tại trước khi ghi. Nếu kết quả không như mong muốn, bạn có thể quay lại bản chụp này.</p>' +
            '<div id="bkSnapshots" class="bk-history"></div>' +
          '</section>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    bindModalEvents();
  }
  function bindModalEvents() {
    const overlay = el('backupModal');
    overlay.querySelectorAll('[data-bk-tab]').forEach(function (btn) {
      btn.addEventListener('click', () => switchTab(btn.dataset.bkTab));
    });
    el('bkCreateBtn').addEventListener('click', function () {
      try {
        const result = downloadBackup();
        toast(t('Đã tạo bản sao lưu (' + formatSize(result.size) + ') và bắt đầu tải xuống.',
          'Backup created (' + formatSize(result.size) + ') and the download has started.'));
        renderHistory();
        renderStats();
      } catch (error) {
        toast(t('Không tạo được bản sao lưu: ', 'Could not create the backup: ') + ((error && error.message) || error), 'error');
      }
    });
    el('bkPreviewJsonBtn').addEventListener('click', function () {
      const wrap = el('bkPreviewJsonWrap');
      const pre = el('bkPreviewJson');
      if (!wrap.hidden) { wrap.hidden = true; return; }
      const json = buildBackupJson(createBundle());
      pre.textContent = json.length > 20000 ? json.slice(0, 20000) + '\n… (' + formatSize(byteSize(json)) + ')' : json;
      wrap.hidden = false;
    });
    el('bkClearHistoryBtn').addEventListener('click', function () {
      const removed = clearHistory();
      renderHistory();
      toast(removed ? t('Đã xóa lịch sử sao lưu.', 'Backup history cleared.') : t('Lịch sử đang trống.', 'History is already empty.'));
    });
    const drop = el('bkDrop');
    const fileInput = el('bkFileInput');
    drop.addEventListener('click', () => fileInput.click());
    drop.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
    });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('is-over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
    drop.addEventListener('drop', function (e) {
      e.preventDefault();
      drop.classList.remove('is-over');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFile(file);
    });
    fileInput.addEventListener('change', function () {
      const file = fileInput.files && fileInput.files[0];
      if (file) handleFile(file);
      fileInput.value = '';
    });
    el('bkStrategy').addEventListener('change', function (e) {
      if (!e.target.matches('input[name="bkStrategy"]')) return;
      state.strategy = e.target.value;
      syncStrategyUi();
      renderPreview();
    });
    el('bkConflict').addEventListener('change', function () {
      state.conflict = el('bkConflict').value;
      renderPreview();
    });
    el('bkCollections').addEventListener('change', function (e) {
      const checkbox = e.target.closest('input[data-bk-collection]');
      if (!checkbox) return;
      const id = checkbox.dataset.bkCollection;
      if (checkbox.checked) {
        if (state.selected.indexOf(id) === -1) state.selected.push(id);
      } else {
        state.selected = state.selected.filter(x => x !== id);
      }
      renderPreview();
    });
    el('bkRestoreSettings').addEventListener('change', function () {
      state.restoreSettings = el('bkRestoreSettings').checked;
      renderPreview();
    });
    el('bkReplaceConfirm').addEventListener('change', syncRestoreButton);
    el('bkResetBtn').addEventListener('click', resetPending);
    el('bkRestoreBtn').addEventListener('click', runRestore);
  }
  function switchTab(name) {
    document.querySelectorAll('#backupModal .bk-tab').forEach(function (btn) {
      const active = btn.dataset.bkTab === name;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('#backupModal .bk-panel').forEach(function (panel) {
      panel.classList.toggle('active', panel.id === 'bkPanel-' + name);
    });
    if (name === 'safety') renderSnapshots();
    if (name === 'backup') { renderStats(); renderHistory(); }
  }
  function syncStrategyUi() {
    const isReplace = state.strategy === STRATEGY.REPLACE;
    const isMerge = state.strategy === STRATEGY.MERGE;
    el('bkConflictWrap').hidden = !isMerge;
    el('bkReplaceConfirmRow').hidden = !isReplace;
    if (!isReplace) el('bkReplaceConfirm').checked = false;
    document.querySelectorAll('#bkStrategy .bk-strategy').forEach(function (node) {
      const input = node.querySelector('input');
      node.classList.toggle('active', input && input.checked);
    });
    syncRestoreButton();
  }
  function syncRestoreButton() {
    const btn = el('bkRestoreBtn');
    if (!btn) return;
    const isReplace = state.strategy === STRATEGY.REPLACE;
    const confirmed = !isReplace || el('bkReplaceConfirm').checked;
    btn.disabled = state.busy || !state.pending || !state.selected.length || !confirmed;
    btn.classList.toggle('btn-danger', isReplace);
    btn.classList.toggle('btn-primary', !isReplace);
  }
  function renderStats() {
    const box = el('bkStats');
    if (!box) return;
    const summary = summarizeCurrentData();
    const rows = COLLECTIONS.map(function (collection) {
      const count = summary.collections[collection.id] || 0;
      return '<div class="bk-stat"><b>' + count + '</b><span>' + escapeHtml(t(collection.label, collection.labelEn)) + '</span></div>';
    });
    rows.push('<div class="bk-stat"><b>' + (summary.collections.wallets || 0) + '</b><span>' + escapeHtml(t('Ví', 'Wallets')) + '</span></div>');
    rows.push('<div class="bk-stat bk-stat-wide"><b>' + formatSize(summary.size) + '</b><span>' + escapeHtml(t('Dung lượng dữ liệu hiện tại', 'Current data size')) + '</span></div>');
    box.innerHTML = rows.join('');
  }
  function renderHistory() {
    const box = el('bkHistory');
    if (!box) return;
    const list = readHistory();
    if (!list.length) {
      box.innerHTML = '<p class="bk-empty">' + escapeHtml(t('Chưa có lần sao lưu nào trên thiết bị này.', 'No backups on this device yet.')) + '</p>';
      return;
    }
    box.innerHTML = '<div class="bk-table-wrap"><table class="bk-table"><thead><tr>' +
      '<th>' + escapeHtml(t('Thời điểm', 'Created')) + '</th>' +
      '<th>' + escapeHtml(t('File', 'File')) + '</th>' +
      '<th>' + escapeHtml(t('Bản ghi', 'Records')) + '</th>' +
      '<th>' + escapeHtml(t('Dung lượng', 'Size')) + '</th>' +
      '</tr></thead><tbody>' +
      list.map(function (entry) {
        return '<tr>' +
          '<td>' + escapeHtml(formatDateTime(entry.createdAt)) + '</td>' +
          '<td class="bk-file-cell" title="' + escapeHtml(entry.fileName || '') + '">' + escapeHtml(entry.fileName || '—') + '</td>' +
          '<td>' + (Number(entry.records) || 0) + '</td>' +
          '<td>' + escapeHtml(formatSize(entry.size)) + '</td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function renderSnapshots() {
    const box = el('bkSnapshots');
    if (!box) return;
    const list = readSnapshots();
    if (!list.length) {
      box.innerHTML = '<p class="bk-empty">' + escapeHtml(t('Chưa có bản chụp an toàn nào. Bản chụp được tạo tự động ngay trước mỗi lần khôi phục.', 'No safety snapshots yet. One is created automatically before every restore.')) + '</p>';
      return;
    }
    box.innerHTML = list.map(function (snapshot) {
      const total = Object.keys(snapshot.counts || {}).reduce((sum, key) => sum + (Number(snapshot.counts[key]) || 0), 0);
      const size = byteSize(JSON.stringify(snapshot.entries || []));
      return '<div class="bk-snapshot">' +
        '<div class="bk-snapshot-main">' +
          '<strong>' + escapeHtml(formatDateTime(snapshot.createdAt)) + '</strong>' +
          '<span class="text-faint">' + escapeHtml(String(snapshot.reason || 'restore')) + ' · ' + total + ' ' + escapeHtml(t('bản ghi', 'records')) + ' · ' + formatSize(size) + '</span>' +
        '</div>' +
        '<div class="bk-snapshot-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-bk-restore-snapshot="' + escapeHtml(snapshot.id) + '">' + escapeHtml(t('Quay lại bản chụp này', 'Restore this snapshot')) + '</button>' +
          '<button type="button" class="btn btn-danger btn-sm" data-bk-delete-snapshot="' + escapeHtml(snapshot.id) + '" aria-label="' + escapeHtml(t('Xóa bản chụp', 'Delete snapshot')) + '">✕</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }
  function renderFileStatus(validation, fileName, size) {
    const box = el('bkFileStatus');
    box.hidden = false;
    const warnings = validation.warnings.map(w => '<li>' + escapeHtml(w) + '</li>').join('');
    box.className = 'bk-file-status is-ok';
    box.innerHTML =
      '<div class="bk-file-head">' +
        '<strong>' + escapeHtml(fileName) + '</strong>' +
        '<span class="badge badge-success">' + escapeHtml(t('Hợp lệ', 'Valid')) + '</span>' +
      '</div>' +
      '<div class="bk-file-meta">' +
        '<span>' + escapeHtml(t('Tạo lúc: ', 'Created: ')) + escapeHtml(validation.meta.createdAtLabel) + '</span>' +
        '<span>' + escapeHtml(t('Người dùng: ', 'User: ')) + escapeHtml(validation.meta.user) + '</span>' +
        '<span>' + escapeHtml(t('Lược đồ: ', 'Schema: ')) + 'v' + validation.meta.schemaVersion + '</span>' +
        '<span>' + escapeHtml(t('Dung lượng: ', 'Size: ')) + formatSize(size) + '</span>' +
        '<span>' + escapeHtml(t('Bản ghi: ', 'Records: ')) + validation.totals.records + '</span>' +
      '</div>' +
      (warnings ? '<ul class="bk-warn-list">' + warnings + '</ul>' : '');
  }
  function renderFileError(message, detail) {
    const box = el('bkFileStatus');
    box.hidden = false;
    box.className = 'bk-file-status is-error';
    box.innerHTML = '<div class="bk-file-head"><strong>' + escapeHtml(t('Không thể khôi phục file này', 'This file cannot be restored')) + '</strong>' +
      '<span class="badge badge-danger">' + escapeHtml(t('Không hợp lệ', 'Invalid')) + '</span></div>' +
      '<p>' + escapeHtml(message) + '</p>' +
      (detail ? '<p class="text-faint">' + escapeHtml(detail) + '</p>' : '');
  }
  function renderCollectionChoices(validation) {
    const box = el('bkCollections');
    const items = COLLECTIONS.map(c => ({
      id: c.id,
      label: t(c.label, c.labelEn),
      count: (validation.data[c.id] || []).length
    }));
    items.push({ id: 'wallets', label: t('Ví', 'Wallets'), count: (validation.data.wallets || []).length });
    box.innerHTML = items.map(function (item) {
      const checked = state.selected.indexOf(item.id) !== -1;
      return '<label class="bk-collection">' +
        '<input type="checkbox" data-bk-collection="' + escapeHtml(item.id) + '"' + (checked ? ' checked' : '') + '>' +
        '<span>' + escapeHtml(item.label) + '</span>' +
        '<b>' + item.count + '</b>' +
      '</label>';
    }).join('');
  }
  function renderPreview() {
    const box = el('bkPreview');
    if (!state.pending) {
      box.hidden = true;
      box.innerHTML = '';
      el('bkOptions').hidden = true;
      syncRestoreButton();
      return;
    }
    const validation = state.pending.validation;
    const plan = buildRestorePlan(validation, {
      strategy: state.strategy,
      conflict: state.conflict,
      collections: state.selected
    });
    state.plan = plan;
    renderCollectionChoices(validation);
    const rows = plan.collections.map(function (collectionPlan) {
      const c = collectionPlan.counts;
      const willWrite = state.strategy === STRATEGY.REPLACE
        ? collectionPlan.incoming
        : (c.create + c.update);
      return '<tr>' +
        '<td class="bk-col-name">' + escapeHtml(collectionLabel(collectionPlan)) + '</td>' +
        '<td>' + collectionPlan.incoming + '</td>' +
        '<td>' + collectionPlan.existing + '</td>' +
        '<td class="bk-cell-new">' + willWrite + '</td>' +
        '<td class="bk-cell-dup">' + (state.strategy === STRATEGY.REPLACE ? 0 : collectionPlan.counts.identical) + '</td>' +
        '<td class="bk-cell-warn">' + (state.strategy === STRATEGY.REPLACE ? collectionPlan.incoming : c.update) + '</td>' +
        '<td class="bk-cell-muted">' + (state.strategy === STRATEGY.REPLACE ? 0 : (c.skip + c.keep)) + '</td>' +
      '</tr>';
    }).join('');
    const invalidItems = [];
    plan.collections.forEach(function (collectionPlan) {
      (collectionPlan.invalid || []).slice(0, 3).forEach(function (item) {
        invalidItems.push(collectionLabel(collectionPlan) + ' #' + (item.index + 1) + ': ' + item.error);
      });
    });
    box.hidden = false;
    box.innerHTML =
      '<h4 class="bk-subtitle">' + escapeHtml(t('Xem trước dữ liệu trong file', 'Backup preview')) + '</h4>' +
      '<div class="bk-summary">' +
        '<div class="bk-chip"><b>' + plan.totals.incoming + '</b><span>' + escapeHtml(t('bản ghi trong file', 'records in file')) + '</span></div>' +
        '<div class="bk-chip"><b>' + plan.totals.existing + '</b><span>' + escapeHtml(t('bản ghi hiện có', 'existing records')) + '</span></div>' +
        '<div class="bk-chip is-new"><b>' + (state.strategy === STRATEGY.REPLACE ? plan.totals.incoming : plan.totals.create + plan.totals.update) + '</b><span>' + escapeHtml(t('sẽ được ghi', 'will be written')) + '</span></div>' +
        '<div class="bk-chip is-dup"><b>' + plan.totals.identical + '</b><span>' + escapeHtml(t('bản ghi trùng khớp', 'exact duplicates')) + '</span></div>' +
        '<div class="bk-chip is-warn"><b>' + plan.totals.duplicate + '</b><span>' + escapeHtml(t('xung đột / ghi đè', 'conflicts / overwritten')) + '</span></div>' +
        '<div class="bk-chip is-muted"><b>' + (plan.totals.skip + plan.totals.keep) + '</b><span>' + escapeHtml(t('sẽ bỏ qua', 'will be skipped')) + '</span></div>' +
      '</div>' +
      '<div class="bk-table-wrap"><table class="bk-table bk-table-preview"><thead><tr>' +
        '<th>' + escapeHtml(t('Dữ liệu', 'Dataset')) + '</th>' +
        '<th>' + escapeHtml(t('Trong file', 'In file')) + '</th>' +
        '<th>' + escapeHtml(t('Hiện có', 'Existing')) + '</th>' +
        '<th>' + escapeHtml(t('Ghi mới', 'New')) + '</th>' +
        '<th>' + escapeHtml(t('Trùng', 'Duplicate')) + '</th>' +
        '<th>' + escapeHtml(t('Ghi đè', 'Overwrite')) + '</th>' +
        '<th>' + escapeHtml(t('Bỏ qua', 'Skip')) + '</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (plan.totals.invalid ? '<p class="bk-warn-line">⚠ ' + escapeHtml(t(plan.totals.invalid + ' bản ghi không hợp lệ sẽ bị bỏ qua khi khôi phục.', plan.totals.invalid + ' invalid record(s) will be skipped.')) + '</p>' : '') +
      (invalidItems.length ? '<ul class="bk-warn-list">' + invalidItems.map(x => '<li>' + escapeHtml(x) + '</li>').join('') + '</ul>' : '') +
      (state.strategy === STRATEGY.REPLACE
        ? '<p class="bk-warn-line is-danger">⚠ ' + escapeHtml(t('Chế độ Thay thế sẽ xóa dữ liệu hiện tại của các mục đã chọn. Một bản chụp an toàn sẽ được tạo tự động trước khi ghi.', 'Replace mode deletes the current data in the selected datasets. A safety snapshot is created automatically first.')) + '</p>'
        : '');
    el('bkOptions').hidden = false;
    el('bkResult').hidden = true;
    syncStrategyUi();
  }
  function resetPending() {
    state.pending = null;
    state.plan = null;
    const status = el('bkFileStatus');
    status.hidden = true;
    status.innerHTML = '';
    el('bkPreview').hidden = true;
    el('bkPreview').innerHTML = '';
    el('bkOptions').hidden = true;
    el('bkResult').hidden = true;
    syncRestoreButton();
  }
  function handleFile(file) {
    resetPending();
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      renderFileError(t('File quá lớn (giới hạn 25 MB).', 'File too large (25 MB limit).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = function () {
      renderFileError(t('Không đọc được file từ thiết bị.', 'Could not read the file from this device.'));
    };
    reader.onload = function () {
      let raw;
      try {
        raw = JSON.parse(String(reader.result || ''));
      } catch (error) {
        renderFileError(t('File không phải JSON hợp lệ.', 'The file is not valid JSON.'), (error && error.message) || '');
        return;
      }
      const validation = validateBundle(raw);
      if (!validation.ok) {
        renderFileError(validation.error);
        return;
      }
      state.pending = {
        validation: validation,
        fileName: file.name || 'backup.json',
        size: file.size || byteSize(String(reader.result || ''))
      };
      renderFileStatus(validation, state.pending.fileName, state.pending.size);
      renderPreview();
      el('bkPreview').scrollIntoView({ block: 'nearest' });
    };
    reader.readAsText(file);
  }
  function runRestore() {
    if (!state.pending || state.busy) return;
    const validation = state.pending.validation;
    if (!state.selected.length) {
      toast(t('Hãy chọn ít nhất một mục dữ liệu để khôi phục.', 'Select at least one dataset to restore.'), 'error');
      return;
    }
    if (state.strategy === STRATEGY.REPLACE && !el('bkReplaceConfirm').checked) {
      toast(t('Bạn cần xác nhận trước khi thay thế dữ liệu.', 'You must confirm before replacing data.'), 'error');
      return;
    }
    if (state.strategy === STRATEGY.REPLACE) {
      const message = t('THAY THẾ dữ liệu của ' + state.selected.length + ' mục bằng nội dung trong file? Dữ liệu hiện tại sẽ bị xóa (vẫn có thể quay lại nhờ bản chụp an toàn).',
        'REPLACE data for ' + state.selected.length + ' dataset(s) with the file contents? Current data will be deleted (a safety snapshot lets you roll back).');
      if (!tConfirm(message)) return;
    }
    state.busy = true;
    syncRestoreButton();
    const btn = el('bkRestoreBtn');
    const originalLabel = btn.textContent;
    btn.textContent = t('Đang khôi phục…', 'Restoring…');
    // Cho trình duyệt vẽ lại trạng thái "đang xử lý" trước khi ghi dữ liệu
    setTimeout(function () {
      let result;
      try {
        result = applyRestore(validation, {
          strategy: state.strategy,
          conflict: state.conflict,
          collections: state.selected,
          restoreSettings: state.restoreSettings
        });
      } catch (error) {
        result = { ok: false, error: (error && error.message) || String(error), rolledBack: false };
      }
      state.busy = false;
      btn.textContent = originalLabel;
      syncRestoreButton();
      renderResult(result);
    }, 60);
  }
  function renderResult(result) {
    const box = el('bkResult');
    box.hidden = false;
    if (!result.ok) {
      box.className = 'bk-result is-error';
      box.innerHTML = '<strong>' + escapeHtml(t('Khôi phục thất bại', 'Restore failed')) + '</strong>' +
        '<p>' + escapeHtml(result.error || '') + '</p>' +
        '<p class="text-faint">' + escapeHtml(result.rolledBack
          ? t('Dữ liệu đã được tự động khôi phục về trạng thái trước đó.', 'Your data was automatically rolled back to its previous state.')
          : t('Không thể tự động rollback. Hãy dùng tab "Bản chụp an toàn" để quay lại.', 'Automatic rollback was not possible. Use the "Safety snapshots" tab to roll back.')) + '</p>';
      toast(t('Khôi phục thất bại. Dữ liệu cũ được giữ nguyên.', 'Restore failed. Your previous data was preserved.'), 'error');
      return;
    }
    const s = result.summary;
    box.className = 'bk-result is-ok';
    box.innerHTML = '<strong>' + escapeHtml(t('Khôi phục hoàn tất', 'Restore complete')) + '</strong>' +
      '<p>' + escapeHtml(t(
        'Đã thêm ' + s.created + ', cập nhật ' + s.updated + ', bỏ qua ' + (s.skipped + s.kept) + ' bản ghi.' + (s.replaced ? ' Đã thay thế ' + s.replaced + ' bản ghi.' : ''),
        'Added ' + s.created + ', updated ' + s.updated + ', skipped ' + (s.skipped + s.kept) + ' record(s).' + (s.replaced ? ' Replaced ' + s.replaced + ' record(s).' : '')
      )) + '</p>' +
      (s.settingsRestored.length
        ? '<p class="text-faint">' + escapeHtml(t('Cài đặt đã khôi phục: ' + s.settingsRestored.join(', '), 'Settings restored: ' + s.settingsRestored.join(', '))) + '</p>'
        : '') +
      '<p class="text-faint">' + escapeHtml(t('Bản chụp an toàn đã tạo trước khi khôi phục — xem ở tab "Bản chụp an toàn".', 'A safety snapshot was created before restoring — see the "Safety snapshots" tab.')) + '</p>';
    toast(t('Đã khôi phục dữ liệu thành công!', 'Data restored successfully!'));
    renderStats();
    renderSnapshots();
    syncRestoreButton();
  }
  function open(tab) {
    buildModal();
    switchTab(tab === 'restore' || tab === 'safety' ? tab : 'backup');
    renderStats();
    renderHistory();
    showModal('backupModal');
    const menu = document.getElementById('avatarMenu');
    if (menu) menu.classList.remove('open');
  }
  function close() {
    hideModal('backupModal');
  }
  /* ---------- 10. KHỞI TẠO ---------- */
  // Đổi ngôn ngữ khi modal đang mở: dựng lại phần nội dung động theo ngôn ngữ mới
  document.addEventListener('unispace:languagechange', function () {
    if (!el('backupModal')) return;
    renderStats();
    renderHistory();
    renderSnapshots();
    if (state.pending) {
      renderFileStatus(state.pending.validation, state.pending.fileName, state.pending.size);
      renderPreview();
    }
  });
  document.addEventListener('click', function (event) {
    const opener = event.target.closest('[data-open-backup]');
    if (opener) {
      event.preventDefault();
      open(opener.dataset.openBackup || 'backup');
      return;
    }
    const restoreBtn = event.target.closest('[data-bk-restore-snapshot]');
    if (restoreBtn) {
      const id = restoreBtn.dataset.bkRestoreSnapshot;
      if (!tConfirm(t('Quay lại bản chụp này? Dữ liệu hiện tại sẽ được thay bằng nội dung bản chụp.', 'Restore this snapshot? Current data will be replaced by the snapshot contents.'))) return;
      const result = restoreSnapshot(id);
      if (result.ok) toast(t('Đã quay lại bản chụp an toàn.', 'Snapshot restored.'));
      else toast(t('Không thể quay lại bản chụp: ', 'Could not restore the snapshot: ') + (result.error || ''), 'error');
      renderSnapshots();
      renderStats();
      return;
    }
    const deleteBtn = event.target.closest('[data-bk-delete-snapshot]');
    if (deleteBtn) {
      deleteSnapshot(deleteBtn.dataset.bkDeleteSnapshot);
      renderSnapshots();
    }
  });
  return {
    APP_ID: APP_ID,
    APP_NAME: APP_NAME,
    BACKUP_VERSION: BACKUP_VERSION,
    SCHEMA_VERSION: SCHEMA_VERSION,
    STRATEGY: STRATEGY,
    CONFLICT: CONFLICT,
    COLLECTIONS: COLLECTIONS,
    createBundle: createBundle,
    buildBackupJson: buildBackupJson,
    downloadBackup: downloadBackup,
    validateBundle: validateBundle,
    buildRestorePlan: buildRestorePlan,
    applyRestore: applyRestore,
    summarizeCurrentData: summarizeCurrentData,
    listHistory: readHistory,
    listSnapshots: readSnapshots,
    createSafetySnapshot: createSafetySnapshot,
    restoreSnapshot: restoreSnapshot,
    deleteSnapshot: deleteSnapshot,
    open: open,
    close: close,
    refresh: function () { renderStats(); renderHistory(); renderSnapshots(); }
  };
})();
