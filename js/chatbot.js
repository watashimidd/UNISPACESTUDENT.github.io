'use strict';
const UniBot = (function () {
  const HISTORY_KEY = 'unispace_chat_history_v1';
  const MAX_HISTORY = 30;
  let panel = null, messagesBox = null, inputEl = null, slashMenu = null;
  let slashMatches = [];
  let slashActiveIdx = -1;
  function isEnLang() {
    return (window.UniI18n && window.UniI18n.getLanguage() === 'en') || document.documentElement.lang === 'en';
  }
  function tBot(vi, en) { return isEnLang() ? en : vi; }
  function tData(str) { return (isEnLang() && window.UniI18n) ? window.UniI18n.t(str) : str; }
  function stripDiacritics(str) {
    return String(str || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function hasWholePhrase(text, phrase) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp('(?:^|[^\\p{L}\\p{N}])' + escaped + '(?=$|[^\\p{L}\\p{N}])', 'iu').test(text);
  }
  /* ---------- 1. DANH SÁCH LỆNH & GỢI Ý SLASH ---------- */
  const SLASH_COMMANDS = [
    { cmd: '/balance',   vi: 'Số dư & thu/chi tháng này',       en: 'Balance & monthly income/expense' },
    { cmd: '/budget',    vi: 'Tiến độ & cảnh báo ngân sách',    en: 'Budget progress & overspend alerts' },
    { cmd: '/stats',     vi: 'Top 3 danh mục chi nhiều nhất',   en: 'Top 3 spending categories this month' },
    { cmd: '/today',     vi: 'Lịch trình hôm nay',              en: "Today's schedule" },
    { cmd: '/upcoming',  vi: '5 sự kiện sắp tới',               en: 'Next 5 upcoming events' },
    { cmd: '/tasks',     vi: 'Công việc chưa hoàn thành',       en: 'Pending tasks & deadlines' },
    { cmd: '/groups',    vi: 'Tổng hợp công nợ chia tiền nhóm', en: 'Group split balances & settlements' },
    { cmd: '/recurring', vi: 'Xem / dừng giao dịch lặp định kỳ',en: 'View / stop recurring transactions' },
    { cmd: '/expense',   vi: 'Điền mẫu ghi thu / chi',          en: 'Fill transaction syntax template' },
    { cmd: '/schedule',  vi: 'Điền mẫu tạo lịch trình',         en: 'Fill schedule syntax template' },
    { cmd: '/task',      vi: 'Tạo công việc (Task: ...)',       en: 'Create a task (Task: ...)' },
    { cmd: '/note',      vi: 'Tạo ghi chú nhanh (Note: ...)',   en: 'Create a quick note (Note: ...)' },
    { cmd: '/clear',     vi: 'Xóa lịch sử đoạn chat',           en: 'Clear chat history' },
    { cmd: '/help',      vi: 'Hướng dẫn cú pháp đầy đủ',        en: 'Full syntax guide' }
  ];
  /* ---------- 2. LỊCH SỬ CHAT (sessionStorage) ---------- */
  function loadHistory() {
    try {
      const raw = sessionStorage.getItem(HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY) : [];
    } catch (e) { return []; }
  }
  function saveHistoryItem(role, text, meta) {
    try {
      const list = loadHistory();
      list.push(Object.assign({ role: role, text: text }, meta || {}));
      sessionStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(-MAX_HISTORY)));
    } catch (e) {}
  }
  function clearHistoryStorage() {
    try { sessionStorage.removeItem(HISTORY_KEY); } catch (e) {}
  }
  /* ---------- 3. XÂY DỰNG GIAO DIỆN CHATBOX ---------- */
  function autoResizeInput() {
    if (!inputEl) return;
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(112, Math.max(42, inputEl.scrollHeight)) + 'px';
  }
  function setInputValue(val, selectAll) {
    if (!inputEl) return;
    inputEl.value = val;
    autoResizeInput();
    inputEl.focus();
    if (selectAll) inputEl.select();
    hideSlashMenu();
  }
  function syncChromeLabels() {
    if (!panel) return;
    const fab = document.getElementById('chatFab');
    if (fab) {
      const lbl = tBot('Mở UniBot', 'Open UniBot');
      fab.title = lbl;
      fab.setAttribute('aria-label', lbl);
    }
    const sub = panel.querySelector('#chatSubtitle');
    if (sub) sub.textContent = tBot('Trợ lý nhập liệu & tra cứu nhanh', 'Quick entry & smart assistant');
    const clearBtn = panel.querySelector('#chatClear');
    if (clearBtn) {
      const cLbl = tBot('Xóa lịch sử chat', 'Clear chat history');
      clearBtn.title = cLbl;
      clearBtn.setAttribute('aria-label', cLbl);
    }
    const closeBtn = panel.querySelector('#chatClose');
    if (closeBtn) closeBtn.setAttribute('aria-label', tBot('Đóng', 'Close'));
    if (inputEl) {
      inputEl.setAttribute('aria-label', tBot('Nhập tin nhắn cho UniBot', 'Type a message for UniBot'));
      inputEl.placeholder = tBot(
        'Nhập nhanh hoặc gõ / để xem lệnh... (Shift+Enter xuống dòng)',
        'Type naturally or / for commands... (Shift+Enter for new line)'
      );
    }
    const sendBtn = panel.querySelector('#chatSendBtn');
    if (sendBtn) sendBtn.textContent = tBot('Gửi', 'Send');
    // Refresh quick bar buttons
    const qLabels = [
      { sel: '[data-q="tx"]',     vi: 'Mẫu thu/chi',  en: 'Expense sample' },
      { sel: '[data-q="sched"]',  vi: 'Mẫu tạo lịch', en: 'Schedule sample' },
      { sel: '[data-q="task"]',   vi: 'Mẫu Task',     en: 'Task sample' },
      { sel: '[data-q="bal"]',    vi: 'Số dư',        en: 'Balance' },
      { sel: '[data-q="budget"]', vi: 'Ngân sách',    en: 'Budgets' },
      { sel: '[data-q="help"]',   vi: 'Hướng dẫn',    en: 'Guide' }
    ];
    qLabels.forEach(item => {
      const b = panel.querySelector(item.sel);
      if (b) b.textContent = tBot(item.vi, item.en);
    });
    // Re-render welcome message if it is the only message
    const welcomeEl = messagesBox && messagesBox.querySelector('.chat-msg[data-welcome="1"]');
    if (welcomeEl) renderWelcomeInto(welcomeEl);
  }
  function buildChatUI() {
    if (document.querySelector('.chat-panel')) return;
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'chat-fab';
    fab.id = 'chatFab';
    fab.title = 'Mở UniBot';
    fab.setAttribute('aria-label', 'Mở UniBot');
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span class="fab-dot"></span>';
    document.body.appendChild(fab);
    panel = document.createElement('div');
    panel.className = 'chat-panel';
    panel.id = 'chatPanel';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'UniBot');
    panel.innerHTML =
      '<div class="chat-header">' +
        '<span class="chat-bot-avatar" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="12" rx="3"/><line x1="12" y1="2" x2="12" y2="8"/><circle cx="9" cy="14" r="1.5" fill="currentColor"/><circle cx="15" cy="14" r="1.5" fill="currentColor"/></svg></span>' +
        '<div><h2>UniBot</h2><p id="chatSubtitle">Trợ lý nhập liệu &amp; tra cứu nhanh</p></div>' +
        '<div class="chat-header-actions">' +
          '<button type="button" class="chat-clear" id="chatClear" title="Xóa lịch sử chat" aria-label="Xóa lịch sử chat"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>' +
          '<button type="button" class="chat-close" id="chatClose" aria-label="Đóng"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>' +
        '</div>' +
      '</div>' +
      '<div class="chat-messages" id="chatMessages"></div>' +
      '<div class="chat-quick" id="chatQuick">' +
        '<button type="button" data-q="tx" data-template="Cà phê, 29k, #ăn uống, @MoMo, hôm nay" data-template-en="Coffee, 29k, #food, @MoMo, today">Mẫu thu/chi</button>' +
        '<button type="button" data-q="sched" data-template="Họp nhóm, ngày mai, 9:00-10:00 @P302" data-template-en="Team sync, tomorrow, 9:00-10:00 @Room 302">Mẫu tạo lịch</button>' +
        '<button type="button" data-q="task" data-template="Task: Nộp báo cáo Web, hạn ngày mai, ưu tiên cao" data-template-en="Task: Submit Web Report, due tomorrow, priority high">Mẫu Task</button>' +
        '<button type="button" data-q="bal" data-cmd="/balance">Số dư</button>' +
        '<button type="button" data-q="budget" data-cmd="/budget">Ngân sách</button>' +
        '<button type="button" data-q="help" data-cmd="/help">Hướng dẫn</button>' +
      '</div>' +
      '<div class="chat-input-wrap">' +
        '<div class="chat-slash-menu" id="chatSlashMenu" role="listbox" aria-label="Gợi ý lệnh"></div>' +
        '<form class="chat-input-bar" id="chatForm">' +
          '<textarea class="input" id="chatInput" rows="1" aria-label="Nhập tin nhắn cho UniBot" placeholder="Nhập nhanh hoặc gõ / để xem lệnh... (Shift+Enter xuống dòng)" autocomplete="off"></textarea>' +
          '<button class="btn btn-primary" id="chatSendBtn" type="submit" style="padding:10px 15px">Gửi</button>' +
        '</form>' +
      '</div>';
    document.body.appendChild(panel);
    messagesBox = panel.querySelector('#chatMessages');
    inputEl = panel.querySelector('#chatInput');
    slashMenu = panel.querySelector('#chatSlashMenu');
    fab.addEventListener('click', toggle);
    panel.querySelector('#chatClose').addEventListener('click', toggle);
    panel.querySelector('#chatClear').addEventListener('click', () => clearChat());
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panel.classList.contains('open')) {
        if (slashMenu.classList.contains('open')) { hideSlashMenu(); return; }
        panel.classList.remove('open');
      }
    });
    inputEl.addEventListener('input', () => {
      autoResizeInput();
      updateSlashMenu();
    });
    inputEl.addEventListener('keydown', e => {
      if (slashMenu.classList.contains('open') && slashMatches.length) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          slashActiveIdx = (slashActiveIdx + 1) % slashMatches.length;
          highlightSlashItem();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          slashActiveIdx = (slashActiveIdx - 1 + slashMatches.length) % slashMatches.length;
          highlightSlashItem();
          return;
        }
        if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
          e.preventDefault();
          const picked = slashMatches[Math.max(0, slashActiveIdx)];
          if (picked) applySlashPick(picked.cmd);
          return;
        }
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        panel.querySelector('#chatForm').requestSubmit();
      }
    });
    panel.querySelector('#chatForm').addEventListener('submit', e => {
      e.preventDefault();
      hideSlashMenu();
      const text = inputEl.value.trim();
      if (!text) return;
      inputEl.value = '';
      autoResizeInput();
      handleUserMessage(text);
    });
    panel.querySelectorAll('#chatQuick button').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.template) {
        setInputValue(isEnLang() && b.dataset.templateEn ? b.dataset.templateEn : b.dataset.template, true);
        return;
      }
      if (b.dataset.cmd) handleUserMessage(b.dataset.cmd);
    }));
    document.addEventListener('unispace:languagechange', syncChromeLabels);
    syncChromeLabels();
    // Khôi phục lịch sử hội thoại trong phiên; chỉ gửi HDSD chào lần đầu nếu chat trống
    const saved = loadHistory();
    if (saved.length) {
      saved.forEach(item => {
        if (item.role === 'user') userSay(item.text, { skipSave: true });
        else botSay(item.text, { skipSave: true });
      });
    } else {
      showWelcomeMessage();
    }
  }
  function toggle() {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) {
      inputEl.focus();
      scrollChat();
    } else {
      hideSlashMenu();
    }
  }
  function clearChat() {
    clearHistoryStorage();
    messagesBox.textContent = '';
    showWelcomeMessage();
  }
  /* ---------- 4. SLASH AUTOCOMPLETE ---------- */
  function updateSlashMenu() {
    const val = inputEl.value;
    if (!val.startsWith('/') || val.includes('\n') || val.includes(' ')) {
      hideSlashMenu();
      return;
    }
    const q = val.toLowerCase();
    slashMatches = SLASH_COMMANDS.filter(c => c.cmd.startsWith(q));
    if (!slashMatches.length) { hideSlashMenu(); return; }
    slashActiveIdx = 0;
    slashMenu.innerHTML = slashMatches.map((item, idx) =>
      '<button type="button" class="chat-slash-item' + (idx === 0 ? ' active' : '') + '" role="option" aria-selected="' + (idx === 0 ? 'true' : 'false') + '" data-slash-idx="' + idx + '">' +
        '<span class="chat-slash-cmd">' + escapeHtml(item.cmd) + '</span>' +
        '<span class="chat-slash-desc">' + escapeHtml(tBot(item.vi, item.en)) + '</span>' +
      '</button>'
    ).join('');
    slashMenu.querySelectorAll('.chat-slash-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slashIdx);
        if (slashMatches[idx]) applySlashPick(slashMatches[idx].cmd);
      });
    });
    slashMenu.classList.add('open');
  }
  function highlightSlashItem() {
    slashMenu.querySelectorAll('.chat-slash-item').forEach((btn, idx) => {
      const isAct = idx === slashActiveIdx;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      if (isAct) btn.scrollIntoView({ block: 'nearest' });
    });
  }
  function applySlashPick(cmd) {
    hideSlashMenu();
    if (cmd === '/task') {
      setInputValue(tBot('Task: Nộp báo cáo, hạn ngày mai, ưu tiên cao', 'Task: Submit report, due tomorrow, priority high'), true);
      return;
    }
    if (cmd === '/note') {
      setInputValue(tBot('Note: ', 'Note: '), false);
      return;
    }
    inputEl.value = '';
    autoResizeInput();
    handleUserMessage(cmd);
  }
  function hideSlashMenu() {
    if (!slashMenu) return;
    slashMenu.classList.remove('open');
    slashMenu.textContent = '';
    slashMatches = [];
    slashActiveIdx = -1;
  }
  /* ---------- 5. HIỂN THỊ TIN NHẮN, CHIPS & UNDO ---------- */
  function scrollChat() {
    if (messagesBox) messagesBox.scrollTop = messagesBox.scrollHeight;
  }
  function userSay(text, opts) {
    const div = document.createElement('div');
    div.className = 'chat-msg user';
    div.textContent = text;
    messagesBox.appendChild(div);
    if (!opts || !opts.skipSave) saveHistoryItem('user', text);
    scrollChat();
    return div;
  }
  function botSay(text, opts) {
    const options = opts || {};
    const div = document.createElement('div');
    div.className = 'chat-msg bot';
    const textNode = document.createElement('div');
    textNode.textContent = text;
    div.appendChild(textNode);
    if (options.chips && options.chips.length) {
      const chipWrap = document.createElement('div');
      chipWrap.className = 'chat-inline-chips';
      options.chips.forEach(ch => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chat-inline-chip';
        btn.textContent = ch.label;
        btn.addEventListener('click', () => {
          if (ch.cmd) handleUserMessage(ch.cmd);
          else if (ch.fill) setInputValue(ch.fill, true);
        });
        chipWrap.appendChild(btn);
      });
      div.appendChild(chipWrap);
    }
    if (typeof options.onUndo === 'function') {
      const undoRow = document.createElement('div');
      undoRow.className = 'chat-undo-row';
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'chat-undo-btn';
      undoBtn.textContent = tBot('↩ Hoàn tác', '↩ Undo');
      undoBtn.addEventListener('click', () => {
        if (undoBtn.disabled) return;
        const undoneMsg = options.onUndo();
        undoBtn.disabled = true;
        undoBtn.textContent = tBot('✓ Đã hoàn tác', '✓ Undone');
        if (undoneMsg) botSay(undoneMsg);
      });
      undoRow.appendChild(undoBtn);
      div.appendChild(undoRow);
    }
    messagesBox.appendChild(div);
    if (!options.skipSave) saveHistoryItem('bot', text);
    scrollChat();
    return div;
  }
  function renderWelcomeInto(div) {
    div.textContent = '';
    const body = document.createElement('div');
    body.textContent = tBot(
      'Xin chào! Mình là UniBot — trợ lý nhập liệu & tra cứu nhanh.\n\n' +
      'Cú pháp nhanh (mục trong [...] là tùy chọn):\n' +
      '• Thu / Chi: Tên, Số_tiền, [#Danh_mục], [@Ví], [Ngày / Lặp]\n' +
      '  ↳ VD: Cà phê 29k #ăn uống @MoMo hôm qua\n' +
      '  ↳ VD lặp: Tiền trọ, 3tr, #nhà ở, @MBbank, mỗi tháng x6\n' +
      '• Lịch trình: Tên, Ngày/Thứ, Giờ_bắt_đầu-Giờ_kết_thúc [@Địa_điểm]\n' +
      '  ↳ VD: Họp nhóm ngày mai 9h-10h @P302\n' +
      '• Công việc: Task: Tên_việc [, hạn Ngày] [, ưu tiên cao/tb/thấp]\n' +
      '• Ghi chú: Note: Nội_dung_ghi_chú\n\n' +
      'Gõ / để chọn lệnh tra cứu, hoặc /help để xem hướng dẫn chi tiết!',
      'Hi! I am UniBot — your quick entry & smart assistant.\n\n' +
      'Quick syntax ([...] items are optional):\n' +
      '• Transaction: Name, Amount, [#Category], [@Wallet], [Date / Repeat]\n' +
      '  ↳ e.g. Coffee 29k #food @MoMo yesterday\n' +
      '  ↳ Recurring: Rent, 3tr, #housing, @MBbank, monthly x6\n' +
      '• Schedule: Title, Date/Weekday, Start-End [@Location]\n' +
      '  ↳ e.g. Team sync tomorrow 9:00-10:00 @Room 302\n' +
      '• Task: Task: Title [, due Date] [, priority high/medium/low]\n' +
      '• Note: Note: Your note text\n\n' +
      'Type / for quick commands, or /help for the full syntax guide!'
    );
    div.appendChild(body);
    const chips = [
      { label: tBot('Cà phê 29k', 'Coffee 29k'), fill: tBot('Cà phê 29k #ăn uống @MoMo', 'Coffee 29k #food @MoMo') },
      { label: tBot('Tiền trọ lặp tháng', 'Monthly rent'), fill: tBot('Tiền trọ, 3tr, #nhà ở, @MBbank, mỗi tháng x6', 'Rent, 3tr, #housing, @MBbank, monthly x6') },
      { label: tBot('Họp ngày mai', 'Meeting tomorrow'), fill: tBot('Họp nhóm ngày mai 9h-10h @P302', 'Team sync tomorrow 9:00-10:00 @Room 302') },
      { label: tBot('Tạo Task', 'Add Task'), fill: tBot('Task: Nộp báo cáo Web, hạn ngày mai, ưu tiên cao', 'Task: Submit Web Report, due tomorrow, priority high') },
      { label: '/help', cmd: '/help' }
    ];
    const chipWrap = document.createElement('div');
    chipWrap.className = 'chat-inline-chips';
    chips.forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chat-inline-chip';
      btn.textContent = ch.label;
      btn.addEventListener('click', () => {
        if (ch.cmd) handleUserMessage(ch.cmd);
        else setInputValue(ch.fill, true);
      });
      chipWrap.appendChild(btn);
    });
    div.appendChild(chipWrap);
  }
  function showWelcomeMessage() {
    const div = document.createElement('div');
    div.className = 'chat-msg bot';
    div.setAttribute('data-welcome', '1');
    renderWelcomeInto(div);
    messagesBox.appendChild(div);
    scrollChat();
  }
  function botPreview(html, onConfirm, afterMount) {
    const div = document.createElement('div');
    div.className = 'chat-msg bot';
    div.innerHTML = html;
    messagesBox.appendChild(div);
    scrollChat();
    const typeSel = div.querySelector('[data-field="type"]');
    const catSel = div.querySelector('[data-field="category"]');
    if (typeSel && catSel) {
      typeSel.addEventListener('change', () => {
        const fallbackCat = UniDB.getCategories().find(c => c.name === 'Khác' && c.type === typeSel.value);
        catSel.innerHTML = buildCatOptions(typeSel.value, fallbackCat ? fallbackCat.id : '');
      });
    }
    if (typeof afterMount === 'function') afterMount(div);
    const confirmBtn = div.querySelector('[data-confirm]');
    const cancelBtn = div.querySelector('[data-cancel]');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        if (onConfirm(div) === true) {
          confirmBtn.disabled = true;
          if (cancelBtn) cancelBtn.disabled = true;
          confirmBtn.textContent = tBot('✓ Đã lưu', '✓ Saved');
        }
      });
    }
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        div.remove();
        botSay(tBot('Đã hủy. Bạn có thể nhập lại khi khác nhé!', 'Cancelled. Feel free to enter again anytime!'));
      });
    }
    return div;
  }
  /* ---------- 6. PHÂN TÍCH SỐ TIỀN, DANH MỤC, VÍ, NGÀY & LẶP ---------- */
  function parseAmount(str) {
    if (!str) return null;
    const cleaned = String(str).trim().toLowerCase().replace(/\s+/g, '')
      .replace(/(?:đ|vnd)$/i, '')
      .replace(/^(\d{1,3}(?:[.,]\d{3})+)$/, x => x.replace(/[.,]/g, ''));
    const m = cleaned.match(/^(\d+(?:[.,]\d+)?)(k|nghìn|nghin|tr|triệu|trieu|m)?$/);
    if (!m) return null;
    let value = parseFloat(m[1].replace(',', '.'));
    if (!isFinite(value)) return null;
    const unit = m[2] || '';
    if (unit === 'k' || unit === 'nghìn' || unit === 'nghin') value *= 1000;
    else if (unit === 'tr' || unit === 'triệu' || unit === 'trieu' || unit === 'm') value *= 1000000;
    return Math.round(value);
  }
  const INCOME_EXACT_WORDS = ['lương', 'học bổng', 'tiền gia đình', 'làm thêm', 'thưởng', 'thu nhập', 'nhận', 'bán', 'hoàn tiền', 'trợ cấp', 'phụ cấp'];
  const INCOME_ASCII_WORDS = ['luong', 'hoc bong', 'tien gia dinh', 'lam them', 'thu nhap', 'hoan tien', 'tro cap', 'phu cap', 'salary', 'bonus', 'scholarship', 'allowance', 'refund', 'income', 'freelance', 'sold'];
  // Từ điển đồng nghĩa danh mục (VI + EN) -> tên danh mục chuẩn trong UniDB
  const CATEGORY_SYNONYMS = [
    { canonical: ['Ăn uống'], type: 'expense', keys: ['food', 'dining', 'food & dining', 'an uong', 'an', 'do an', 'com', 'pho', 'bun', 'banh mi', 'ca phe', 'cafe', 'coffee', 'tra sua', 'milk tea', 'lunch', 'dinner', 'breakfast', 'snack', 'pizza', 'an trua', 'an sang', 'an toi', 'nhau', 'uong'] },
    { canonical: ['Di chuyển'], type: 'expense', keys: ['transport', 'transportation', 'di chuyen', 'grab', 'be', 'gojek', 'taxi', 'xang', 'do xang', 'fuel', 'bus', 'xe buyt', 'gui xe', 'parking', 've xe', 've may bay'] },
    { canonical: ['Học tập'], type: 'expense', keys: ['study', 'education', 'hoc tap', 'sach', 'giao trinh', 'hoc phi', 'tuition', 'book', 'books', 'course', 'khoa hoc', 'photo', 'in an', 'but', 'vo', 'tai lieu'] },
    { canonical: ['Nhà ở', 'Sinh hoạt phí'], type: 'expense', keys: ['housing', 'rent', 'utilities', 'living', 'sinh hoat', 'sinh hoat phi', 'nha o', 'tien tro', 'tien phong', 'tien nha', 'dien', 'nuoc', 'wifi', 'internet', 'cuoc dien thoai', 'bill'] },
    { canonical: ['Giải trí'], type: 'expense', keys: ['entertainment', 'giai tri', 'phim', 'movie', 'cinema', 'game', 'netflix', 'spotify', 'di choi', 'du lich', 'karaoke', 'concert'] },
    { canonical: ['Mua sắm'], type: 'expense', keys: ['shopping', 'mua sam', 'shopee', 'lazada', 'tiki', 'quan ao', 'giay', 'clothes', 'my pham', 'do dung'] },
    { canonical: ['Sức khỏe'], type: 'expense', keys: ['health', 'healthcare', 'suc khoe', 'thuoc', 'kham', 'benh vien', 'gym', 'medicine', 'doctor', 'pharmacy'] },
    { canonical: ['Lương', 'Thu nhập', 'Làm thêm'], type: 'income', keys: ['salary', 'luong', 'part-time', 'part time', 'lam them', 'freelance', 'thu nhap', 'income'] },
    { canonical: ['Học bổng'], type: 'income', keys: ['scholarship', 'hoc bong'] },
    { canonical: ['Thưởng'], type: 'income', keys: ['bonus', 'thuong', 'hoa hong'] },
    { canonical: ['Tiền gia đình'], type: 'income', keys: ['allowance', 'family', 'gia dinh', 'bo me', 'tro cap'] }
  ];
  function findCategoryByName(name, preferredType) {
    const target = stripDiacritics(name).trim();
    if (!target) return null;
    const cats = UniDB.getCategories();
    // 1. So khớp chính xác tên danh mục
    const exactMatches = cats.filter(c => stripDiacritics(c.name) === target);
    if (exactMatches.length) {
      return (preferredType && exactMatches.find(c => c.type === preferredType)) || exactMatches[0];
    }
    // 2. So khớp qua từ điển đồng nghĩa VI/EN
    for (let i = 0; i < CATEGORY_SYNONYMS.length; i++) {
      const group = CATEGORY_SYNONYMS[i];
      if (preferredType && group.type !== preferredType) continue;
      if (group.keys.includes(target)) {
        for (let j = 0; j < group.canonical.length; j++) {
          const canonTarget = stripDiacritics(group.canonical[j]);
          const hit = cats.find(c => stripDiacritics(c.name) === canonTarget && c.type === group.type);
          if (hit) return hit;
        }
      }
    }
    // 3. So khớp chứa chuỗi (ví dụ #sinh hoat -> Sinh hoạt phí)
    const partial = cats.filter(c => (!preferredType || c.type === preferredType) && stripDiacritics(c.name).includes(target));
    if (partial.length) return partial[0];
    return null;
  }
  function guessCategoryFromName(txName, type) {
    const stripped = stripDiacritics(txName);
    const cats = UniDB.getCategories();
    for (let i = 0; i < CATEGORY_SYNONYMS.length; i++) {
      const group = CATEGORY_SYNONYMS[i];
      if (group.type !== type) continue;
      if (group.keys.some(k => hasWholePhrase(stripped, k))) {
        for (let j = 0; j < group.canonical.length; j++) {
          const canonTarget = stripDiacritics(group.canonical[j]);
          const hit = cats.find(c => stripDiacritics(c.name) === canonTarget && c.type === type);
          if (hit) return hit;
        }
      }
    }
    return null;
  }
  function findWalletByHint(hint) {
    if (!hint) return null;
    const target = stripDiacritics(hint).trim();
    if (!target) return null;
    const wallets = UniDB.getWallets();
    if (target === 'cash' || target === 'tien mat') {
      const cashW = wallets.find(w => stripDiacritics(w).includes('tien mat') || stripDiacritics(w).includes('cash'));
      if (cashW) return cashW;
    }
    const exact = wallets.find(w => stripDiacritics(w) === target);
    if (exact) return exact;
    const partial = wallets.find(w => stripDiacritics(w).includes(target) || target.includes(stripDiacritics(w)));
    return partial || null;
  }
  function parseFlexibleDate(str) {
    if (!str) return null;
    const s = stripDiacritics(str).trim();
    if (/\b(hom nay|today)\b/.test(s)) return todayStr();
    if (/\b(hom qua|yesterday)\b/.test(s)) return addDaysStr(todayStr(), -1);
    if (/\b(hom kia)\b/.test(s)) return addDaysStr(todayStr(), -2);
    if (/\b(ngay mai|tomorrow)\b/.test(s)) return addDaysStr(todayStr(), 1);
    const fullM = s.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\b/);
    if (fullM) {
      const d = fullM[3] + '-' + fullM[2].padStart(2, '0') + '-' + fullM[1].padStart(2, '0');
      return isValidDateStr(d) ? d : null;
    }
    const shortM = s.match(/\b(\d{1,2})[\/\-](\d{1,2})\b/);
    if (shortM) {
      const y = new Date().getFullYear();
      const d = y + '-' + shortM[2].padStart(2, '0') + '-' + shortM[1].padStart(2, '0');
      return isValidDateStr(d) ? d : null;
    }
    return null;
  }
  function extractRecurrenceInfo(str) {
    const s = stripDiacritics(str);
    let freq = 'none';
    let count = null;
    let startDateOverride = null;
    const countMatch = s.match(/(?:x\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:lan|ky|thang|tuan|ngay|times?)\b)/i);
    if (countMatch) {
      const rawNum = Number(countMatch[1] || countMatch[2]);
      if (rawNum >= 2 && rawNum <= 24) count = rawNum;
    }
    // "ngày 5 hàng tháng" / "day 5 monthly"
    const domMatch = s.match(/(?:ngay|day)\s+(\d{1,2})\s+(?:hang thang|moi thang|monthly|every month)/);
    if (domMatch) {
      freq = 'monthly';
      const dayNum = Math.max(1, Math.min(31, Number(domMatch[1])));
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth() + 1;
      const maxD = new Date(y, m, 0).getDate();
      let candidate = y + '-' + String(m).padStart(2, '0') + '-' + String(Math.min(dayNum, maxD)).padStart(2, '0');
      if (candidate < todayStr() && window.UniRecurring) {
        candidate = window.UniRecurring.computeRecurringDate(candidate, 'monthly', 1);
      }
      startDateOverride = candidate;
    } else if (/\b(moi thang|hang thang|monthly|every month)\b/.test(s)) {
      freq = 'monthly';
    } else if (/\b(moi tuan|hang tuan|weekly|every week)\b/.test(s) || /\bmoi (?:thu [2-7]|chu nhat|cn)\b/.test(s)) {
      freq = 'weekly';
      const wds = extractWeekdays(s);
      if (wds.length) startDateOverride = nextWeekday(wds[0]);
    } else if (/\b(moi ngay|hang ngay|daily|every day)\b/.test(s)) {
      freq = 'daily';
    }
    if (freq === 'none') return { freq: 'none', count: 1, startDateOverride: null };
    const defaultCount = freq === 'daily' ? 7 : (freq === 'weekly' ? 4 : 6);
    return { freq: freq, count: count || defaultCount, startDateOverride: startDateOverride };
  }
  /* ---------- 7. PHÂN TÍCH GIAO DỊCH (ĐƠN & NHIỀU DÒNG) ---------- */
  function parseTransaction(text) {
    let body = String(text || '').trim();
    if (!body) return null;
    // Trích xuất @Ví
    let walletHint = '';
    const walletMatch = body.match(/@([\p{L}\p{N}_ .-]+?)(?=\s*(?:,|#|\b(?:hom nay|hom qua|hom kia|ngay mai|today|yesterday|tomorrow|moi ngay|hang ngay|moi tuan|hang tuan|moi thang|hang thang|daily|weekly|monthly|ngay \d|day \d)\b|\d{1,2}[\/\-]\d{1,2}|$))/iu);
    if (walletMatch) {
      const candidateW = findWalletByHint(walletMatch[1].trim());
      if (candidateW) {
        walletHint = candidateW;
        body = body.replace(walletMatch[0], ' ').trim();
      }
    }
    // Trích xuất #Danh_mục
    let categoryName = '';
    const tagMatch = body.match(/#([\p{L}\p{N} ]+?)(?=\s+\d+(?:[.,]\d+)*(?:\s*(?:k|nghìn|nghin|tr|triệu|trieu|m))?(?:\s*(?:đ|vnd))?(?:\s|,|$)|\s*,|\s*@|\s*\b(?:hôm|ngày|mỗi|hàng|today|yesterday|daily|weekly|monthly)\b|$)/iu);
    if (tagMatch) {
      categoryName = tagMatch[1].trim();
      body = body.replace(tagMatch[0], ' ').trim();
    }
    // Trích xuất lặp lại & ngày
    const recInfo = extractRecurrenceInfo(body);
    let dateStr = parseFlexibleDate(body);
    // Dọn các cụm từ ngày/lặp khỏi phần chuỗi để tách Tên & Số tiền sạch sẽ
    const stripMetaFromToken = (s) => {
      let cleaned = s;
      cleaned = cleaned.replace(/(?:ngày|ngay|day)\s+\d{1,2}\s+(?:hàng tháng|hang thang|mỗi tháng|moi thang|monthly|every month)/gi, ' ');
      cleaned = cleaned.replace(/\b(?:mỗi|moi|hàng|hang)\s+(?:ngày|ngay|tuần|tuan|tháng|thang|thứ\s*[2-7]|thu\s*[2-7]|chủ nhật|chu nhat|cn)\b/gi, ' ');
      cleaned = cleaned.replace(/\b(?:daily|weekly|monthly|every\s+(?:day|week|month))\b/gi, ' ');
      cleaned = cleaned.replace(/(?:\bx\s*\d{1,2}\b|\b\d{1,2}\s*(?:lần|lan|kỳ|ky|times?)\b)/gi, ' ');
      cleaned = cleaned.replace(/\b(?:hôm nay|hom nay|hôm qua|hom qua|hôm kia|hom kia|ngày mai|ngay mai|today|yesterday|tomorrow)\b/gi, ' ');
      cleaned = cleaned.replace(/\b\d{1,2}[\/\-.]\d{1,2}(?:[\/\-.]\d{4})?\b/g, ' ');
      return cleaned.replace(/\s+/g, ' ').replace(/^,+|,+$/g, '').trim();
    };
    const rawParts = body.split(',').map(s => s.trim()).filter(Boolean);
    let name = '', amount = null;
    if (rawParts.length >= 2) {
      const cleanedParts = rawParts.map(p => {
        if (!walletHint && p.startsWith('@')) {
          const w = findWalletByHint(p.slice(1));
          if (w) { walletHint = w; return ''; }
        }
        if (!categoryName && p.startsWith('#')) {
          categoryName = p.slice(1).trim();
          return '';
        }
        return stripMetaFromToken(p);
      }).filter(Boolean);
      if (cleanedParts.length >= 2) {
        name = cleanedParts[0];
        amount = parseAmount(cleanedParts[1]);
        if (cleanedParts.length >= 3 && !categoryName) {
          const maybeCat = findCategoryByName(cleanedParts[2]);
          if (maybeCat) categoryName = cleanedParts[2];
        }
      } else if (cleanedParts.length === 1) {
        const m = cleanedParts[0].match(/^(.+?)\s+(\d+(?:[.,]\d+)*\s*(?:k|nghìn|nghin|tr|triệu|trieu|m)?\s*(?:đ|vnd)?)$/i);
        if (m) { name = m[1].trim(); amount = parseAmount(m[2]); }
      }
    } else {
      const core = stripMetaFromToken(body);
      const m = core.match(/^(.+?)\s+(\d+(?:[.,]\d+)*\s*(?:k|nghìn|nghin|tr|triệu|trieu|m)?\s*(?:đ|vnd)?)$/i);
      if (m) { name = m[1].trim(); amount = parseAmount(m[2]); }
      else { name = core; }
    }
    if (!name || amount === null || amount <= 0) return null;
    const catStripped = stripDiacritics(categoryName).trim();
    const nameLower = name.toLowerCase();
    const nameStripped = stripDiacritics(name);
    const isIncomeByName = INCOME_EXACT_WORDS.some(k => hasWholePhrase(nameLower, k)) ||
      INCOME_ASCII_WORDS.some(k => hasWholePhrase(nameStripped, k));
    let inferredType = 'expense';
    if (catStripped === 'thu nhap' || catStripped === 'income' || isIncomeByName) {
      inferredType = 'income';
    }
    let category = categoryName ? findCategoryByName(categoryName, inferredType) : null;
    if (!category && categoryName) category = findCategoryByName(categoryName);
    const type = category ? category.type : inferredType;
    if (!category) category = guessCategoryFromName(name, type);
    if (!category) {
      category = UniDB.getCategories().find(c => c.name === 'Khác' && c.type === type) ||
        UniDB.getCategories().find(c => c.type === type) || null;
    }
    return {
      name: name,
      amount: amount,
      type: type,
      category: category,
      categoryName: categoryName,
      wallet: walletHint || UniDB.getDefaultWallet(),
      date: dateStr || recInfo.startDateOverride || todayStr(),
      repeatFreq: recInfo.freq,
      repeatCount: recInfo.count
    };
  }
  function parseBatchTransactions(text) {
    const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return null;
    const parsed = lines.map(l => parseTransaction(l)).filter(Boolean);
    return parsed.length >= 2 ? parsed : null;
  }
  /* ---------- 8. PHÂN TÍCH LỊCH TRÌNH (LINH HOẠT + KHÔNG ÉP LẶP) ---------- */
  const WEEKDAY_MAP = {
    'thứ 2': 1, 'thu 2': 1, 'thứ 3': 2, 'thu 3': 2, 'thứ 4': 3, 'thu 4': 3,
    'thứ 5': 4, 'thu 5': 4, 'thứ 6': 5, 'thu 6': 5, 'thứ 7': 6, 'thu 7': 6,
    'chủ nhật': 0, 'chu nhat': 0, 'cn': 0,
    'monday': 1, 'mon': 1, 'tuesday': 2, 'tue': 2, 'wednesday': 3, 'wed': 3,
    'thursday': 4, 'thu': 4, 'friday': 5, 'fri': 5, 'saturday': 6, 'sat': 6,
    'sunday': 0, 'sun': 0
  };
  function extractWeekdays(text) {
    const lower = stripDiacritics(text);
    const found = new Set();
    Object.keys(WEEKDAY_MAP).forEach(key => {
      const keyStripped = stripDiacritics(key);
      const regex = new RegExp('\\b' + keyStripped.replace(/ /g, '\\s+') + '\\b');
      if (regex.test(lower)) found.add(WEEKDAY_MAP[key]);
    });
    return Array.from(found);
  }
  function extractTimeRange(text) {
    const normalized = String(text || '').replace(/(\d{1,2})h(?!\d)/gi, '$1:00');
    const m = normalized.match(/(\d{1,2})[:h](\d{2})\s*[-–]\s*(\d{1,2})[:h](\d{2})/i);
    if (m) {
      const sh = parseInt(m[1], 10), sm = parseInt(m[2], 10);
      const eh = parseInt(m[3], 10), em = parseInt(m[4], 10);
      if (sh > 23 || sm > 59 || eh > 23 || em > 59) return null;
      if (eh * 60 + em <= sh * 60 + sm) return null;
      return {
        start: String(sh).padStart(2, '0') + ':' + String(sm).padStart(2, '0'),
        end: String(eh).padStart(2, '0') + ':' + String(em).padStart(2, '0')
      };
    }
    const single = normalized.match(/(\d{1,2})[:h](\d{2})/i);
    if (single) {
      const sh = parseInt(single[1], 10), sm = parseInt(single[2], 10);
      if (sh > 23 || sm > 59) return null;
      const startMins = sh * 60 + sm;
      if (startMins >= 23 * 60 + 59) return { start: '23:30', end: '23:59' };
      const endMins = Math.min(startMins + 60, 23 * 60 + 59);
      return {
        start: String(sh).padStart(2, '0') + ':' + String(sm).padStart(2, '0'),
        end: String(Math.floor(endMins / 60)).padStart(2, '0') + ':' + String(endMins % 60).padStart(2, '0')
      };
    }
    return null;
  }
  function nextWeekday(weekday) {
    const today = new Date();
    const diff = (weekday - today.getDay() + 7) % 7;
    return addDaysStr(todayStr(), diff);
  }
  function inferEventType(title) {
    const s = stripDiacritics(title);
    if (/\b(hop|meeting|sync|call|phong van|interview)\b/.test(s)) return 'meeting';
    if (/\b(nop|deadline|thi|exam|kiem tra|han chot|submit)\b/.test(s)) return 'deadline';
    if (/\b(hoc|lop|on thi|bai tap|study|class|lecture|lab)\b/.test(s)) return 'study';
    if (/\b(kham|gym|sinh nhat|di choi|hen|personal|party)\b/.test(s)) return 'personal';
    return 'study';
  }
  function parseSchedule(text) {
    let raw = String(text || '').trim();
    if (!raw) return null;
    // Trích xuất @Địa_điểm
    let location = '';
    const locMatch = raw.match(/@([^\n,]+)$/) || raw.match(/@([\p{L}\p{N}_ .:-]+?)(?=\s*,|$)/u);
    if (locMatch) {
      location = locMatch[1].trim();
      raw = raw.replace(locMatch[0], ' ').replace(/\s+/g, ' ').trim();
    }
    const explicitRepeat = /\b(mỗi tuần|moi tuan|hàng tuần|hang tuan|weekly|every week|mỗi thứ|moi thu)\b/i.test(raw);
    const events = [];
    // Mẫu 1: có dấu "=" -> lặp hàng tuần nhiều buổi
    if (raw.includes('=')) {
      const eqIdx = raw.indexOf('=');
      const title = raw.slice(0, eqIdx).trim().replace(/,$/, '').trim();
      const rest = raw.slice(eqIdx + 1).trim();
      if (!title || !rest) return null;
      const evType = inferEventType(title);
      rest.split(',').map(s => s.trim()).filter(Boolean).forEach(seg => {
        const weekdays = extractWeekdays(seg);
        const time = extractTimeRange(seg);
        if (!weekdays.length || !time) return;
        weekdays.forEach(wd => {
          events.push({ title: title, date: nextWeekday(wd), start: time.start, end: time.end, recurring: true, type: evType, location: location });
        });
      });
      return events.length ? events : null;
    }
    // Mẫu 2: có dấu phẩy OR câu tự nhiên không cần dấu phẩy ("Họp nhóm ngày mai 9h-10h")
    let title = '', restText = '';
    if (raw.includes(',')) {
      const parts = raw.split(',').map(s => s.trim()).filter(Boolean);
      if (parts.length < 2) return null;
      title = parts[0];
      restText = parts.slice(1).join(', ');
    } else {
      const splitRe = /\b(hôm nay|hom nay|ngày mai|ngay mai|today|tomorrow|mỗi tuần|moi tuan|hàng tuần|hang tuan|weekly|thứ\s*[2-7]|thu\s*[2-7]|chủ nhật|chu nhat|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun|\d{1,2}[\/\-.]\d{1,2}(?:[\/\-.]\d{4})?|\d{1,2}(?::\d{2}|h\d{0,2}))/i;
      const m = raw.match(splitRe);
      if (!m || m.index <= 0) return null;
      title = raw.slice(0, m.index).replace(/[,:-]+$/, '').trim();
      restText = raw.slice(m.index).trim();
    }
    if (!title || !restText) return null;
    const hasExplicitTime = /\d{1,2}[:h]\d{0,2}/i.test(restText);
    const time = extractTimeRange(restText);
    if (hasExplicitTime && !time) return null;
    const weekdays = extractWeekdays(restText);
    const evType = inferEventType(title);
    const exactDate = parseFlexibleDate(restText);
    if (exactDate) {
      events.push({
        title: title, date: exactDate,
        start: time ? time.start : '09:00', end: time ? time.end : '10:00',
        recurring: explicitRepeat, type: evType, location: location
      });
      return events;
    }
    if (weekdays.length) {
      const useRepeat = explicitRepeat || weekdays.length > 1;
      weekdays.forEach(wd => {
        events.push({
          title: title, date: nextWeekday(wd),
          start: time ? time.start : '09:00', end: time ? time.end : '10:00',
          recurring: useRepeat, type: evType, location: location
        });
      });
      return events;
    }
    return null;
  }
  /* ---------- 9. PHÂN TÍCH CÔNG VIỆC (TASK) & GHI CHÚ (NOTE) ---------- */
  function parseTask(text) {
    const m = String(text || '').trim().match(/^(?:\/task|task|việc|viec|công việc|cong viec|todo)\s*[:\-]?\s+(.+)$/i);
    if (!m) return null;
    let body = m[1].trim();
    if (!body) return null;
    let priority = 'medium';
    const priMatch = body.match(/(?:ưu tiên|uu tien|priority)\s*[:\-]?\s*(cao|trung bình|trung binh|tb|thấp|thap|high|medium|med|low)/i);
    if (priMatch) {
      const pVal = stripDiacritics(priMatch[1]);
      if (pVal === 'cao' || pVal === 'high') priority = 'high';
      else if (pVal === 'thap' || pVal === 'low') priority = 'low';
      else priority = 'medium';
      body = body.replace(priMatch[0], ' ');
    }
    let subject = '';
    const subMatch = body.match(/#([\p{L}\p{N} .-]+?)(?=\s*,|$)/u);
    if (subMatch) {
      subject = subMatch[1].trim();
      body = body.replace(subMatch[0], ' ');
    }
    let deadline = addDaysStr(todayStr(), 1);
    const dueMatch = body.match(/(?:hạn|han|deadline|due)\s*[:\-]?\s*([^,]+)/i);
    if (dueMatch) {
      const parsedDue = parseFlexibleDate(dueMatch[1]);
      if (parsedDue) deadline = parsedDue;
      body = body.replace(dueMatch[0], ' ');
    } else {
      const inlineDate = parseFlexibleDate(body);
      if (inlineDate) {
        deadline = inlineDate;
        body = body.replace(/\b(?:hôm nay|hom nay|ngày mai|ngay mai|today|tomorrow|\d{1,2}[\/\-.]\d{1,2}(?:[\/\-.]\d{4})?)\b/gi, ' ');
      }
    }
    const title = body.replace(/,\s*,/g, ',').replace(/^[\s,:-]+|[\s,:-]+$/g, '').trim();
    if (!title) return null;
    return { title: title, deadline: deadline, priority: priority, subject: subject };
  }
  function parseNote(text) {
    const m = String(text || '').trim().match(/^(?:\/note|note|ghi chú|ghi chu)\s*[:\-]?\s+([\s\S]+)$/i);
    if (!m) return null;
    const content = m[1].trim();
    return content ? { content: content } : null;
  }
  /* ---------- 10. HỎI ĐÁP TỰ NHIÊN (NATURAL QUERIES) ---------- */
  function handleNaturalQuery(text) {
    const s = stripDiacritics(text).trim();
    // Không chặn nếu người dùng đang nhập số tiền (giao dịch) hoặc khung giờ (lịch)
    if (/\d+\s*(?:k|tr|trieu|nghin|d|vnd)\b/i.test(s) || /\d{1,2}[:h]\d{2}/.test(s)) return false;
    const asksQuestion = /\?|bao nhieu|con lai|the nao|sap toi|hom nay|how much|what is|balance|budget|deadline|spent|spend|owe|debt/.test(s);
    if (!asksQuestion) return false;
    // 1. Hỏi công nợ nhóm
    if (/\b(nhom|chia tien|group|owe|debt|no)\b/.test(s)) {
      replyGroups();
      return true;
    }
    // 2. Hỏi ngân sách
    if (/\b(ngan sach|han muc|budget)\b/.test(s)) {
      replyBudget();
      return true;
    }
    // 3. Hỏi deadline / công việc
    if (/\b(deadline|cong viec|task|viec can lam)\b/.test(s)) {
      replyTasks();
      return true;
    }
    // 4. Hỏi lịch hôm nay / sắp tới
    if (/\b(lich|su kien|schedule|event)\b/.test(s)) {
      if (/\b(hom nay|today)\b/.test(s)) replyToday();
      else replyUpcoming();
      return true;
    }
    // 5. Hỏi số dư / còn bao nhiêu tiền
    if (/\b(so du|con bao nhieu tien|balance)\b/.test(s)) {
      replyBalance();
      return true;
    }
    // 6. Hỏi chi tiêu theo danh mục hoặc tổng chi tháng này
    if (/\b(tieu|chi|spend|spent|expense)\b/.test(s)) {
      const mStr = monthStrOf(todayStr());
      const cats = UniDB.getCategories().filter(c => c.type === 'expense');
      // Kiểm tra xem có nhắc tên danh mục cụ thể không
      let matchedCat = null;
      for (let i = 0; i < cats.length; i++) {
        if (hasWholePhrase(s, stripDiacritics(cats[i].name))) { matchedCat = cats[i]; break; }
      }
      if (!matchedCat) {
        for (let i = 0; i < CATEGORY_SYNONYMS.length; i++) {
          const g = CATEGORY_SYNONYMS[i];
          if (g.type !== 'expense') continue;
          if (g.keys.some(k => hasWholePhrase(s, k))) {
            matchedCat = findCategoryByName(g.canonical[0], 'expense');
            if (matchedCat) break;
          }
        }
      }
      if (matchedCat) {
        const list = UniDB.getTransactions().filter(t => t.type === 'expense' && monthStrOf(t.date) === mStr && t.categoryId === matchedCat.id);
        const total = list.reduce((acc, t) => acc + Number(t.amount || 0), 0);
        botSay(tBot(
          'Tháng này bạn đã chi ' + fmtMoney(total) + ' cho mục "' + matchedCat.name + '" (' + list.length + ' giao dịch).',
          'This month you spent ' + fmtMoney(total) + ' on "' + tData(matchedCat.name) + '" (' + list.length + ' transactions).'
        ));
        return true;
      }
      replyStats();
      return true;
    }
    return false;
  }
  /* ---------- 11. CÁC HÀM TRẢ LỜI LỆNH TRA CỨU ---------- */
  function replyBalance() {
    const stats = getMonthStats(monthStrOf(todayStr()));
    botSay(tBot(
      'Số dư hiện tại của bạn là: ' + fmtMoney(getBalance()) + '\nTháng này: thu ' + fmtMoney(stats.income) + ', chi ' + fmtMoney(stats.expense) + '.',
      'Your current balance is: ' + fmtMoney(getBalance()) + '\nThis month: income ' + fmtMoney(stats.income) + ', expenses ' + fmtMoney(stats.expense) + '.'
    ));
  }
  function replyBudget() {
    const mStr = monthStrOf(todayStr());
    const budgets = UniDB.getBudgets().filter(b => b.month === mStr);
    if (!budgets.length) {
      botSay(tBot('Tháng này bạn chưa đặt ngân sách nào. Vào mục Smart Expense → Ngân sách để thiết lập nhé!', 'No budgets set for this month yet. Visit Smart Expense → Budgets to create one!'));
      return;
    }
    const txs = UniDB.getTransactions().filter(t => t.type === 'expense' && monthStrOf(t.date) === mStr);
    const cats = UniDB.getCategories();
    const lines = budgets.map(b => {
      const cat = cats.find(c => c.id === b.categoryId);
      const spent = txs.filter(t => t.categoryId === b.categoryId).reduce((s, t) => s + Number(t.amount || 0), 0);
      const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
      const flag = pct > 100 ? '🚨' : (pct >= 80 ? '⚠️' : '✅');
      const catName = cat ? tData(cat.name) : tBot('Khác', 'Other');
      return flag + ' ' + catName + ': ' + fmtMoney(spent) + ' / ' + fmtMoney(b.limit) + ' (' + pct + '%)';
    });
    botSay(tBot('Tiến độ ngân sách tháng ' + mStr + ':\n', 'Budget progress for ' + mStr + ':\n') + lines.join('\n'));
  }
  function replyStats() {
    const mStr = monthStrOf(todayStr());
    const stats = getMonthStats(mStr);
    const txs = UniDB.getTransactions().filter(t => t.type === 'expense' && monthStrOf(t.date) === mStr);
    if (!txs.length) {
      botSay(tBot('Tháng này chưa có giao dịch chi tiêu nào.', 'No expenses recorded this month yet.'));
      return;
    }
    const byCat = {};
    txs.forEach(t => { byCat[t.categoryId || 'other'] = (byCat[t.categoryId || 'other'] || 0) + Number(t.amount || 0); });
    const cats = UniDB.getCategories();
    const top3 = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([cid, amt], i) => {
      const cat = cats.find(c => c.id === cid);
      const pct = stats.expense > 0 ? Math.round((amt / stats.expense) * 100) : 0;
      return (i + 1) + '. ' + (cat ? tData(cat.name) : tBot('Khác', 'Other')) + ': ' + fmtMoney(amt) + ' (' + pct + '%)';
    });
    botSay(tBot(
      'Tổng chi tháng này: ' + fmtMoney(stats.expense) + ' (' + txs.length + ' khoản)\nTop danh mục chi nhiều nhất:\n' + top3.join('\n'),
      'Total expenses this month: ' + fmtMoney(stats.expense) + ' (' + txs.length + ' items)\nTop spending categories:\n' + top3.join('\n')
    ));
  }
  function replyToday() {
    const today = todayStr();
    const evs = UniDB.getEvents().filter(e => e.date === today)
      .sort((a, b) => (a.allDay ? '00:00' : (a.start || '00:00')).localeCompare(b.allDay ? '00:00' : (b.start || '00:00')));
    if (!evs.length) {
      botSay(tBot('Hôm nay bạn không có lịch nào. Tận hưởng ngày nghỉ nhé!', 'You have no events scheduled today. Enjoy your free time!'));
    } else {
      botSay(tBot('Lịch hôm nay (', "Today's schedule (") + fmtDateVi(today) + '):\n' +
        evs.map(e => '• ' + (e.allDay ? tBot('Cả ngày', 'All day') : e.start + ' – ' + e.end) + ': ' + tData(e.title)).join('\n'));
    }
  }
  function replyUpcoming() {
    const today = todayStr();
    const nowTime = new Date().toTimeString().slice(0, 5);
    const evs = UniDB.getEvents()
      .filter(e => e.date > today || (e.date === today && (e.allDay || (e.end || e.start || '23:59') >= nowTime)))
      .sort((a, b) => (a.date + (a.allDay ? '00:00' : (a.start || '00:00'))).localeCompare(b.date + (b.allDay ? '00:00' : (b.start || '00:00'))))
      .slice(0, 5);
    if (!evs.length) botSay(tBot('Chưa có sự kiện sắp tới nào.', 'No upcoming events yet.'));
    else botSay(tBot('5 sự kiện sắp tới:\n', 'Next 5 upcoming events:\n') +
      evs.map(e => '• ' + fmtDateVi(e.date) + ' ' + (e.allDay ? '' : e.start) + ': ' + tData(e.title)).join('\n'));
  }
  function replyTasks() {
    const today = todayStr();
    const pending = UniDB.getTasks().filter(t => !t.done).sort((a, b) => String(a.deadline || '9999').localeCompare(String(b.deadline || '9999')));
    if (!pending.length) {
      botSay(tBot('Bạn đã hoàn thành hết tất cả công việc. Tuyệt vời!', 'All tasks are completed. Awesome!'));
      return;
    }
    const priMap = { high: '🔴', medium: '🟡', low: '🟢' };
    const lines = pending.slice(0, 7).map(t => {
      const overdue = t.deadline && t.deadline < today ? tBot(' (Quá hạn)', ' (Overdue)') : '';
      return (priMap[t.priority] || '🟡') + ' ' + tData(t.title) + (t.deadline ? ' — ' + fmtDateVi(t.deadline) + overdue : '');
    });
    botSay(tBot('Công việc chưa hoàn thành (' + pending.length + '):\n', 'Pending tasks (' + pending.length + '):\n') + lines.join('\n'));
  }
  function replyGroups() {
    const groups = UniDB.getGroups();
    if (!groups.length) {
      botSay(tBot('Bạn chưa có nhóm chia tiền nào.', 'You have no expense-splitting groups yet.'));
      return;
    }
    const lines = groups.map(g => {
      const total = (g.expenses || []).reduce((s, ex) => s + Number(ex.amount || 0), 0);
      const net = {};
      (g.members || []).forEach(m => { net[m] = 0; });
      (g.expenses || []).forEach(ex => {
        net[ex.payer] = (net[ex.payer] || 0) + Number(ex.amount || 0);
        Object.entries(ex.shares || {}).forEach(([m, sh]) => { net[m] = (net[m] || 0) - Number(sh || 0); });
      });
      const topBalances = Object.entries(net)
        .filter(([, v]) => Math.abs(v) >= 1)
        .map(([m, v]) => m + (v > 0 ? tBot(' nhận ', ' owed ') : tBot(' trả ', ' owes ')) + fmtMoney(Math.abs(Math.round(v))));
      return '• ' + g.name + ' (' + fmtMoney(total) + '): ' + (topBalances.length ? topBalances.join(', ') : tBot('Đã cân bằng', 'All settled'));
    });
    botSay(tBot('Tổng hợp chia tiền nhóm:\n', 'Group split summary:\n') + lines.join('\n'));
  }
  function replyRecurring() {
    const rules = UniDB.getRecurringTxs();
    if (!rules.length) {
      botSay(tBot(
        'Chưa có lịch giao dịch lặp định kỳ nào.\nThử nhập: "Tiền trọ, 3tr, #nhà ở, @MBbank, mỗi tháng x6"',
        'No recurring transaction rules yet.\nTry: "Rent, 3tr, #housing, @MBbank, monthly x6"'
      ));
      return;
    }
    const div = document.createElement('div');
    div.className = 'chat-msg bot';
    const header = document.createElement('div');
    header.textContent = tBot('Danh sách giao dịch lặp định kỳ (' + rules.length + '):', 'Recurring transaction rules (' + rules.length + '):');
    div.appendChild(header);
    const listWrap = document.createElement('div');
    listWrap.className = 'chat-recurring-list';
    const freqLabel = (f) => ({
      daily: tBot('Hàng ngày', 'Daily'),
      weekly: tBot('Hàng tuần', 'Weekly'),
      monthly: tBot('Hàng tháng', 'Monthly')
    }[f] || f);
    rules.forEach(rule => {
      const item = document.createElement('div');
      item.className = 'chat-recurring-item';
      const info = document.createElement('div');
      info.className = 'chat-recurring-info';
      const titleEl = document.createElement('strong');
      titleEl.textContent = rule.name + ' • ' + fmtMoney(rule.amount);
      const metaEl = document.createElement('span');
      const statusTxt = rule.active === false
        ? tBot('Đã hoàn thành', 'Completed')
        : tBot('Kỳ tới: ' + fmtDateVi(rule.nextDate || rule.startDate), 'Next: ' + fmtDateVi(rule.nextDate || rule.startDate));
      metaEl.textContent = freqLabel(rule.freq) + ' (' + (rule.generatedCount || 0) + '/' + (rule.count || 1) + ') • ' + statusTxt;
      info.appendChild(titleEl);
      info.appendChild(metaEl);
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-ghost btn-sm';
      delBtn.setAttribute('aria-label', tBot('Xóa lịch lặp ' + rule.name, 'Delete recurring rule ' + rule.name));
      delBtn.textContent = tBot('Dừng', 'Stop');
      delBtn.addEventListener('click', () => {
        UniDB.setRecurringTxs(UniDB.getRecurringTxs().filter(r => r.id !== rule.id));
        item.remove();
        toast(tBot('Đã dừng lịch lặp "' + rule.name + '"', 'Stopped recurring rule "' + rule.name + '"'));
      });
      item.appendChild(info);
      item.appendChild(delBtn);
      listWrap.appendChild(item);
    });
    div.appendChild(listWrap);
    messagesBox.appendChild(div);
    scrollChat();
  }
  function replyHelp() {
    botSay(tBot(
      'Hướng dẫn cú pháp UniBot (mục trong [...] là tùy chọn):\n\n' +
      '1. Ghi Thu / Chi (hỗ trợ dán nhiều dòng)\n' +
      'Cú pháp: Tên, Số_tiền, [#Danh_mục], [@Ví], [Ngày / Lặp]\n' +
      '• Tên: tên khoản thu/chi (VD: Ăn trưa, Tiền trọ)\n' +
      '• Số_tiền: k = 1.000₫, tr = 1.000.000₫ (VD: 35k, 1.5tr)\n' +
      '• #Danh_mục: gắn danh mục; bỏ trống bot tự đoán\n' +
      '• @Ví: chọn ví (VD: @MoMo, @MBbank); bỏ trống dùng ví mặc định\n' +
      '• Ngày / Lặp: hôm nay, hôm qua, dd/mm, hoặc mỗi ngày / mỗi tuần / mỗi tháng [xSố_kỳ]\n' +
      'VD: Cà phê, 29k, #ăn uống, @MoMo, hôm qua\n' +
      'VD lặp: Tiền trọ, 3tr, #nhà ở, @MBbank, ngày 1 hàng tháng x6\n\n' +
      '2. Tạo Lịch trình\n' +
      '• 1 buổi: Tên, Ngày/Thứ, Giờ_bắt_đầu-Giờ_kết_thúc [@Địa_điểm]\n' +
      '  VD: Họp nhóm ngày mai 9h-10h @P302\n' +
      '• Lặp 12 tuần: Tên = Thứ/Giờ, Thứ/Giờ (hoặc thêm "mỗi tuần")\n' +
      '  VD: Học Tiếng Anh = thứ 3/18h-19h30, thứ 5/18h-19h30\n\n' +
      '3. Công việc (Task) & Ghi chú (Note)\n' +
      '• Task: Tên_việc, [hạn dd/mm], [ưu tiên cao/tb/thấp]\n' +
      '• Note: Nội_dung_ghi_chú\n\n' +
      '4. Hỏi tự nhiên & Lệnh nhanh (/)\n' +
      'Hỏi: "Tháng này tiêu bao nhiêu?", "Tiêu ăn uống bao nhiêu?", "Deadline sắp tới?"\n' +
      'Lệnh: /balance /budget /stats /today /upcoming /tasks /groups /recurring /clear',
      'UniBot Syntax Guide ([...] items are optional):\n\n' +
      '1. Log Transactions (multi-line paste supported)\n' +
      'Syntax: Name, Amount, [#Category], [@Wallet], [Date / Repeat]\n' +
      '• Name: item name (e.g. Lunch, Rent)\n' +
      '• Amount: k = 1,000₫, tr = 1,000,000₫ (e.g. 35k, 1.5tr)\n' +
      '• #Category: optional tag; auto-guessed if omitted\n' +
      '• @Wallet: optional wallet (e.g. @MoMo, @MBbank)\n' +
      '• Date / Repeat: today, yesterday, dd/mm, or daily / weekly / monthly [xCount]\n' +
      'e.g. Coffee, 29k, #food, @MoMo, yesterday\n' +
      'Recurring: Rent, 3tr, #housing, @MBbank, monthly x6\n\n' +
      '2. Create Schedule Events\n' +
      '• Single: Title, Date/Weekday, Start-End [@Location]\n' +
      '  e.g. Team sync tomorrow 9:00-10:00 @Room 302\n' +
      '• Weekly (12 wks): Title = Tue/17:00-18:00, Thu/17:00-18:00 (or add "weekly")\n\n' +
      '3. Tasks & Notes\n' +
      '• Task: Title, [due dd/mm], [priority high/medium/low]\n' +
      '• Note: Your note content\n\n' +
      '4. Natural Queries & Slash Commands (/)\n' +
      'Ask: "How much did I spend this month?", "How much on food?", "Upcoming tasks?"\n' +
      'Commands: /balance /budget /stats /today /upcoming /tasks /groups /recurring /clear'
    ));
  }
  /* ---------- 12. ĐIỀU PHỐI TIN NHẮN NGƯỜI DÙNG ---------- */
  function handleUserMessage(text) {
    userSay(text);
    const trimmed = text.trim();
    const lower = trimmed.toLowerCase();
    // 1. Task & Note (hỗ trợ cả /task ... và /note ... có nội dung)
    const noteObj = parseNote(trimmed);
    if (noteObj) { saveNoteQuick(noteObj.content); return; }
    const taskObj = parseTask(trimmed);
    if (taskObj) { showTaskPreview(taskObj); return; }
    // 2. Lệnh nhanh /...
    if (lower.startsWith('/')) { handleCommand(lower); return; }
    // 3. Nhập hàng loạt nhiều dòng
    const batch = parseBatchTransactions(trimmed);
    if (batch) { showBatchTxPreview(batch); return; }
    // 4. Câu hỏi tra cứu tự nhiên
    if (handleNaturalQuery(trimmed)) return;
    // 5. Phân tích lịch trình (khi có '=', khung giờ, hoặc ngày/thứ mà không có đơn vị tiền tệ)
    const hasMoneyUnit = /\d+(?:[.,]\d+)?\s*(?:k|nghìn|nghin|tr|triệu|trieu|m|đ|vnd)\b/i.test(trimmed);
    const hasTimePattern = /\d{1,2}(:\d{2}|h\d{0,2})\b/i.test(trimmed);
    const lowerStripped = stripDiacritics(trimmed);
    const hasScheduleDate = !hasMoneyUnit && (
      /\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}/.test(trimmed) ||
      lowerStripped.includes('ngay mai') || lowerStripped.includes('hom nay') ||
      /\b(tomorrow|today)\b/.test(lowerStripped) || extractWeekdays(trimmed).length > 0
    );
    if (trimmed.includes('=') || (!hasMoneyUnit && (hasTimePattern || hasScheduleDate))) {
      const events = parseSchedule(trimmed);
      if (events) { showSchedulePreview(events); return; }
    }
    // 6. Phân tích giao dịch đơn
    const tx = parseTransaction(trimmed);
    if (tx) { showTxPreview(tx); return; }
    // 7. Fallback thông minh kèm nút ví dụ bấm điền ngay
    botSay(
      tBot(
        'Mình chưa nhận diện được cú pháp này. Chọn nhanh mẫu bên dưới hoặc gõ /help nhé:',
        'I did not recognize that format. Tap an example below or type /help:'
      ),
      {
        chips: [
          { label: tBot('Thu/Chi mẫu', 'Tx sample'), fill: tBot('Cà phê, 29k, #ăn uống, @MoMo', 'Coffee, 29k, #food, @MoMo') },
          { label: tBot('Lịch mẫu', 'Schedule sample'), fill: tBot('Họp nhóm ngày mai 9h-10h @P302', 'Team sync tomorrow 9:00-10:00 @Room 302') },
          { label: tBot('Task mẫu', 'Task sample'), fill: tBot('Task: Nộp báo cáo, hạn ngày mai, ưu tiên cao', 'Task: Submit report, due tomorrow, priority high') },
          { label: '/help', cmd: '/help' }
        ]
      }
    );
  }
  function handleCommand(rawCmd) {
    const cmd = rawCmd.split(/\s+/)[0];
    if (cmd === '/help') { replyHelp(); }
    else if (cmd === '/balance') { replyBalance(); }
    else if (cmd === '/budget') { replyBudget(); }
    else if (cmd === '/stats') { replyStats(); }
    else if (cmd === '/today') { replyToday(); }
    else if (cmd === '/upcoming') { replyUpcoming(); }
    else if (cmd === '/tasks') { replyTasks(); }
    else if (cmd === '/groups') { replyGroups(); }
    else if (cmd === '/recurring') { replyRecurring(); }
    else if (cmd === '/clear') { clearChat(); }
    else if (cmd === '/expense') {
      setInputValue(tBot('Cà phê, 29k, #ăn uống, @MoMo, hôm nay', 'Coffee, 29k, #food, @MoMo, today'), true);
      botSay(tBot(
        'Đã điền sẵn mẫu thu/chi vào ô nhập!\nCú pháp: Tên, Số_tiền, [#Danh_mục], [@Ví], [Ngày / Lặp]',
        'Prefilled transaction template in the input box!\nSyntax: Name, Amount, [#Category], [@Wallet], [Date / Repeat]'
      ));
    } else if (cmd === '/schedule') {
      setInputValue(tBot('Họp nhóm, ngày mai, 9:00-10:00 @P302', 'Team sync, tomorrow, 9:00-10:00 @Room 302'), true);
      botSay(tBot(
        'Đã điền sẵn mẫu lịch trình vào ô nhập!\nCú pháp: Tên, Ngày/Thứ, Giờ_bắt_đầu-Giờ_kết_thúc [@Địa_điểm]',
        'Prefilled schedule template in the input box!\nSyntax: Title, Date/Weekday, Start-End [@Location]'
      ));
    } else if (cmd === '/task') {
      setInputValue(tBot('Task: Nộp báo cáo, hạn ngày mai, ưu tiên cao', 'Task: Submit report, due tomorrow, priority high'), true);
      botSay(tBot(
        'Đã điền sẵn mẫu công việc! Cú pháp: Task: Tên_việc, [hạn dd/mm], [ưu tiên cao/tb/thấp]',
        'Prefilled task template! Syntax: Task: Title, [due dd/mm], [priority high/medium/low]'
      ));
    } else if (cmd === '/note') {
      setInputValue('Note: ', false);
      botSay(tBot('Nhập tiếp nội dung sau "Note: " rồi nhấn Enter để lưu ghi chú nhé!', 'Type your note after "Note: " and press Enter to save!'));
    } else {
      botSay(tBot(
        'Lệnh "' + cmd + '" chưa được hỗ trợ. Gõ / hoặc /help để xem toàn bộ lệnh nhé!',
        'Command "' + cmd + '" is not supported. Type / or /help to see all commands!'
      ));
    }
  }
  /* ---------- 13. CÁC THẺ XEM TRƯỚC (PREVIEW CARDS) + UNDO ---------- */
  function buildCatOptions(type, selectedId) {
    return UniDB.getCategories().filter(c => c.type === type).map(c =>
      '<option value="' + escapeHtml(c.id) + '"' + (selectedId && c.id === selectedId ? ' selected' : '') + '>' +
      escapeHtml(c.icon || '') + ' ' + escapeHtml(tData(c.name)) + '</option>'
    ).join('');
  }
  function buildWalletOptions(selectedWallet) {
    return UniDB.getWallets().map(w =>
      '<option value="' + escapeHtml(w) + '"' + (w === selectedWallet ? ' selected' : '') + '>' + escapeHtml(tData(w)) + '</option>'
    ).join('');
  }
  function showTxPreview(tx) {
    const catOptions = buildCatOptions(tx.type, tx.category ? tx.category.id : '');
    const walletOptions = buildWalletOptions(tx.wallet);
    const freq = tx.repeatFreq || 'none';
    const count = tx.repeatCount || (freq === 'daily' ? 7 : freq === 'weekly' ? 4 : 6);
    const html =
      '<div class="chat-preview"><h3>' + tBot('UniBot đã phân tích được:', 'UniBot parsed:') + '</h3>' +
      '<div class="pv-row"><span>' + tBot('Loại', 'Type') + '</span><span><select class="select pv-input" aria-label="' + tBot('Loại', 'Type') + '" data-field="type"><option value="expense"' + (tx.type === 'expense' ? ' selected' : '') + '>' + tBot('Chi tiêu', 'Expense') + '</option><option value="income"' + (tx.type === 'income' ? ' selected' : '') + '>' + tBot('Thu nhập', 'Income') + '</option></select></span></div>' +
      '<div class="pv-row"><span>' + tBot('Tên', 'Name') + '</span><span><input class="input pv-input" aria-label="' + tBot('Tên', 'Name') + '" data-field="name" value="' + escapeHtml(tx.name) + '"></span></div>' +
      '<div class="pv-row"><span>' + tBot('Số tiền', 'Amount') + '</span><span><input class="input pv-input" aria-label="' + tBot('Số tiền', 'Amount') + '" data-field="amount" type="number" min="1" value="' + tx.amount + '"></span></div>' +
      '<div class="pv-row"><span>' + tBot('Danh mục', 'Category') + '</span><span><select class="select pv-input" aria-label="' + tBot('Danh mục', 'Category') + '" data-field="category">' + catOptions + '</select></span></div>' +
      '<div class="pv-row"><span>' + tBot('Ví', 'Wallet') + '</span><span><select class="select pv-input" aria-label="' + tBot('Ví', 'Wallet') + '" data-field="wallet">' + walletOptions + '</select></span></div>' +
      '<div class="pv-row"><span>' + tBot('Ngày', 'Date') + '</span><span><input class="input pv-input" aria-label="' + tBot('Ngày', 'Date') + '" data-field="date" type="date" value="' + tx.date + '"></span></div>' +
      '<div class="pv-row"><span>' + tBot('Lặp lại', 'Repeat') + '</span><span><select class="select pv-input" aria-label="' + tBot('Lặp lại', 'Repeat') + '" data-field="repeatFreq">' +
        '<option value="none"' + (freq === 'none' ? ' selected' : '') + '>' + tBot('Không lặp', 'One-time') + '</option>' +
        '<option value="daily"' + (freq === 'daily' ? ' selected' : '') + '>' + tBot('Hàng ngày', 'Daily') + '</option>' +
        '<option value="weekly"' + (freq === 'weekly' ? ' selected' : '') + '>' + tBot('Hàng tuần', 'Weekly') + '</option>' +
        '<option value="monthly"' + (freq === 'monthly' ? ' selected' : '') + '>' + tBot('Hàng tháng', 'Monthly') + '</option>' +
      '</select></span></div>' +
      '<div class="pv-row" data-repeat-count-row style="display:' + (freq === 'none' ? 'none' : 'flex') + '"><span>' + tBot('Số kỳ', 'Count') + '</span><span><input class="input pv-input" aria-label="' + tBot('Số kỳ', 'Count') + '" data-field="repeatCount" type="number" min="2" max="24" value="' + count + '"></span></div>' +
      '<div class="pv-repeat-summary" data-repeat-summary style="display:' + (freq === 'none' ? 'none' : 'block') + '"></div>' +
      '<div class="chat-actions"><button type="button" class="btn btn-primary btn-sm" data-confirm>' + tBot('✓ Xác nhận lưu', '✓ Confirm & Save') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-cancel>' + tBot('Hủy', 'Cancel') + '</button></div></div>' +
      '<p style="font-size:12px;color:var(--text-soft);margin-top:8px;">' + tBot('Bạn có thể chỉnh sửa các thông tin trên trước khi xác nhận.', 'You can edit the fields above before confirming.') + '</p>';
    botPreview(html, function (container) {
      const type = container.querySelector('[data-field="type"]').value;
      const name = container.querySelector('[data-field="name"]').value.trim();
      const amount = Number(container.querySelector('[data-field="amount"]').value);
      const categoryId = container.querySelector('[data-field="category"]').value;
      const wallet = container.querySelector('[data-field="wallet"]').value || UniDB.getDefaultWallet();
      const date = container.querySelector('[data-field="date"]').value;
      const rFreq = container.querySelector('[data-field="repeatFreq"]').value;
      const rCount = Math.max(2, Math.min(24, Number(container.querySelector('[data-field="repeatCount"]').value) || 6));
      if (!name || !isFinite(amount) || amount <= 0 || !isValidDateStr(date)) {
        toast('Thông tin chưa hợp lệ (số tiền > 0 và ngày hợp lệ), vui lòng kiểm tra lại!', 'error');
        return false;
      }
      if (rFreq !== 'none' && window.UniRecurring) {
        const ruleId = uid();
        const rule = {
          id: ruleId, name: name, amount: amount, type: type,
          categoryId: categoryId, wallet: wallet, startDate: date,
          freq: rFreq, count: rCount, generatedCount: 0,
          nextDate: date, active: true, note: 'Tự sinh định kỳ qua UniBot'
        };
        const rules = UniDB.getRecurringTxs();
        rules.push(rule);
        UniDB.setRecurringTxs(rules, true);
        const res = window.UniRecurring.processRecurringTransactions(false);
        const createdIds = res.createdIds || [];
        const lastDate = window.UniRecurring.computeRecurringDate(date, rFreq, rCount - 1);
        botSay(
          tBot(
            '🔁 Đã cài đặt lịch lặp "' + name + '" (' + fmtMoney(amount) + ', ' + rCount + ' kỳ: ' + fmtDateVi(date) + ' → ' + fmtDateVi(lastDate) + ').' +
            (createdIds.length ? '\nĐã tự động ghi ' + createdIds.length + ' kỳ đến hạn. Các kỳ sau sẽ tự sinh đúng ngày (gõ /recurring để quản lý).' : '\nKỳ đầu tiên sẽ tự động ghi vào ngày ' + fmtDateVi(date) + ' (gõ /recurring để quản lý).'),
            '🔁 Scheduled recurring "' + name + '" (' + fmtMoney(amount) + ', ' + rCount + ' periods: ' + fmtDateVi(date) + ' → ' + fmtDateVi(lastDate) + ').' +
            (createdIds.length ? '\nLogged ' + createdIds.length + ' due occurrence(s). Future periods will auto-log on schedule (type /recurring to manage).' : '\nFirst occurrence will auto-log on ' + fmtDateVi(date) + ' (type /recurring to manage).')
          ),
          {
            onUndo: () => {
              UniDB.setRecurringTxs(UniDB.getRecurringTxs().filter(r => r.id !== ruleId), true);
              UniDB.setTransactions(UniDB.getTransactions().filter(t => t.recurringRuleId !== ruleId));
              return tBot('Đã hoàn tác lịch lặp "' + name + '".', 'Undid recurring rule "' + name + '".');
            }
          }
        );
        return true;
      }
      const newId = uid();
      const txs = UniDB.getTransactions();
      txs.push({
        id: newId, name: name, amount: amount, type: type, date: date,
        categoryId: categoryId, wallet: wallet, note: 'Nhập qua UniBot', tags: [], createdAt: Date.now()
      });
      UniDB.setTransactions(txs);
      botSay(
        tBot(
          'Yay! Đã lưu giao dịch "' + name + '" ' + fmtMoney(amount) + ' (' + wallet + '). Dashboard đã được cập nhật!',
          'Yay! Saved transaction "' + name + '" (' + fmtMoney(amount) + ', ' + tData(wallet) + '). Dashboard has been updated!'
        ),
        {
          onUndo: () => {
            UniDB.setTransactions(UniDB.getTransactions().filter(t => t.id !== newId));
            return tBot('Đã xóa giao dịch "' + name + '".', 'Removed transaction "' + name + '".');
          }
        }
      );
      return true;
    }, function (container) {
      const freqSel = container.querySelector('[data-field="repeatFreq"]');
      const countRow = container.querySelector('[data-repeat-count-row]');
      const countInp = container.querySelector('[data-field="repeatCount"]');
      const dateInp = container.querySelector('[data-field="date"]');
      const amtInp = container.querySelector('[data-field="amount"]');
      const summaryEl = container.querySelector('[data-repeat-summary]');
      function syncRepeatSummary() {
        const f = freqSel.value;
        const show = f !== 'none';
        countRow.style.display = show ? 'flex' : 'none';
        summaryEl.style.display = show ? 'block' : 'none';
        if (!show || !window.UniRecurring) return;
        const cnt = Math.max(2, Math.min(24, Number(countInp.value) || 6));
        const st = isValidDateStr(dateInp.value) ? dateInp.value : todayStr();
        const end = window.UniRecurring.computeRecurringDate(st, f, cnt - 1);
        const totalAmt = (Number(amtInp.value) || 0) * cnt;
        summaryEl.textContent = tBot(
          '🔁 Quy tắc lặp ' + cnt + ' kỳ: ' + fmtDateVi(st) + ' → ' + fmtDateVi(end) + ' (tổng ' + fmtMoney(totalAmt) + '). Các kỳ tương lai sẽ tự sinh đúng ngày, không trừ trước số dư hôm nay.',
          '🔁 Recurring rule for ' + cnt + ' periods: ' + fmtDateVi(st) + ' → ' + fmtDateVi(end) + ' (total ' + fmtMoney(totalAmt) + '). Future items auto-log on due dates without skewing today\'s balance.'
        );
      }
      [freqSel, countInp, dateInp, amtInp].forEach(el => el.addEventListener('input', syncRepeatSummary));
      freqSel.addEventListener('change', syncRepeatSummary);
      syncRepeatSummary();
    });
  }
  function showBatchTxPreview(items) {
    const rows = items.map((tx, i) => {
      const catLabel = tx.category ? ((tx.category.icon || '') + ' ' + tData(tx.category.name)) : tBot('Khác', 'Other');
      const amtClass = tx.type === 'income' ? 'text-income' : 'text-expense';
      const sign = tx.type === 'income' ? '+' : '-';
      return '<div class="chat-batch-item">' +
        '<label><input type="checkbox" data-batch-idx="' + i + '" checked>' +
        '<span><span class="chat-batch-name">' + escapeHtml(tx.name) + '</span>' +
        '<span class="chat-batch-meta">' + escapeHtml(catLabel) + ' • ' + escapeHtml(tData(tx.wallet)) + ' • ' + fmtDateVi(tx.date) + '</span></span></label>' +
        '<span class="chat-batch-amt ' + amtClass + '">' + sign + fmtMoney(tx.amount) + '</span>' +
      '</div>';
    }).join('');
    const total = items.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
    const html =
      '<div class="chat-preview"><h3>' + tBot('UniBot đã phân tích ' + items.length + ' giao dịch:', 'UniBot parsed ' + items.length + ' transactions:') + '</h3>' +
      '<div class="chat-batch-list">' + rows + '</div>' +
      '<div class="chat-batch-total"><span>' + tBot('Tổng ròng', 'Net total') + '</span><span>' + (total >= 0 ? '+' : '-') + fmtMoney(Math.abs(total)) + '</span></div>' +
      '<div class="chat-actions"><button type="button" class="btn btn-primary btn-sm" data-confirm>' + tBot('✓ Lưu tất cả (' + items.length + ')', '✓ Save all (' + items.length + ')') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-cancel>' + tBot('Hủy', 'Cancel') + '</button></div></div>';
    botPreview(html, function (container) {
      const checked = Array.from(container.querySelectorAll('[data-batch-idx]:checked')).map(cb => items[Number(cb.dataset.batchIdx)]).filter(Boolean);
      if (!checked.length) {
        toast(tBot('Vui lòng chọn ít nhất 1 giao dịch để lưu!', 'Please select at least 1 transaction to save!'), 'error');
        return false;
      }
      const txs = UniDB.getTransactions();
      const nowMs = Date.now();
      const savedIds = [];
      checked.forEach((tx, idx) => {
        const id = uid();
        savedIds.push(id);
        txs.push({
          id: id, name: tx.name, amount: tx.amount, type: tx.type, date: tx.date,
          categoryId: tx.category ? tx.category.id : '', wallet: tx.wallet || UniDB.getDefaultWallet(),
          note: 'Nhập hàng loạt qua UniBot', tags: [], createdAt: nowMs + idx
        });
      });
      UniDB.setTransactions(txs);
      botSay(
        tBot('Yay! Đã lưu ' + savedIds.length + ' giao dịch cùng lúc.', 'Yay! Saved ' + savedIds.length + ' transactions at once.'),
        {
          onUndo: () => {
            const idSet = new Set(savedIds);
            UniDB.setTransactions(UniDB.getTransactions().filter(t => !idSet.has(t.id)));
            return tBot('Đã hoàn tác ' + savedIds.length + ' giao dịch vừa lưu.', 'Undid ' + savedIds.length + ' saved transactions.');
          }
        }
      );
      return true;
    });
  }
  function showSchedulePreview(events) {
    const typeOpts = (sel) => [
      ['study', tBot('Học tập', 'Study')],
      ['meeting', tBot('Cuộc họp', 'Meeting')],
      ['deadline', tBot('Deadline', 'Deadline')],
      ['personal', tBot('Cá nhân', 'Personal')],
      ['other', tBot('Khác', 'Other')]
    ].map(([v, lbl]) => '<option value="' + v + '"' + (sel === v ? ' selected' : '') + '>' + lbl + '</option>').join('');
    const rows = events.map((e, i) =>
      '<div class="pv-row chat-ev-row">' +
      '<span class="chat-ev-title">' + escapeHtml(e.title) + '</span>' +
      '<div class="chat-ev-inputs">' +
      '<input class="input pv-input" aria-label="' + tBot('Ngày', 'Date') + '" data-ev="' + i + '" data-field="date" type="date" value="' + e.date + '">' +
      '<input class="input pv-input" aria-label="' + tBot('Giờ bắt đầu', 'Start time') + '" data-ev="' + i + '" data-field="start" type="time" value="' + e.start + '">' +
      '<input class="input pv-input" aria-label="' + tBot('Giờ kết thúc', 'End time') + '" data-ev="' + i + '" data-field="end" type="time" value="' + e.end + '">' +
      '</div>' +
      '<div class="chat-ev-extra">' +
      '<select class="select pv-input" aria-label="' + tBot('Loại sự kiện', 'Event type') + '" data-ev="' + i + '" data-field="evType">' + typeOpts(e.type || 'study') + '</select>' +
      '<input class="input pv-input" aria-label="' + tBot('Địa điểm', 'Location') + '" data-ev="' + i + '" data-field="location" placeholder="' + tBot('Địa điểm (tùy chọn)', 'Location (optional)') + '" value="' + escapeHtml(e.location || '') + '">' +
      '</div>' +
      '<label class="chat-ev-repeat"><input type="checkbox" data-ev="' + i + '" data-field="recurring"' + (e.recurring ? ' checked' : '') + '> <span>' + tBot('🔁 Lặp hằng tuần (12 tuần)', '🔁 Repeat weekly (12 weeks)') + '</span></label>' +
      '</div>'
    ).join('');
    const html =
      '<div class="chat-preview"><h3>' + tBot('UniBot đã phân tích được ' + events.length + ' sự kiện:', 'UniBot parsed ' + events.length + ' event(s):') + '</h3>' + rows +
      '<div class="chat-actions"><button type="button" class="btn btn-primary btn-sm" data-confirm>' + tBot('✓ Xác nhận lưu', '✓ Confirm & Save') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-cancel>' + tBot('Hủy', 'Cancel') + '</button></div></div>';
    const TYPE_COLORS = { study: '#3F4FB5', meeting: '#0F766E', deadline: '#B3261E', personal: '#7C3AED', other: '#475569' };
    botPreview(html, function (container) {
      const evs = UniDB.getEvents();
      const toSave = [];
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        const date = container.querySelector('[data-ev="' + i + '"][data-field="date"]').value;
        const start = container.querySelector('[data-ev="' + i + '"][data-field="start"]').value;
        const end = container.querySelector('[data-ev="' + i + '"][data-field="end"]').value;
        const evType = container.querySelector('[data-ev="' + i + '"][data-field="evType"]').value || 'study';
        const location = container.querySelector('[data-ev="' + i + '"][data-field="location"]').value.trim();
        const isRec = container.querySelector('[data-ev="' + i + '"][data-field="recurring"]').checked;
        if (!isValidDateStr(date) || !start || !end || end <= start) {
          toast('Ngày hoặc khoảng giờ sự kiện chưa hợp lệ (giờ kết thúc phải sau giờ bắt đầu)!', 'error');
          return false;
        }
        const color = TYPE_COLORS[evType] || '#3F4FB5';
        if (isRec) {
          const seriesId = uid();
          for (let w = 0; w < 12; w++) {
            toSave.push({
              id: uid(), title: e.title, date: addDaysStr(date, w * 7),
              start: start, end: end, allDay: false, type: evType,
              color: color, location: location, desc: 'Tạo qua UniBot', reminder: '15m', seriesId: seriesId
            });
          }
        } else {
          toSave.push({
            id: uid(), title: e.title, date: date, start: start, end: end,
            allDay: false, type: evType, color: color,
            location: location, desc: 'Tạo qua UniBot', reminder: '15m'
          });
        }
      }
      if (!toSave.length) { toast('Không có sự kiện hợp lệ nào để lưu!', 'error'); return false; }
      const savedIds = new Set(toSave.map(x => x.id));
      UniDB.setEvents(evs.concat(toSave));
      botSay(
        tBot('Yay! Đã lưu ' + toSave.length + ' sự kiện vào lịch. Xem trong Smart Schedule nhé!', 'Yay! Saved ' + toSave.length + ' event(s) to your calendar. View them in Smart Schedule!'),
        {
          onUndo: () => {
            UniDB.setEvents(UniDB.getEvents().filter(ev => !savedIds.has(ev.id)));
            return tBot('Đã hoàn tác ' + toSave.length + ' sự kiện vừa tạo.', 'Undid ' + toSave.length + ' created event(s).');
          }
        }
      );
      return true;
    });
  }
  function showTaskPreview(task) {
    const html =
      '<div class="chat-preview"><h3>' + tBot('UniBot đã phân tích công việc:', 'UniBot parsed task:') + '</h3>' +
      '<div class="pv-row"><span>' + tBot('Tên việc', 'Task') + '</span><span><input class="input pv-input" aria-label="' + tBot('Tên việc', 'Task') + '" data-field="title" value="' + escapeHtml(task.title) + '"></span></div>' +
      '<div class="pv-row"><span>' + tBot('Hạn chót', 'Deadline') + '</span><span><input class="input pv-input" aria-label="' + tBot('Hạn chót', 'Deadline') + '" data-field="deadline" type="date" value="' + task.deadline + '"></span></div>' +
      '<div class="pv-row"><span>' + tBot('Ưu tiên', 'Priority') + '</span><span><select class="select pv-input" aria-label="' + tBot('Ưu tiên', 'Priority') + '" data-field="priority">' +
        '<option value="high"' + (task.priority === 'high' ? ' selected' : '') + '>' + tBot('Cao', 'High') + '</option>' +
        '<option value="medium"' + (task.priority === 'medium' ? ' selected' : '') + '>' + tBot('Trung bình', 'Medium') + '</option>' +
        '<option value="low"' + (task.priority === 'low' ? ' selected' : '') + '>' + tBot('Thấp', 'Low') + '</option>' +
      '</select></span></div>' +
      '<div class="pv-row"><span>' + tBot('Môn / Dự án', 'Subject / Project') + '</span><span><input class="input pv-input" aria-label="' + tBot('Môn / Dự án', 'Subject / Project') + '" data-field="subject" placeholder="' + tBot('Tùy chọn', 'Optional') + '" value="' + escapeHtml(task.subject || '') + '"></span></div>' +
      '<div class="chat-actions"><button type="button" class="btn btn-primary btn-sm" data-confirm>' + tBot('✓ Xác nhận lưu', '✓ Confirm & Save') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-cancel>' + tBot('Hủy', 'Cancel') + '</button></div></div>';
    botPreview(html, function (container) {
      const title = container.querySelector('[data-field="title"]').value.trim();
      const deadline = container.querySelector('[data-field="deadline"]').value;
      const priority = container.querySelector('[data-field="priority"]').value || 'medium';
      const subject = container.querySelector('[data-field="subject"]').value.trim();
      if (!title || (deadline && !isValidDateStr(deadline))) {
        toast(tBot('Vui lòng nhập tên công việc và hạn chót hợp lệ!', 'Please enter a valid task name and deadline!'), 'error');
        return false;
      }
      const id = uid();
      const tasks = UniDB.getTasks();
      tasks.push({ id: id, title: title, deadline: deadline || todayStr(), priority: priority, subject: subject, done: false });
      UniDB.setTasks(tasks);
      botSay(
        tBot('Yay! Đã thêm công việc "' + title + '" (hạn ' + fmtDateVi(deadline || todayStr()) + ').', 'Yay! Added task "' + title + '" (due ' + fmtDateVi(deadline || todayStr()) + ').'),
        {
          onUndo: () => {
            UniDB.setTasks(UniDB.getTasks().filter(t => t.id !== id));
            return tBot('Đã xóa công việc "' + title + '".', 'Removed task "' + title + '".');
          }
        }
      );
      return true;
    });
  }
  function saveNoteQuick(content) {
    const id = uid();
    const notes = UniDB.getNotes();
    let noteTitle = tBot('Ghi chú nhanh', 'Quick Note');
    let noteBody = String(content || '').trim();
    const sepMatch = noteBody.match(/^([^:—\-]{2,48}?)\s*(?::|—|\s-\s)\s*(.+)$/);
    if (sepMatch && sepMatch[1].trim() && sepMatch[2].trim()) {
      noteTitle = sepMatch[1].trim();
      noteBody = sepMatch[2].trim();
    }
    notes.unshift({ id: id, title: noteTitle, content: noteBody, color: '#FEF3C7', createdAt: todayStr() });
    UniDB.setNotes(notes);
    botSay(
      tBot('📝 Đã lưu ghi chú: "' + content + '" vào Trang chủ!', '📝 Saved note: "' + content + '" to Dashboard!'),
      {
        onUndo: () => {
          UniDB.setNotes(UniDB.getNotes().filter(n => n.id !== id));
          return tBot('Đã xóa ghi chú vừa tạo.', 'Removed the note.');
        }
      }
    );
  }
  /* ---------- 14. KHỞI TẠO ---------- */
  document.addEventListener('DOMContentLoaded', buildChatUI);
  return { toggle: toggle, clear: clearChat };
})();
window.UniBot = UniBot;
