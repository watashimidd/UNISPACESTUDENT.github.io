'use strict';
/* ---------- 1. BIẾN TRẠNG THÁI TRANG ---------- */
let txFormType = 'expense';        // Loại giao dịch trong form
let catFormColor = '#3F4FB5';      // Màu danh mục đang chọn
let catViewType = 'expense';       // Tab danh mục đang xem
let activeGroupId = null;          // Nhóm đang mở chi tiết
let pendingImport = null;          // Dữ liệu import đang chờ xác nhận
let charts = {};                   // Các biểu đồ Chart.js đang hiển thị
const CAT_COLORS = ['#D97368', '#3F4FB5', '#C08A5E', '#2B5EA3', '#236E52', '#7E4062', '#246B60', '#8A5E08', '#944A34', '#A3A7C0'];
function renderWallets() {
  const wallets = UniDB.getWallets();
  const transactions = UniDB.getTransactions();
  const defaultWallet = UniDB.getDefaultWallet();
  fillWalletSelect(document.getElementById('txWallet'));
  document.getElementById('walletList').innerHTML = wallets.map(wallet => {
    const fallbackWallet = DEFAULT_WALLETS[0];
    const balance = transactions
      .filter(t => (t.wallet || fallbackWallet) === wallet)
      .reduce((sum, t) => sum + (t.type === 'income' ? Number(t.amount) : -Number(t.amount)), 0);
    const isDefault = wallet === defaultWallet;
    const txCount = transactions.filter(t => (t.wallet || fallbackWallet) === wallet).length;
    const canDelete = !isDefault && txCount === 0 && !DEFAULT_WALLETS.includes(wallet);
    return '<article class="card wallet-card' + (isDefault ? ' is-default' : '') + '">' +
      '<div class="wallet-card-heading"><h3>' + escapeHtml(wallet) + '</h3>' +
      (isDefault ? '<span class="wallet-default-label" data-i18n>Ví mặc định</span>' : '') + '</div>' +
      '<span class="wallet-balance-label" data-i18n>Số dư</span>' +
      '<strong class="wallet-balance">' + fmtMoney(balance) + '</strong>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">' +
        (isDefault ? '' : '<button class="btn btn-primary btn-sm" type="button" data-wallet-default="' + escapeHtml(wallet) + '"><span data-i18n>Đặt làm mặc định</span></button>') +
        (canDelete ? '<button class="btn btn-ghost btn-sm" type="button" data-wallet-del="' + escapeHtml(wallet) + '"><span data-i18n>Xóa ví</span></button>' : '') +
      '</div>' +
      '</article>';
  }).join('');
}
function addWallet() {
  const input = document.getElementById('walletName');
  const name = input.value.trim();
  if (!name) {
    toast('Vui lòng nhập tên ví.', 'error');
    return;
  }
  if (UniDB.getWallets().some(wallet => wallet.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    toast('Ví này đã tồn tại.', 'error');
    return;
  }
  UniDB.setWallets(UniDB.getWallets().concat(name));
  input.value = '';
  toast('Đã thêm ví.');
}
/* ---------- 2. TỔNG QUAN TÀI CHÍNH ---------- */
function renderOverview() {
  const txs = UniDB.getTransactions();
  const today = todayStr();
  const month = monthStrOf(today);
  const monthStats = getMonthStats(month);
  const budget = getBudgetOverview(month);
  const spentToday = txs.filter(t => t.type === 'expense' && t.date === today).reduce((s, t) => s + Number(t.amount), 0);
  const weekStart = addDaysStr(today, -6);
  const spentWeek = txs.filter(t => t.type === 'expense' && t.date >= weekStart && t.date <= today).reduce((s, t) => s + Number(t.amount), 0);
  document.getElementById('ovBalance').textContent = fmtMoney(getBalance());
  document.getElementById('ovIncome').textContent = '+' + fmtMoney(monthStats.income);
  document.getElementById('ovExpense').textContent = '−' + fmtMoney(monthStats.expense);
  document.getElementById('ovToday').textContent = fmtMoney(spentToday);
  document.getElementById('ovTodaySub').textContent = fmtDateVi(today);
  document.getElementById('ovWeek').textContent = fmtMoney(spentWeek);
  document.getElementById('ovMonth').textContent = fmtMoney(monthStats.expense);
  document.getElementById('ovBudget').textContent = budget.totalLimit ? fmtMoney(budget.remaining) : '—';
  document.getElementById('ovMonthSub').textContent = 'Tháng ' + month.slice(5, 7) + '/' + month.slice(0, 4);
  document.getElementById('ovBudgetSub').textContent = budget.totalLimit ? ('Đã dùng ' + fmtMoneyShort(budget.spent) + ' / ' + fmtMoneyShort(budget.totalLimit)) : 'Chưa đặt ngân sách';
  // Danh mục chi tiêu nhiều nhất (tháng này)
  const byCat = {};
  txs.filter(t => t.type === 'expense' && monthStrOf(t.date) === month).forEach(t => {
    byCat[t.categoryId] = (byCat[t.categoryId] || 0) + Number(t.amount);
  });
  const topEntry = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  if (topEntry) {
    const cat = findCategory(topEntry[0]);
    document.getElementById('ovTopCat').textContent = cat.icon + ' ' + cat.name;
    document.getElementById('ovTopCatSub').textContent = fmtMoney(topEntry[1]) + ' tháng này';
  } else {
    document.getElementById('ovTopCat').textContent = '—';
    document.getElementById('ovTopCatSub').textContent = 'Chưa có chi tiêu';
  }
  // Cảnh báo tiêu mạnh tay hôm nay
  if (spentToday >= 200000 && !renderOverview.warned) {
    renderOverview.warned = true;
    setTimeout(() => toast('Hôm nay tiêu hơi mạnh tay rồi đó! Cẩn thận ngân sách nhé.', 'info'), 600);
  }
}
/* ---------- 3. QUẢN LÝ GIAO DỊCH ---------- */
function getFilteredTransactions() {
  const search = document.getElementById('txSearch').value.trim().toLowerCase();
  const type = document.getElementById('txTypeFilter').value;
  const cat = document.getElementById('txCatFilter').value;
  const time = document.getElementById('txTimeFilter').value;
  const today = todayStr();
  return UniDB.getTransactions()
    .map((tx, idx) => ({ tx, idx }))
    .filter(({ tx: t }) => {
      if (type !== 'all' && t.type !== type) return false;
      if (cat !== 'all' && t.categoryId !== cat) return false;
      if (time === 'today' && t.date !== today) return false;
      if (time === 'week' && (t.date < addDaysStr(today, -6) || t.date > today)) return false;
      if (time === 'month' && monthStrOf(t.date) !== monthStrOf(today)) return false;
      if (time === 'year' && t.date.slice(0, 4) !== today.slice(0, 4)) return false;
      if (search) {
        const c = findCategory(t.categoryId);
        const haystack = (t.name + ' ' + (t.note || '') + ' ' + c.name + ' ' + (t.wallet || '') + ' ' + (t.tags || []).join(' ')).toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.tx.date || '').localeCompare(a.tx.date || '') || ((Number(b.tx.createdAt) || 0) - (Number(a.tx.createdAt) || 0)) || (b.idx - a.idx))
    .map(item => item.tx);
}
function renderTransactions() {
  const list = getFilteredTransactions();
  const box = document.getElementById('txList');
  // Tóm tắt kết quả lọc
  const inc = list.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const exp = list.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  document.getElementById('txSummary').innerHTML =
    '<span><b>' + list.length + '</b> giao dịch</span>' +
    '<span>Thu: <b class="text-income">+' + fmtMoney(inc) + '</b></span>' +
    '<span>Chi: <b class="text-expense">−' + fmtMoney(exp) + '</b></span>' +
    '<span>Ròng: <b>' + fmtMoney(inc - exp) + '</b></span>';
  if (!list.length) {
    box.innerHTML = '<div class="empty-state"><div class="empty-emoji"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg></div><h3>Không tìm thấy giao dịch</h3><p>Thử thay đổi bộ lọc hoặc thêm giao dịch mới nhé!</p><button type="button" class="btn btn-sm btn-primary empty-cta" id="emptyAddTxBtn">+ Thêm giao dịch</button></div>';
    const emptyTxBtn = document.getElementById('emptyAddTxBtn');
    if (emptyTxBtn) emptyTxBtn.addEventListener('click', () => openTxModal());
    return;
  }
  box.innerHTML = list.map(t => {
    const cat = findCategory(t.categoryId);
    const sign = t.type === 'income' ? '+' : '−';
    const cls = t.type === 'income' ? 'text-income' : 'text-expense';
    const tags = (t.tags || []).map(tag => '<span class="badge">' + escapeHtml(tag) + '</span>').join('');
    return '<div class="tx-item">' +
      '<span class="tx-icon" style="background:' + safeColor(cat.color) + '22">' + escapeHtml(cat.icon) + '</span>' +
      '<div class="tx-info"><div class="tx-name">' + escapeHtml(t.name) + '</div>' +
      '<div class="tx-meta">' + escapeHtml(cat.name) + ' • ' + fmtDateVi(t.date) + ' • ' + escapeHtml(t.wallet || '') + '</div>' +
      (tags ? '<div class="tx-tags">' + tags + '</div>' : '') + '</div>' +
      '<span class="tx-amount ' + cls + '">' + sign + fmtMoney(t.amount) + '</span>' +
      '<div class="tx-actions">' +
        '<button type="button" class="mini-btn" data-tx-detail="' + t.id + '" title="Xem chi tiết" aria-label="Xem chi tiết"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>' +
        '<button type="button" class="mini-btn" data-tx-edit="' + t.id + '" title="Chỉnh sửa" aria-label="Chỉnh sửa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg></button>' +
        '<button type="button" class="mini-btn" data-tx-copy="' + t.id + '" title="Sao chép" aria-label="Sao chép"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>' +
        '<button type="button" class="mini-btn danger" data-tx-del="' + t.id + '" title="Xóa" aria-label="Xóa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>' +
      '</div></div>';
  }).join('');
  // Gắn sự kiện cho các nút thao tác
  box.querySelectorAll('[data-tx-detail]').forEach(b => b.addEventListener('click', () => showTxDetail(b.dataset.txDetail)));
  box.querySelectorAll('[data-tx-edit]').forEach(b => b.addEventListener('click', () => openTxModal(b.dataset.txEdit)));
  box.querySelectorAll('[data-tx-copy]').forEach(b => b.addEventListener('click', () => duplicateTx(b.dataset.txCopy)));
  box.querySelectorAll('[data-tx-del]').forEach(b => b.addEventListener('click', () => deleteTx(b.dataset.txDel)));
}
function fillTxCategorySelect() {
  const cats = UniDB.getCategories().filter(c => c.type === txFormType);
  document.getElementById('txCategory').innerHTML =
    cats.map(c => '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.icon) + ' ' + escapeHtml(c.name) + '</option>').join('');
}
function setTxFormType(type) {
  txFormType = type;
  document.getElementById('txTypeExpense').className = 'type-btn' + (type === 'expense' ? ' active-expense' : '');
  document.getElementById('txTypeIncome').className = 'type-btn' + (type === 'income' ? ' active-income' : '');
  fillTxCategorySelect();
}
function openTxModal(txId) {
  const form = document.getElementById('txForm');
  form.reset();
  fillWalletSelect(document.getElementById('txWallet'), UniDB.getDefaultWallet());
  document.getElementById('txId').value = '';
  document.getElementById('txDate').value = todayStr();
  document.getElementById('txModalTitle').textContent = 'Thêm giao dịch';
  setTxFormType('expense');
  if (txId) {
    const t = UniDB.getTransactions().find(x => x.id === txId);
    if (!t) return;
    document.getElementById('txModalTitle').textContent = 'Chỉnh sửa giao dịch';
    document.getElementById('txId').value = t.id;
    document.getElementById('txName').value = t.name;
    document.getElementById('txAmount').value = t.amount;
    document.getElementById('txDate').value = t.date;
    document.getElementById('txWallet').value = t.wallet || UniDB.getDefaultWallet();
    document.getElementById('txNote').value = t.note || '';
    document.getElementById('txTags').value = (t.tags || []).join(', ');
    setTxFormType(t.type);
    document.getElementById('txCategory').value = t.categoryId;
  }
  showModal('txModal');
}
function saveTx() {
  const name = document.getElementById('txName').value.trim();
  const amount = Number(document.getElementById('txAmount').value);
  const date = document.getElementById('txDate').value;
  if (!name || !amount || amount <= 0 || !date) { toast('Vui lòng điền đủ tên, số tiền hợp lệ và ngày!', 'error'); return; }
  const tags = document.getElementById('txTags').value.split(',').map(s => s.trim()).filter(Boolean);
  const data = {
    name: name, amount: amount, type: txFormType, date: date,
    categoryId: document.getElementById('txCategory').value,
    wallet: document.getElementById('txWallet').value || UniDB.getDefaultWallet(),
    note: document.getElementById('txNote').value.trim(), tags: tags
  };
  const txs = UniDB.getTransactions();
  const id = document.getElementById('txId').value;
  if (id) {
    const t = txs.find(x => x.id === id);
    if (t) Object.assign(t, data);
    toast('Đã cập nhật giao dịch!');
  } else {
    txs.push(Object.assign({ id: uid(), createdAt: Date.now() }, data));
    toast(txFormType === 'income' ? 'Yay! Đã thêm khoản thu mới.' : 'Đã thêm giao dịch chi tiêu.');
  }
  UniDB.setTransactions(txs);
  hideModal('txModal');
}
function deleteTx(id) {
  if (!tConfirm('Xóa giao dịch này?')) return;
  const before = UniDB.getTransactions();
  UniDB.setTransactions(before.filter(t => t.id !== id));
  if (window.UniUndo) window.UniUndo.offer('Đã xóa giao dịch.', () => UniDB.setTransactions(before));
  else toast('Đã xóa giao dịch.');
}
function duplicateTx(id) {
  const txs = UniDB.getTransactions();
  const t = txs.find(x => x.id === id);
  if (!t) return;
  const copy = JSON.parse(JSON.stringify(t));
  copy.id = uid();
  copy.name = t.name + ' (bản sao)';
  copy.wallet = copy.wallet || UniDB.getDefaultWallet();
  copy.createdAt = Date.now();
  txs.push(copy);
  UniDB.setTransactions(txs);
  toast('Đã sao chép giao dịch.');
}
function showTxDetail(id) {
  const t = UniDB.getTransactions().find(x => x.id === id);
  if (!t) return;
  const cat = findCategory(t.categoryId);
  const rows = [
    ['Tên giao dịch', t.name],
    ['Số tiền', (t.type === 'income' ? '+' : '−') + fmtMoney(t.amount)],
    ['Loại', t.type === 'income' ? 'Thu nhập' : 'Chi tiêu'],
    ['Danh mục', cat.icon + ' ' + cat.name],
    ['Ngày', fmtDateFull(t.date)],
    ['Ví / Tài khoản', t.wallet || '—'],
    ['Ghi chú', t.note || '—'],
    ['Tags', (t.tags || []).join(', ') || '—']
  ];
  document.getElementById('txDetailBody').innerHTML =
    '<div style="text-align:center;margin-bottom:16px"><span class="tx-icon" style="width:60px;height:60px;font-size:28px;background:' + safeColor(cat.color) + '22;display:inline-grid">' + escapeHtml(cat.icon) + '</span></div>' +
    rows.map(r => '<div class="pv-row" style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px dashed var(--border)"><span class="text-soft">' + r[0] + '</span><b>' + escapeHtml(String(r[1])) + '</b></div>').join('');
  showModal('txDetailModal');
}
/* ---------- BỘ CHỌN THÁNG ĐA NGÔN NGỮ ---------- */
const MP_MONTHS_VI = ['Tháng 1','Tháng 2','Tháng 3','Tháng 4','Tháng 5','Tháng 6','Tháng 7','Tháng 8','Tháng 9','Tháng 10','Tháng 11','Tháng 12'];
const MP_MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function isEnLang() {
  return (window.UniI18n && typeof window.UniI18n.getLanguage === 'function')
    ? window.UniI18n.getLanguage() === 'en'
    : document.documentElement.lang === 'en';
}
function populateMonthPickerOptions(wrap) {
  if (!wrap) return;
  const hidden = wrap.querySelector('input[type="hidden"]');
  const mSel = wrap.querySelector('[data-mp-month]');
  const ySel = wrap.querySelector('[data-mp-year]');
  if (!hidden || !mSel || !ySel) return;
  const val = hidden.value || monthStrOf(todayStr());
  const parts = val.split('-');
  const curY = Number(parts[0]) || new Date().getFullYear();
  const curM = Number(parts[1]) || (new Date().getMonth() + 1);
  const labels = isEnLang() ? MP_MONTHS_EN : MP_MONTHS_VI;
  mSel.innerHTML = labels.map((lbl, idx) => {
    const mm = String(idx + 1).padStart(2, '0');
    return '<option value="' + mm + '"' + (idx + 1 === curM ? ' selected' : '') + '>' + lbl + '</option>';
  }).join('');
  const baseYear = new Date().getFullYear();
  const minY = Math.min(baseYear - 3, curY - 1);
  const maxY = Math.max(baseYear + 4, curY + 1);
  let yHtml = '';
  for (let y = minY; y <= maxY; y++) {
    yHtml += '<option value="' + y + '"' + (y === curY ? ' selected' : '') + '>' + y + '</option>';
  }
  ySel.innerHTML = yHtml;
}
function setMonthPickerValue(hiddenId, ymStr) {
  const hidden = document.getElementById(hiddenId);
  if (!hidden) return;
  const val = (ymStr && /^\d{4}-\d{2}$/.test(ymStr)) ? ymStr : monthStrOf(todayStr());
  hidden.value = val;
  const wrap = hidden.closest('[data-month-picker]');
  if (wrap) populateMonthPickerOptions(wrap);
}
function initMonthPicker(hiddenId) {
  const hidden = document.getElementById(hiddenId);
  if (!hidden) return;
  const wrap = hidden.closest('[data-month-picker]');
  if (!wrap || wrap._mpReady) return;
  wrap._mpReady = true;
  const mSel = wrap.querySelector('[data-mp-month]');
  const ySel = wrap.querySelector('[data-mp-year]');
  const prevBtn = wrap.querySelector('[data-mp-prev]');
  const nextBtn = wrap.querySelector('[data-mp-next]');
  const emitChange = () => {
    hidden.value = ySel.value + '-' + mSel.value;
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const shiftMonth = (delta) => {
    const parts = (hidden.value || monthStrOf(todayStr())).split('-').map(Number);
    const d = new Date(parts[0], (parts[1] || 1) - 1 + delta, 1);
    const nextVal = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    setMonthPickerValue(hiddenId, nextVal);
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  };
  if (mSel) mSel.addEventListener('change', emitChange);
  if (ySel) ySel.addEventListener('change', emitChange);
  if (prevBtn) prevBtn.addEventListener('click', () => shiftMonth(-1));
  if (nextBtn) nextBtn.addEventListener('click', () => shiftMonth(1));
  document.addEventListener('unispace:languagechange', () => populateMonthPickerOptions(wrap));
  populateMonthPickerOptions(wrap);
}
/* ---------- 4. QUẢN LÝ NGÂN SÁCH ---------- */
function renderBudgets() {
  const month = document.getElementById('budgetMonth').value || monthStrOf(todayStr());
  const budgets = UniDB.getBudgets().filter(b => b.month === month);
  const txs = UniDB.getTransactions().filter(t => t.type === 'expense' && monthStrOf(t.date) === month);
  const overview = getBudgetOverview(month);
  const totalLimit = overview.totalLimit;
  const totalSpent = overview.spent;
  const remaining = overview.remaining;
  document.getElementById('budgetOverview').innerHTML =
    '<div class="bo-item"><span class="stat-label">Tổng ngân sách</span><b>' + fmtMoney(totalLimit) + '</b></div>' +
    '<div class="bo-item"><span class="stat-label">Đã chi</span><b class="text-expense">' + fmtMoney(totalSpent) + '</b></div>' +
    '<div class="bo-item"><span class="stat-label">Còn lại</span><b class="text-primary">' + (totalLimit > 0 ? fmtMoney(remaining) : '—') + '</b></div>';
  const box = document.getElementById('budgetList');
  if (!budgets.length) {
    box.innerHTML = '<div class="empty-state"><div class="empty-emoji"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div><h3>Chưa đặt ngân sách tháng này</h3><p>Đặt hạn mức chi tiêu theo từng danh mục để kiểm soát ví dễ dàng hơn.</p><button type="button" class="btn btn-sm btn-primary empty-cta" id="emptyAddBudgetBtn">+ Thêm ngân sách</button></div>';
    const emptyBudgetBtn = document.getElementById('emptyAddBudgetBtn');
    if (emptyBudgetBtn) emptyBudgetBtn.addEventListener('click', () => openBudgetModal());
    return;
  }
  box.innerHTML = budgets.map(b => {
    const cat = findCategory(b.categoryId);
    const spent = txs.filter(t => t.categoryId === b.categoryId).reduce((s, t) => s + Number(t.amount), 0);
    const rawPct = b.limit ? Math.round(spent / b.limit * 100) : 0;
    const barPct = Math.min(100, rawPct);
    const barCls = spent > b.limit ? 'danger' : rawPct >= 80 ? '' : 'success';
    let warn = '';
    if (spent > b.limit) warn = '<div class="budget-warn over">Đã vượt ngân sách ' + fmtMoney(spent - b.limit) + '!</div>';
    else if (b.limit > 0 && spent === Number(b.limit)) warn = '<div class="budget-warn">Đã chạm giới hạn ngân sách!</div>';
    else if (rawPct >= 80) warn = '<div class="budget-warn">Gần vượt ngân sách rồi đó — cẩn thận nhé!</div>';
    return '<div class="budget-item">' +
      '<span class="tx-icon" style="background:' + safeColor(cat.color) + '22">' + escapeHtml(cat.icon) + '</span>' +
      '<div class="budget-info"><div class="budget-name">' + escapeHtml(cat.name) + ' <span class="badge">' + rawPct + '%</span></div>' +
      '<div class="progress budget-bar"><div class="progress-bar ' + barCls + '" style="width:' + barPct + '%"></div></div>' +
      '<div class="budget-nums">Đã chi <b>' + fmtMoney(spent) + '</b> / ' + fmtMoney(b.limit) + '</div>' + warn + '</div>' +
      '<button type="button" class="mini-btn" data-budget-edit="' + b.id + '" title="Sửa" aria-label="Sửa ngân sách"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg></button>' +
      '<button type="button" class="mini-btn danger" data-budget-del="' + b.id + '" title="Xóa" aria-label="Xóa ngân sách"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>' +
      '</div>';
  }).join('');
  box.querySelectorAll('[data-budget-edit]').forEach(btn => btn.addEventListener('click', () => openBudgetModal(btn.dataset.budgetEdit)));
  box.querySelectorAll('[data-budget-del]').forEach(btn => btn.addEventListener('click', () => {
    if (tConfirm('Xóa ngân sách này?')) {
      const before = UniDB.getBudgets();
      UniDB.setBudgets(before.filter(b => b.id !== btn.dataset.budgetDel));
      if (window.UniUndo) window.UniUndo.offer('Đã xóa ngân sách.', () => UniDB.setBudgets(before));
      else toast('Đã xóa ngân sách.');
    }
  }));
}
function openBudgetModal(budgetId) {
  const form = document.getElementById('budgetForm');
  form.reset();
  document.getElementById('budgetId').value = '';
  document.getElementById('budgetModalTitle').textContent = 'Thêm ngân sách';
  const expCats = UniDB.getCategories().filter(c => c.type === 'expense');
  document.getElementById('budgetCategory').innerHTML =
    expCats.map(c => '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.icon) + ' ' + escapeHtml(c.name) + '</option>').join('');
  setMonthPickerValue('budgetMonthInput', document.getElementById('budgetMonth').value || monthStrOf(todayStr()));
  if (budgetId) {
    const b = UniDB.getBudgets().find(x => x.id === budgetId);
    if (!b) return;
    document.getElementById('budgetModalTitle').textContent = 'Chỉnh sửa ngân sách';
    document.getElementById('budgetId').value = b.id;
    setMonthPickerValue('budgetMonthInput', b.month);
    document.getElementById('budgetCategory').value = b.categoryId;
    document.getElementById('budgetLimit').value = b.limit;
  }
  showModal('budgetModal');
}
function saveBudget() {
  const month = document.getElementById('budgetMonthInput').value;
  const categoryId = document.getElementById('budgetCategory').value;
  const limit = Number(document.getElementById('budgetLimit').value);
  if (!month || !categoryId || !limit || limit <= 0) { toast('Vui lòng điền đủ thông tin ngân sách!', 'error'); return; }
  const budgets = UniDB.getBudgets();
  const id = document.getElementById('budgetId').value;
  // Tránh trùng ngân sách cùng tháng + danh mục
  const dup = budgets.find(b => b.month === month && b.categoryId === categoryId && b.id !== id);
  if (dup) { toast('Đã có ngân sách cho danh mục này trong tháng. Hãy sửa ngân sách cũ.', 'error'); return; }
  if (id) {
    const b = budgets.find(x => x.id === id);
    if (b) { b.month = month; b.categoryId = categoryId; b.limit = limit; }
    toast('Đã cập nhật ngân sách!');
  } else {
    budgets.push({ id: uid(), month: month, categoryId: categoryId, limit: limit });
    toast('Yay! Đã đặt ngân sách mới.');
  }
  setMonthPickerValue('budgetMonth', month);
  UniDB.setBudgets(budgets);
  hideModal('budgetModal');
}
/* ---------- 5. QUẢN LÝ DANH MỤC ---------- */
function renderCategories() {
  const cats = UniDB.getCategories().filter(c => c.type === catViewType);
  const txs = UniDB.getTransactions();
  const box = document.getElementById('catGrid');
  if (!cats.length) {
    box.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="empty-emoji"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg></div><h3>Chưa có danh mục</h3><p>Thêm danh mục đầu tiên để phân loại thu chi rõ ràng nhé!</p><button type="button" class="btn btn-sm btn-primary empty-cta" id="emptyAddCatBtn">+ Thêm danh mục</button></div>';
    const emptyCatBtn = document.getElementById('emptyAddCatBtn');
    if (emptyCatBtn) emptyCatBtn.addEventListener('click', () => openCatModal());
    return;
  }
  box.innerHTML = cats.map(c => {
    const count = txs.filter(t => t.categoryId === c.id).length;
    return '<div class="cat-card">' +
      '<span class="tx-icon" aria-hidden="true" style="background:' + safeColor(c.color) + '22">' + escapeHtml(c.icon) + '</span>' +
      '<div class="cat-info"><div class="cat-name">' + escapeHtml(c.name) + '</div><div class="cat-count">' + count + ' giao dịch</div></div>' +
      '<div class="cat-actions">' +
      '<button type="button" class="mini-btn" data-cat-edit="' + c.id + '" title="Sửa" aria-label="Sửa danh mục ' + escapeHtml(c.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg></button>' +
      '<button type="button" class="mini-btn danger" data-cat-del="' + c.id + '" title="Xóa" aria-label="Xóa danh mục ' + escapeHtml(c.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>' +
      '</div></div>';
  }).join('');
  box.querySelectorAll('[data-cat-edit]').forEach(b => b.addEventListener('click', () => openCatModal(b.dataset.catEdit)));
  box.querySelectorAll('[data-cat-del]').forEach(b => b.addEventListener('click', () => deleteCategory(b.dataset.catDel)));
}
function buildCatColors() {
  const box = document.getElementById('catColors');
  box.innerHTML = CAT_COLORS.map(c =>
    '<button type="button" class="color-dot' + (c === catFormColor ? ' selected' : '') + '" data-color="' + c + '" aria-label="Chọn màu ' + c + '" aria-pressed="' + (c === catFormColor ? 'true' : 'false') + '" style="background:' + c + '"></button>'
  ).join('');
  box.querySelectorAll('.color-dot').forEach(dot => dot.addEventListener('click', () => {
    catFormColor = dot.dataset.color;
    box.querySelectorAll('.color-dot').forEach(d => d.classList.toggle('selected', d === dot));
  }));
}
function openCatModal(catId) {
  const form = document.getElementById('catForm');
  form.reset();
  document.getElementById('catId').value = '';
  document.getElementById('catModalTitle').textContent = 'Thêm danh mục';
  catFormColor = CAT_COLORS[0];
  document.getElementById('catType').value = catViewType;
  document.getElementById('catIcon').value = '📦';
  if (catId) {
    const c = UniDB.getCategories().find(x => x.id === catId);
    if (!c) return;
    document.getElementById('catModalTitle').textContent = 'Chỉnh sửa danh mục';
    document.getElementById('catId').value = c.id;
    document.getElementById('catName').value = c.name;
    document.getElementById('catType').value = c.type;
    document.getElementById('catIcon').value = c.icon;
    catFormColor = c.color;
  }
  buildCatColors();
  showModal('catModal');
}
function saveCategory() {
  const name = document.getElementById('catName').value.trim();
  if (!name) { toast('Vui lòng nhập tên danh mục!', 'error'); return; }
  const nextType = document.getElementById('catType').value;
  const data = {
    name: name, type: nextType,
    icon: document.getElementById('catIcon').value.trim() || '📦', color: safeColor(catFormColor)
  };
  const cats = UniDB.getCategories();
  const id = document.getElementById('catId').value;
  const duplicate = cats.some(x => x.id !== id && x.type === nextType && x.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (duplicate) { toast('Danh mục này đã tồn tại!', 'error'); return; }
  if (id) {
    const c = cats.find(x => x.id === id);
    if (c) {
      if (c.type !== nextType) {
        const usedTx = UniDB.getTransactions().some(t => t.categoryId === id);
        const usedBudget = UniDB.getBudgets().some(b => b.categoryId === id);
        if (usedTx || usedBudget) {
          toast('Không thể đổi loại của danh mục đang có giao dịch hoặc ngân sách.', 'error');
          return;
        }
      }
      Object.assign(c, data);
    }
    toast('Đã cập nhật danh mục!');
  } else {
    cats.push(Object.assign({ id: uid() }, data));
    toast('Yay! Đã thêm danh mục mới.');
  }
  UniDB.setCategories(cats);
  hideModal('catModal');
}
function deleteCategory(id) {
  const used = UniDB.getTransactions().some(t => t.categoryId === id);
  if (used) { toast('Không thể xóa danh mục đang có giao dịch. Hãy đổi danh mục của các giao dịch trước.', 'error'); return; }
  const usedByBudget = UniDB.getBudgets().some(b => b.categoryId === id);
  if (usedByBudget) { toast('Không thể xóa danh mục đang có ngân sách. Hãy xóa ngân sách trước.', 'error'); return; }
  if (!tConfirm('Xóa danh mục này?')) return;
  const before = UniDB.getCategories();
  UniDB.setCategories(before.filter(c => c.id !== id));
  if (window.UniUndo) window.UniUndo.offer('Đã xóa danh mục.', () => UniDB.setCategories(before));
  else toast('Đã xóa danh mục.');
}
/* ---------- 6. GROUP EXPENSE — CHIA TIỀN NHÓM ---------- */
function initialsOf(name) {
  const initials = String(name || '').trim().split(/\s+/).filter(Boolean).map(w => w.charAt(0)).slice(-2).join('').toUpperCase();
  return escapeHtml(initials || '?');
}
function renderGroups() {
  const groups = UniDB.getGroups();
  const box = document.getElementById('groupList');
  if (!groups.length) {
    box.innerHTML = '<div class="empty-state"><div class="empty-emoji"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div><h3>Chưa có nhóm nào</h3><p>Tạo nhóm để chia tiền với bạn bè — đi chơi, ăn uống, làm đồ án...</p><button type="button" class="btn btn-sm btn-primary empty-cta" id="emptyAddGroupBtn">+ Tạo nhóm mới</button></div>';
    const emptyGrpBtn = document.getElementById('emptyAddGroupBtn');
    if (emptyGrpBtn) emptyGrpBtn.addEventListener('click', () => { document.getElementById('groupForm').reset(); showModal('groupModal'); });
    document.getElementById('groupDetailCard').style.display = 'none';
    return;
  }
  box.innerHTML = groups.map(g => {
    const total = g.expenses.reduce((s, e) => s + Number(e.amount), 0);
    const avatars = g.members.slice(0, 4).map(m =>
      '<span class="avatar" title="' + escapeHtml(m) + '">' + initialsOf(m) + '</span>').join('');
    return '<div class="group-card' + (g.id === activeGroupId ? ' active' : '') + '" data-group="' + g.id + '">' +
      '<div class="group-avatars">' + avatars + '</div>' +
      '<div class="group-info"><div class="g-name">' + escapeHtml(g.name) + '</div>' +
      '<div class="g-meta">' + g.members.length + ' thành viên • ' + g.expenses.length + ' khoản chi • Tổng ' + fmtMoney(total) + '</div></div>' +
      '<span class="badge badge-accent">Mở →</span></div>';
  }).join('');
  box.querySelectorAll('[data-group]').forEach(card => card.addEventListener('click', () => {
    activeGroupId = card.dataset.group;
    renderGroups();
  }));
  if (activeGroupId) renderGroupDetail();
}
/** Tính số dư ròng của từng thành viên: dương = được nhận, âm = phải trả */
function computeBalances(group) {
  const balances = {};
  group.members.forEach(m => balances[m] = 0);
  group.expenses.forEach(e => {
    balances[e.payer] = (balances[e.payer] || 0) + Number(e.amount);
    Object.entries(e.shares).forEach(([member, share]) => {
      balances[member] = (balances[member] || 0) - Number(share);
    });
  });
  return balances;
}
/** Thuật toán tham lam: đề xuất số lần chuyển tiền ít nhất */
function suggestSettlements(balances) {
  const debtors = Object.entries(balances).filter(([, v]) => v < -0.5).map(([n, v]) => ({ name: n, amount: -v })).sort((a, b) => b.amount - a.amount);
  const creditors = Object.entries(balances).filter(([, v]) => v > 0.5).map(([n, v]) => ({ name: n, amount: v })).sort((a, b) => b.amount - a.amount);
  const suggestions = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    suggestions.push({ from: debtors[i].name, to: creditors[j].name, amount: Math.round(pay) });
    debtors[i].amount -= pay; creditors[j].amount -= pay;
    if (debtors[i].amount <= 0.5) i++;
    if (creditors[j].amount <= 0.5) j++;
  }
  return suggestions;
}
function renderGroupDetail() {
  const group = UniDB.getGroups().find(g => g.id === activeGroupId);
  const card = document.getElementById('groupDetailCard');
  if (!group) { card.style.display = 'none'; return; }
  card.style.display = 'block';
  document.getElementById('groupDetailName').textContent = group.name;
  // Thành viên
  document.getElementById('groupMembers').innerHTML = group.members.map(m =>
    '<div class="member-row"><span class="avatar">' + initialsOf(m) + '</span>' +
    '<span class="m-name">' + escapeHtml(m) + '</span>' +
    (group.members.length > 2 ? '<button type="button" class="mini-btn danger" data-del-member="' + escapeHtml(m) + '" title="Xóa thành viên" aria-label="Xóa thành viên"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>' : '') +
    '</div>').join('');
  document.querySelectorAll('[data-del-member]').forEach(b => b.addEventListener('click', () => {
    const name = b.dataset.delMember;
    if (group.members.length <= 2) { toast('Nhóm cần ít nhất 2 thành viên.', 'error'); return; }
    if (group.expenses.some(x => x.payer === name || name in x.shares)) { toast('Thành viên này còn khoản chi chung, hãy xóa khoản chi trước.', 'error'); return; }
    if (!tConfirm('Xóa thành viên "' + name + '" khỏi nhóm?')) return;
    const groups = UniDB.getGroups();
    const g = groups.find(x => x.id === group.id);
    if (!g) return;
    g.members = g.members.filter(m => m !== name);
    UniDB.setGroups(groups);
    toast('Đã xóa thành viên khỏi nhóm.');
  }));
  // Đối soát công nợ
  const balances = computeBalances(group);
  document.getElementById('groupSettlement').innerHTML = group.members.map(m => {
    const bal = Math.round(balances[m] || 0);
    const label = bal > 0 ? '<span class="badge badge-success">Được nhận ' + fmtMoney(bal) + '</span>'
      : bal < 0 ? '<span class="badge badge-danger">Phải trả ' + fmtMoney(-bal) + '</span>'
      : '<span class="badge">Đã cân bằng</span>';
    return '<div class="settle-row"><span class="avatar" style="width:30px;height:30px;font-size:11px">' + initialsOf(m) + '</span><b style="flex:1">' + escapeHtml(m) + '</b>' + label + '</div>';
  }).join('');
  // Gợi ý thanh toán
  const suggestions = suggestSettlements(balances);
  document.getElementById('groupSuggestions').innerHTML = suggestions.length
    ? suggestions.map(s => '<div class="suggest-box"><b>' + escapeHtml(s.from) + '</b> chuyển <b>' + fmtMoney(s.amount) + '</b> cho <b>' + escapeHtml(s.to) + '</b></div>').join('')
    : '<div class="suggest-box">Mọi người đã cân bằng! Không cần chuyển tiền nữa.</div>';
  // Danh sách khoản chi
  const expBox = document.getElementById('groupExpenses');
  if (!group.expenses.length) {
    expBox.innerHTML = '<div class="empty-state"><div class="empty-emoji"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg></div><h3>Chưa có khoản chi chung</h3><p>Thêm khoản chi chung để hệ thống tự tính số tiền cần chuyển.</p><button type="button" class="btn btn-sm btn-primary empty-cta" id="emptyAddGeBtn">+ Thêm khoản chi chung</button></div>';
    const emptyGeBtn = document.getElementById('emptyAddGeBtn');
    if (emptyGeBtn) emptyGeBtn.addEventListener('click', () => openGroupExpenseModal());
  } else {
    expBox.innerHTML = group.expenses.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(e => {
      const sharesText = Object.entries(e.shares).map(([m, s]) => escapeHtml(m) + ': ' + fmtMoneyShort(s)).join(' • ');
      const modeLabel = e.splitMode === 'equal' ? 'Chia đều' : e.splitMode === 'ratio' ? 'Theo tỷ lệ' : 'Tùy chỉnh';
      return '<div class="ge-item">' +
        '<span class="tx-icon" style="background:var(--accent-soft);color:var(--accent)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>' +
        '<div class="ge-info"><div class="ge-title">' + escapeHtml(e.title) + '</div>' +
        '<div class="ge-meta">' + fmtDateVi(e.date) + ' • ' + escapeHtml(e.payer) + ' thanh toán • ' + modeLabel + '</div>' +
        '<div class="ge-shares">' + sharesText + '</div></div>' +
        '<span class="tx-amount text-expense">' + fmtMoney(e.amount) + '</span>' +
        '<button type="button" class="mini-btn danger" data-del-ge="' + e.id + '" title="Xóa" aria-label="Xóa khoản chi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>' +
        '</div>';
    }).join('');
    expBox.querySelectorAll('[data-del-ge]').forEach(b => b.addEventListener('click', () => {
      if (!tConfirm('Xóa khoản chi này?')) return;
      const before = JSON.parse(JSON.stringify(UniDB.getGroups()));
      const groups = UniDB.getGroups();
      const g = groups.find(x => x.id === group.id);
      g.expenses = g.expenses.filter(e => e.id !== b.dataset.delGe);
      UniDB.setGroups(groups);
      if (window.UniUndo) window.UniUndo.offer('Đã xóa khoản chi chung.', () => UniDB.setGroups(before));
      else toast('Đã xóa khoản chi chung.');
    }));
  }
}
function openGroupModal() {
  document.getElementById('groupForm').reset();
  showModal('groupModal');
}
function saveGroup() {
  const name = document.getElementById('groupName').value.trim();
  const rawMembers = document.getElementById('groupMembersInput').value
    .split('\n').map(s => s.trim()).filter(Boolean);
  const seen = new Set();
  const members = rawMembers.filter(m => {
    const key = m.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!name || members.length < 2) { toast('Vui lòng nhập tên nhóm và ít nhất 2 thành viên không trùng tên!', 'error'); return; }
  const groups = UniDB.getGroups();
  const group = { id: uid(), name: name, members: members, expenses: [] };
  activeGroupId = group.id;
  groups.push(group);
  UniDB.setGroups(groups);
  hideModal('groupModal');
  toast('Yay! Đã tạo nhóm "' + name + '".');
}
function openGroupExpenseModal() {
  const group = UniDB.getGroups().find(g => g.id === activeGroupId);
  if (!group) return;
  document.getElementById('groupExpenseForm').reset();
  document.getElementById('gePayer').innerHTML =
    group.members.map(m => '<option value="' + escapeHtml(m) + '">' + escapeHtml(m) + '</option>').join('');
  document.getElementById('geSplitMode').value = 'equal';
  document.getElementById('geSplitBox').style.display = 'none';
  buildSplitInputs(group);
  showModal('groupExpenseModal');
}
function buildSplitInputs(group) {
  const mode = document.getElementById('geSplitMode').value;
  const splitBox = document.getElementById('geSplitBox');
  const splitLabel = document.getElementById('geSplitLabel');
  const box = document.getElementById('geSplitInputs');
  const hint = document.getElementById('geSplitHint');
  if (mode === 'equal') {
    splitBox.style.display = 'none';
    box.innerHTML = '';
    hint.textContent = '';
    return;
  }
  splitBox.style.display = 'block';
  splitLabel.textContent = mode === 'ratio' ? 'Nhập tỷ lệ cho từng người' : 'Nhập số tiền (₫) cho từng người';
  box.innerHTML = group.members.map((m, idx) =>
    '<div class="form-row" style="align-items:center;margin-bottom:8px">' +
    '<label for="geSplitMember_' + idx + '" style="font-weight:600;font-size:14px">' + escapeHtml(m) + '</label>' +
    '<input id="geSplitMember_' + idx + '" class="input" type="number" min="0" data-split-member="' + escapeHtml(m) + '" placeholder="' + (mode === 'ratio' ? 'Tỷ lệ (VD: 2)' : 'Số tiền (₫)') + '">' +
    '</div>').join('');
  hint.textContent = mode === 'ratio'
    ? 'Nhập tỷ lệ phần trăm hoặc số phần cho từng người (VD: 2, 1, 1).'
    : 'Nhập số tiền từng người phải chịu. Tổng phải bằng tổng khoản chi.';
}
function saveGroupExpense() {
  const groups = UniDB.getGroups();
  const group = groups.find(g => g.id === activeGroupId);
  if (!group) return;
  const title = document.getElementById('geTitle').value.trim();
  const amount = Number(document.getElementById('geAmount').value);
  const payer = document.getElementById('gePayer').value;
  const mode = document.getElementById('geSplitMode').value;
  if (!title || !amount || amount <= 0) { toast('Vui lòng nhập tên và số tiền khoản chi!', 'error'); return; }
  let shares = {};
  if (mode === 'equal') {
    const each = Math.round(amount / group.members.length);
    group.members.forEach(m => shares[m] = each);
    // Làm tròn: cộng phần dư vào người đầu tiên
    shares[group.members[0]] += amount - each * group.members.length;
  } else {
    const inputs = document.querySelectorAll('[data-split-member]');
    const values = Array.from(inputs).map(inp => ({ member: inp.dataset.splitMember, value: Number(inp.value) || 0 }));
    if (values.some(v => v.value < 0)) { toast('Không được nhập số âm!', 'error'); return; }
    const totalValue = values.reduce((s, v) => s + v.value, 0);
    if (totalValue <= 0) { toast('Vui lòng nhập tỷ lệ / số tiền cho từng thành viên!', 'error'); return; }
    if (mode === 'custom' && Math.abs(totalValue - amount) > 1) {
      toast('Tổng số tiền tùy chỉnh (' + fmtMoney(totalValue) + ') phải bằng tổng khoản chi (' + fmtMoney(amount) + ')!', 'error');
      return;
    }
    values.forEach(v => {
      shares[v.member] = mode === 'ratio' ? Math.round(amount * v.value / totalValue) : v.value;
    });
    if (mode === 'ratio') {
      const last = values.filter(v => v.value > 0).pop().member;
      shares[last] += amount - Object.values(shares).reduce((s, x) => s + x, 0);
    }
  }
  group.expenses.push({
    id: uid(), title: title, amount: amount, payer: payer,
    splitMode: mode, shares: shares, date: todayStr()
  });
  UniDB.setGroups(groups);
  hideModal('groupExpenseModal');
  toast('Yay! Đã thêm khoản chi chung.');
}
/* ---------- 7. BÁO CÁO & BIỂU ĐỒ ---------- */
/* Bảng màu dự phòng nếu chưa đọc được biến CSS (đồng bộ với --chart-* trong css/themes.css) */
const CHART_FALLBACK_PALETTE = ['#5B8DEF', '#9673D4', '#43B8A8', '#F08080', '#E8B65C', '#D982B5', '#69B98A', '#7185D8'];
function cssVarValue(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}
/** 8 màu biểu đồ đang áp dụng theo theme hiện tại */
function chartColors() {
  return CHART_FALLBACK_PALETTE.map((fallback, i) => cssVarValue('--chart-' + (i + 1), fallback));
}
function chartTextColor() { return cssVarValue('--chart-tick', cssVarValue('--text-faint', '#5e5e5e')); }
function chartGridColor() { return cssVarValue('--chart-grid', cssVarValue('--border', '#dedede')); }
function chartSurfaceColor() { return cssVarValue('--chart-surface', cssVarValue('--card', '#ffffff')); }
/** FNV-1a 32-bit — băm id để chọn màu ổn định */
function hashString(str) {
  let hash = 2166136261;
  const text = String(str == null ? '' : str);
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
/**
 * Gán màu cố định cho từng danh mục dựa trên id (không dựa vào thứ tự dữ liệu),
 * nên màu danh mục không đổi khi thêm/xóa giao dịch hay đổi bộ lọc.
 * Nếu hai danh mục băm trùng ô màu, ô kế tiếp còn trống sẽ được dùng.
 */
function buildCategoryColorMap(categories) {
  const palette = chartColors();
  const used = new Set();
  const map = Object.create(null);
  (Array.isArray(categories) ? categories : []).forEach(function (cat) {
    if (!cat || !cat.id) return;
    let index = hashString(cat.id) % palette.length;
    let guard = 0;
    while (used.has(index) && guard < palette.length) {
      index = (index + 1) % palette.length;
      guard++;
    }
    used.add(index);
    map[cat.id] = palette[index];
  });
  return map;
}
/** Màu của một danh mục (dùng chung cho biểu đồ + bảng xếp hạng) */
function categoryChartColor(map, categoryId) {
  if (map && map[categoryId]) return map[categoryId];
  const palette = chartColors();
  return palette[hashString(categoryId) % palette.length];
}
/** #RRGGBB -> rgba(r,g,b,alpha); trả lại nguyên giá trị nếu không phải mã hex */
function withAlpha(color, alpha) {
  const value = String(color || '').trim();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (!match) return value;
  let hex = match[1];
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
}
/** Cấu hình tooltip dùng chung: nền theo theme, bo góc, chấm màu */
function chartTooltipConfig() {
  const surface = chartSurfaceColor();
  const text = chartTextColor();
  return {
    enabled: true,
    backgroundColor: surface,
    titleColor: text,
    bodyColor: text,
    borderColor: chartGridColor(),
    borderWidth: 1,
    padding: 11,
    cornerRadius: 8,
    boxPadding: 5,
    usePointStyle: true,
    titleFont: { size: 12, weight: '700' },
    bodyFont: { size: 12 }
  };
}
/** Plugin hiển thị tổng chi tiêu ở giữa biểu đồ doughnut */
const doughnutCenterPlugin = {
  id: 'unispaceCenterTotal',
  afterDraw: function (chart, args, options) {
    if (!options || !options.value) return;
    const area = chart.chartArea;
    if (!area) return;
    const ctx = chart.ctx;
    const cx = (area.left + area.right) / 2;
    const cy = (area.top + area.bottom) / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = options.labelColor || chartTextColor();
    ctx.font = '600 ' + Math.max(10, Math.round(chart.height * 0.045)) + 'px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(options.label || '', cx, cy - Math.max(9, chart.height * 0.045));
    ctx.fillStyle = options.color || chartTextColor();
    ctx.font = '800 ' + Math.max(13, Math.round(chart.height * 0.075)) + 'px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(options.value, cx, cy + Math.max(9, chart.height * 0.05));
    ctx.restore();
  }
};
/**
 * Bật/tắt trạng thái "chưa có dữ liệu" cho một biểu đồ.
 * Khi bật: hủy instance Chart.js, ẩn canvas và hiện ghi chú thay thế.
 */
function setChartEmptyState(canvasId, show, html) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const wrap = canvas.parentElement;
  if (!wrap) return;
  let note = wrap.querySelector('.chart-empty-note');
  if (show) {
    if (charts[canvasId]) { charts[canvasId].destroy(); delete charts[canvasId]; }
    canvas.style.display = 'none';
    if (!note) {
      note = document.createElement('div');
      note.className = 'empty-state chart-empty-note';
      wrap.appendChild(note);
    }
    note.innerHTML = html;
  } else {
    if (note) note.remove();
    canvas.style.display = '';
  }
}
function makeChart(id, config) {
  const canvas = document.getElementById(id);
  if (!canvas) return;
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
  if (window.Chart) {
    charts[id] = new Chart(canvas, config);
  } else {
    // Fallback khi không tải được Chart.js từ CDN
    canvas.style.display = 'none';
    const wrap = canvas.parentElement;
    let fb = wrap.querySelector('.css-chart-fallback');
    if (!fb) {
      fb = document.createElement('div');
      fb.className = 'css-chart-fallback';
      wrap.appendChild(fb);
    }
    fb.innerHTML = '<p class="text-soft" style="font-size:13px;padding:12px;">' +
      (isEnLang()
        ? 'The chart library could not be loaded from the CDN. Connect to the internet to see charts — the numbers are still available in the tables and lists.'
        : 'Không tải được thư viện biểu đồ từ CDN — cần kết nối mạng để xem biểu đồ. Số liệu vẫn đầy đủ trong các mục khác.') +
      '</p>';
  }
}
function renderReports() {
  const month = monthStrOf(todayStr());
  const txs = UniDB.getTransactions();
  const allCategories = UniDB.getCategories();
  const colorMap = buildCategoryColorMap(allCategories);
  const isEn = isEnLang();
  /* --- 7.1 Tổng hợp chi tiêu theo danh mục (tháng này) --- */
  const byCat = {};
  txs.filter(t => t.type === 'expense' && monthStrOf(t.date) === month)
    .forEach(t => {
      const key = t.categoryId || 'uncategorized';
      byCat[key] = (byCat[key] || 0) + Number(t.amount || 0);
    });
  const catEntries = Object.entries(byCat)
    .filter(([, value]) => value > 0)   // danh mục không phát sinh chi tiêu thì bỏ qua
    .sort((a, b) => b[1] - a[1]);
  const totalExpense = catEntries.reduce((sum, [, value]) => sum + value, 0);
  if (!catEntries.length) {
    setChartEmptyState('chartCategory', true,
      '<h3>' + (isEn ? 'No spending this month yet' : 'Chưa có dữ liệu chi tiêu tháng này') + '</h3>' +
      '<p>' + (isEn ? 'Add an expense to see how your money is split across categories.' : 'Thêm giao dịch chi tiêu để xem biểu đồ phân bổ theo danh mục.') + '</p>');
  } else {
    setChartEmptyState('chartCategory', false);
    const catLabels = catEntries.map(([id]) => findCategory(id).name);
    const catValues = catEntries.map(([, value]) => value);
    const catColors = catEntries.map(([id]) => categoryChartColor(colorMap, id));
    makeChart('chartCategory', {
      type: 'doughnut',
      data: {
        labels: catLabels,
        datasets: [{
          data: catValues,
          backgroundColor: catColors,
          hoverBackgroundColor: catColors,
          borderColor: chartSurfaceColor(),
          borderWidth: 3,
          hoverOffset: 8,
          borderRadius: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        layout: { padding: 6 },
        animation: { duration: 420 },
        plugins: {
          legend: { display: false },   // chú giải nằm ở bảng xếp hạng bên dưới (dễ đọc hơn)
          unispaceCenterTotal: {
            label: isEn ? 'Total spent' : 'Tổng chi tháng này',
            value: fmtMoney(totalExpense),
            color: chartTextColor(),
            labelColor: chartTextColor()
          },
          tooltip: Object.assign(chartTooltipConfig(), {
            callbacks: {
              label: function (ctx) {
                const value = Number(ctx.parsed) || 0;
                const pct = totalExpense > 0 ? (value / totalExpense * 100) : 0;
                return ' ' + fmtMoney(value) + '  ·  ' + pct.toFixed(pct < 10 ? 1 : 0) + '%';
              }
            }
          })
        }
      },
      plugins: [doughnutCenterPlugin]
    });
  }
  /* --- 7.2 Bảng xếp hạng danh mục (đóng vai trò chú giải) --- */
  const rankingBox = document.getElementById('catRanking');
  if (rankingBox) {
    const maxValue = catEntries.length ? catEntries[0][1] : 0;
    rankingBox.innerHTML = catEntries.length
      ? '<div class="cat-rank-head"><span>' + (isEn ? 'Category' : 'Danh mục') + '</span>' +
          '<span class="cat-rank-total">' + (isEn ? 'Total' : 'Tổng') + ': ' + fmtMoney(totalExpense) + '</span></div>' +
        catEntries.map(function (entry) {
          const id = entry[0], value = entry[1];
          const cat = findCategory(id);
          const color = categoryChartColor(colorMap, id);
          const pct = totalExpense > 0 ? (value / totalExpense * 100) : 0;
          const width = maxValue > 0 ? Math.max(4, Math.round(value / maxValue * 100)) : 0;
          return '<div class="cat-rank-row">' +
            '<span class="rank-dot" style="background:' + escapeHtml(color) + '"></span>' +
            '<span class="rank-name">' + escapeHtml((cat.icon ? cat.icon + ' ' : '') + cat.name) + '</span>' +
            '<span class="rank-track" aria-hidden="true"><span class="rank-fill" style="width:' + width + '%;background:' + escapeHtml(color) + '"></span></span>' +
            '<span class="rank-val">' + fmtMoney(value) + '</span>' +
            '<span class="rank-pct">' + pct.toFixed(pct < 10 ? 1 : 0) + '%</span>' +
          '</div>';
        }).join('')
      : '<p class="text-soft" style="font-size:13.5px;padding:10px 0;">' +
          (isEn ? 'No spending recorded this month.' : 'Chưa có chi tiêu tháng này.') + '</p>';
  }
  /* --- 7.3 Biểu đồ cột: thu & chi 6 tháng gần nhất --- */
  const incomeColor = cssVarValue('--chart-3', '#43B8A8');
  const expenseColor = cssVarValue('--chart-4', '#F08080');
  const labels = [], incData = [], expData = [];
  for (let i = 5; i >= 0; i--) {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const m = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    labels.push('T' + (d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2));
    const monthTx = txs.filter(t => monthStrOf(t.date) === m);
    incData.push(monthTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0));
    expData.push(monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0));
  }
  const hasMonthlyData = incData.some(v => v > 0) || expData.some(v => v > 0);
  if (!hasMonthlyData) {
    setChartEmptyState('chartMonthly', true,
      '<h3>' + (isEn ? 'No data in the last 6 months' : 'Chưa có dữ liệu 6 tháng gần đây') + '</h3>' +
      '<p>' + (isEn ? 'Income and expense columns appear as soon as you add transactions.' : 'Cột thu và chi sẽ xuất hiện ngay khi bạn thêm giao dịch.') + '</p>');
  } else {
    setChartEmptyState('chartMonthly', false);
    makeChart('chartMonthly', {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: isEn ? 'Income' : 'Thu',
            data: incData,
            backgroundColor: incomeColor,
            hoverBackgroundColor: incomeColor,
            borderRadius: 6,
            maxBarThickness: 22,
            barPercentage: 0.74,
            categoryPercentage: 0.66
          },
          {
            label: isEn ? 'Expense' : 'Chi',
            data: expData,
            backgroundColor: expenseColor,
            hoverBackgroundColor: expenseColor,
            borderRadius: 6,
            maxBarThickness: 22,
            barPercentage: 0.74,
            categoryPercentage: 0.66
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 420 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: chartTextColor(),
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 14,
              font: { size: 11 }
            }
          },
          tooltip: Object.assign(chartTooltipConfig(), {
            callbacks: {
              label: function (ctx) { return ' ' + ctx.dataset.label + ': ' + fmtMoney(ctx.parsed.y); },
              footer: function (items) {
                if (!items.length) return '';
                const index = items[0].dataIndex;
                const net = (incData[index] || 0) - (expData[index] || 0);
                return (isEn ? 'Net: ' : 'Chênh lệch: ') + (net >= 0 ? '+' : '−') + fmtMoney(Math.abs(net));
              }
            }
          })
        },
        scales: {
          x: {
            ticks: { color: chartTextColor(), font: { size: 11 } },
            grid: { display: false },
            border: { color: chartGridColor() }
          },
          y: {
            beginAtZero: true,
            ticks: { color: chartTextColor(), font: { size: 10 }, maxTicksLimit: 6, callback: v => fmtMoneyShort(v) },
            grid: { color: chartGridColor(), drawTicks: false },
            border: { display: false }
          }
        }
      }
    });
  }
  /* --- 7.4 Biểu đồ đường: dòng tiền theo thời gian --- */
  const rangeSelect = document.getElementById('reportRange');
  const days = Math.max(1, Number(rangeSelect && rangeSelect.value) || 30);
  const tLabels = [], tIncome = [], tExpense = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDaysStr(todayStr(), -i);
    tLabels.push(fmtDateVi(d).slice(0, 5));
    const dayTx = txs.filter(t => t.date === d);
    tIncome.push(dayTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0));
    tExpense.push(dayTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0));
  }
  const hasTrendData = tIncome.some(v => v > 0) || tExpense.some(v => v > 0);
  if (!hasTrendData) {
    setChartEmptyState('chartTrend', true,
      '<h3>' + (isEn ? 'Nothing in this period' : 'Chưa có giao dịch trong khoảng này') + '</h3>' +
      '<p>' + (isEn ? 'Pick a longer range or add a transaction to see the cash-flow line.' : 'Chọn khoảng thời gian dài hơn hoặc thêm giao dịch để xem dòng tiền.') + '</p>');
  } else {
    setChartEmptyState('chartTrend', false);
    const lineIncomeColor = cssVarValue('--chart-1', '#5B8DEF');
    const lineExpenseColor = cssVarValue('--chart-4', '#F08080');
    makeChart('chartTrend', {
      type: 'line',
      data: {
        labels: tLabels,
        datasets: [
          {
            label: isEn ? 'Income' : 'Thu',
            data: tIncome,
            borderColor: lineIncomeColor,
            backgroundColor: withAlpha(lineIncomeColor, 0.14),
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHitRadius: 14,
            pointBackgroundColor: lineIncomeColor,
            pointBorderColor: chartSurfaceColor(),
            pointBorderWidth: 2,
            borderWidth: 2.5
          },
          {
            label: isEn ? 'Expense' : 'Chi',
            data: tExpense,
            borderColor: lineExpenseColor,
            backgroundColor: withAlpha(lineExpenseColor, 0.14),
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHitRadius: 14,
            pointBackgroundColor: lineExpenseColor,
            pointBorderColor: chartSurfaceColor(),
            pointBorderWidth: 2,
            borderWidth: 2.5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 420 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: chartTextColor(),
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 14,
              font: { size: 11 }
            }
          },
          tooltip: Object.assign(chartTooltipConfig(), {
            callbacks: {
              label: function (ctx) { return ' ' + ctx.dataset.label + ': ' + fmtMoney(ctx.parsed.y); }
            }
          })
        },
        scales: {
          x: {
            ticks: { color: chartTextColor(), font: { size: 9 }, maxTicksLimit: 10, autoSkip: true },
            grid: { display: false },
            border: { color: chartGridColor() }
          },
          y: {
            beginAtZero: true,
            ticks: { color: chartTextColor(), font: { size: 10 }, maxTicksLimit: 6, callback: v => fmtMoneyShort(v) },
            grid: { color: chartGridColor(), drawTicks: false },
            border: { display: false }
          }
        }
      }
    });
  }
}
/* ---------- 8. IMPORT / EXPORT EXCEL ---------- */
function handleExport() {
  if (!window.ExcelIO) { toast('Không tải được module Excel.', 'error'); return; }
  showModal('exportExpenseModal');
}
function handleImportFile(file) {
  if (!window.ExcelIO) { toast('Không tải được module Excel.', 'error'); return; }
  ExcelIO.importTransactions(file).then(result => {
    pendingImport = result;
    showImportPreview(result);
  }).catch(err => toast('Lỗi đọc file: ' + err.message, 'error'));
}
function showImportPreview(result) {
  const { rows, errors } = result;
  const validCount = rows.filter(r => r.valid && !r.duplicate).length;
  const dupCount = rows.filter(r => r.duplicate).length;
  const sourceBadge = result.sourceLabel
    ? '<span class="import-source-badge">' + escapeHtml(result.sourceLabel) + '</span> '
    : '';
  document.getElementById('importSummary').innerHTML =
    '<p style="font-size:14px;">' + sourceBadge + 'Tìm thấy <b>' + rows.length + '</b> dòng dữ liệu — ' +
    '<b class="text-income">' + validCount + ' hợp lệ</b>' +
    (dupCount ? ', <b style="color:var(--warning)">' + dupCount + ' trùng lặp</b>' : '') +
    (errors.length ? ', <b class="text-expense">' + errors.length + ' lỗi</b>' : '') + '.</p>' +
    (errors.length ? '<p class="form-hint" style="color:var(--danger)">' + errors.slice(0, 3).map(escapeHtml).join('<br>') + '</p>' : '');
  const table = document.getElementById('importTable');
  table.innerHTML = '<thead><tr><th>Tên</th><th>Số tiền</th><th>Loại</th><th>Ngày</th><th>Danh mục</th><th>Trạng thái</th></tr></thead><tbody>' +
    rows.slice(0, 50).map(r => {
      const cls = !r.valid ? 'row-error' : r.duplicate ? 'row-dup' : '';
      const status = !r.valid ? '❌ ' + escapeHtml(r.error || 'Lỗi') : r.duplicate ? 'Trùng lặp' : 'Hợp lệ';
      return '<tr class="' + cls + '"><td>' + escapeHtml(r.name || '') + '</td><td>' + fmtMoney(r.amount || 0) + '</td>' +
        '<td>' + (r.type === 'income' ? 'Thu' : 'Chi') + '</td><td>' + fmtDateVi(r.date || '') + '</td>' +
        '<td>' + escapeHtml(r.categoryName || '') + '</td><td>' + status + '</td></tr>';
    }).join('') + '</tbody>';
  showModal('importModal');
}
function confirmImport() {
  if (!pendingImport) return;
  const toImport = pendingImport.rows.filter(r => r.valid && !r.duplicate);
  if (!toImport.length) { toast('Không có dòng hợp lệ nào để import!', 'error'); return; }
  const txs = UniDB.getTransactions();
  const wallets = UniDB.getWallets();
  let walletsChanged = false;
  const nowMs = Date.now();
  toImport.forEach((r, idx) => {
    const wName = r.wallet || UniDB.getDefaultWallet();
    if (wName && !wallets.includes(wName)) {
      wallets.push(wName);
      walletsChanged = true;
    }
    txs.push({
      id: uid(), name: r.name, amount: r.amount, type: r.type, date: r.date,
      categoryId: r.categoryId, wallet: wName, note: r.note || '', tags: r.tags || [], createdAt: nowMs + idx
    });
  });
  if (walletsChanged) UniDB.setWallets(wallets, true);
  UniDB.setTransactions(txs);
  pendingImport = null;
  hideModal('importModal');
  toast('Yay! Đã import ' + toImport.length + ' giao dịch thành công.');
}
/* ---------- 9. TABS & KHỞI TẠO ---------- */
function switchTab(tabName) {
  document.querySelectorAll('#expenseTabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + tabName));
  if (tabName === 'reports') renderReports();
}
function renderAll() {
  renderWallets();
  renderOverview();
  renderTransactions();
  renderBudgets();
  renderCategories();
  renderGroups();
  // Cập nhật bộ lọc danh mục
  const catFilter = document.getElementById('txCatFilter');
  const current = catFilter.value || 'all';
  const allCats = UniDB.getCategories();
  catFilter.innerHTML = '<option value="all">Tất cả danh mục</option>' +
    allCats.map(c => '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.icon) + ' ' + escapeHtml(c.name) + '</option>').join('');
  catFilter.value = (current === 'all' || allCats.some(c => c.id === current)) ? current : 'all';
  if (document.querySelector('#panel-reports.active')) renderReports();
}
document.addEventListener('DOMContentLoaded', function () {
  initMonthPicker('budgetMonth');
  initMonthPicker('budgetMonthInput');
  setMonthPickerValue('budgetMonth', monthStrOf(todayStr()));
  renderAll();
  window.addEventListener('unispace:change', renderAll);
  window.addEventListener('unispace:themechange', () => {
    if (document.querySelector('#panel-reports.active')) renderReports();
  });
  document.addEventListener('unispace:languagechange', () => {
    if (document.querySelector('#panel-reports.active')) renderReports();
  });
  // Tabs
  document.querySelectorAll('#expenseTabs .tab-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  // Mở tab theo URL hash (#group, #groups, #budgets, #wallets, #reports, #categories, #panel-transactions)
  function applyHashTab() {
    const h = window.location.hash.replace(/^#/, '');
    if (h === 'group' || h === 'groups') switchTab('groups');
    else if (h === 'budgets' || h === 'categories' || h === 'reports' || h === 'wallets' || h === 'transactions') switchTab(h);
    else if (h === 'panel-transactions') switchTab('transactions');
  }
  applyHashTab();
  window.addEventListener('hashchange', applyHashTab);
  document.getElementById('walletForm').addEventListener('submit', e => {
    e.preventDefault();
    addWallet();
  });
  document.getElementById('walletList').addEventListener('click', e => {
    const delBtn = e.target.closest('[data-wallet-del]');
    if (delBtn) {
      const target = delBtn.dataset.walletDel;
      if (!tConfirm('Xóa ví "' + target + '"?')) return;
      UniDB.setWallets(UniDB.getWallets().filter(w => w !== target));
      toast('Đã xóa ví "' + target + '".');
      return;
    }
    const button = e.target.closest('[data-wallet-default]');
    if (!button) return;
    UniDB.setDefaultWallet(button.dataset.walletDefault);
    toast('Đã cập nhật ví mặc định.');
  });
  // Giao dịch
  document.getElementById('addTxBtn').addEventListener('click', () => openTxModal());
  document.getElementById('txTypeExpense').addEventListener('click', () => setTxFormType('expense'));
  document.getElementById('txTypeIncome').addEventListener('click', () => setTxFormType('income'));
  document.getElementById('txSaveBtn').addEventListener('click', saveTx);
  document.getElementById('txForm').addEventListener('submit', e => { e.preventDefault(); saveTx(); });
  ['txSearch', 'txTypeFilter', 'txCatFilter', 'txTimeFilter'].forEach(id =>
    document.getElementById(id).addEventListener('input', renderTransactions));
  // Ngân sách
  document.getElementById('budgetMonth').addEventListener('change', renderBudgets);
  document.getElementById('addBudgetBtn').addEventListener('click', () => openBudgetModal());
  document.getElementById('budgetSaveBtn').addEventListener('click', saveBudget);
  document.getElementById('budgetForm').addEventListener('submit', e => { e.preventDefault(); saveBudget(); });
  // Danh mục
  document.querySelectorAll('.cat-type-toggle .tab-btn').forEach(b => b.addEventListener('click', () => {
    catViewType = b.dataset.cattype;
    document.querySelectorAll('.cat-type-toggle .tab-btn').forEach(x => x.classList.toggle('active', x === b));
    renderCategories();
  }));
  document.getElementById('addCatBtn').addEventListener('click', () => openCatModal());
  document.getElementById('catSaveBtn').addEventListener('click', saveCategory);
  document.getElementById('catForm').addEventListener('submit', e => { e.preventDefault(); saveCategory(); });
  // Group Expense
  document.getElementById('addGroupBtn').addEventListener('click', openGroupModal);
  document.getElementById('groupSaveBtn').addEventListener('click', saveGroup);
  document.getElementById('groupForm').addEventListener('submit', e => { e.preventDefault(); saveGroup(); });
  document.getElementById('addGroupExpenseBtn').addEventListener('click', openGroupExpenseModal);
  document.getElementById('geSplitMode').addEventListener('change', () => {
    const group = UniDB.getGroups().find(g => g.id === activeGroupId);
    if (group) buildSplitInputs(group);
  });
  document.getElementById('geSaveBtn').addEventListener('click', saveGroupExpense);
  document.getElementById('groupExpenseForm').addEventListener('submit', e => { e.preventDefault(); saveGroupExpense(); });
  document.getElementById('addMemberForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('newMemberName').value.trim();
    if (!name) return;
    const groups = UniDB.getGroups();
    const group = groups.find(g => g.id === activeGroupId);
    if (!group) return;
    if (group.members.some(m => m.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      toast('Thành viên đã tồn tại trong nhóm!', 'error');
      return;
    }
    group.members.push(name);
    UniDB.setGroups(groups);
    document.getElementById('newMemberName').value = '';
    toast('Đã thêm ' + name + ' vào nhóm.');
  });
  document.getElementById('deleteGroupBtn').addEventListener('click', () => {
    if (!tConfirm('Xóa nhóm này và toàn bộ khoản chi?')) return;
    const targetId = activeGroupId;
    const before = JSON.parse(JSON.stringify(UniDB.getGroups()));
    activeGroupId = null;
    UniDB.setGroups(before.filter(g => g.id !== targetId));
    if (window.UniUndo) window.UniUndo.offer('Đã xóa nhóm.', () => { activeGroupId = targetId; UniDB.setGroups(before); });
    else toast('Đã xóa nhóm.');
  });
  // Báo cáo
  document.getElementById('reportRange').addEventListener('change', renderReports);
  // Excel
  document.getElementById('exportBtn').addEventListener('click', handleExport);
  document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
  document.getElementById('importFile').addEventListener('change', e => {
    if (e.target.files[0]) handleImportFile(e.target.files[0]);
    e.target.value = '';
  });
  document.getElementById('importConfirmBtn').addEventListener('click', confirmImport);
  const expExpXlsx = document.getElementById('expExpXlsx');
  const expExpCsv = document.getElementById('expExpCsv');
  const expExpTpl = document.getElementById('expExpTpl');
  if (expExpXlsx) expExpXlsx.addEventListener('click', () => { ExcelIO.exportTransactions(UniDB.getTransactions(), UniDB.getCategories(), UniDB.getBudgets(), UniDB.getWallets()); hideModal('exportExpenseModal'); });
  if (expExpCsv) expExpCsv.addEventListener('click', () => { ExcelIO.exportTransactionsCSV(UniDB.getTransactions(), UniDB.getCategories()); hideModal('exportExpenseModal'); });
  if (expExpTpl) expExpTpl.addEventListener('click', () => { ExcelIO.downloadExpenseTemplate(); hideModal('exportExpenseModal'); });
});
