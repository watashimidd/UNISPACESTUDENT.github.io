/* Nhắc sao lưu định kỳ.
 * Dữ liệu chỉ nằm trong localStorage của máy này, quên sao lưu thì xóa dữ liệu trình duyệt
 * là mất sạch. Banner hiện khi đã có ít nhất 5 bản ghi và lần sao lưu gần nhất (file sao lưu
 * hoặc bản chụp an toàn) đã quá 14 ngày, hoặc chưa từng sao lưu.
 * Bấm "Để sau" thì im 7 ngày. Không dùng confirm(), không chặn thao tác.
 */
(function () {
  'use strict';
  var NAG_KEY = 'uniup_backup_nag';
  var STALE_DAYS = 14;
  var SNOOZE_DAYS = 7;
  var MIN_RECORDS = 5;
  function lang() { return (document.documentElement.lang || 'vi').toLowerCase(); }
  function isEn() { return lang().indexOf('en') === 0; }
  function t(vi, en) { return isEn() ? en : vi; }
  function countRecords() {
    if (!window.UniDB) return 0;
    var n = 0;
    ['getTransactions', 'getTasks', 'getEvents', 'getNotes', 'getBudgets'].forEach(function (fn) {
      if (typeof UniDB[fn] === 'function') {
        try { n += (UniDB[fn]() || []).length; } catch (e) { /* bỏ qua */ }
      }
    });
    return n;
  }
  function lastBackupTime() {
    if (!window.UniBackup) return 0;
    var stamps = [];
    try {
      (UniBackup.listHistory() || []).forEach(function (h) {
        var v = h && (h.createdAt || h.at || h.date);
        var ms = typeof v === 'number' ? v : Date.parse(v);
        if (!isNaN(ms)) stamps.push(ms);
      });
    } catch (e) { /* bỏ qua */ }
    try {
      (UniBackup.listSnapshots() || []).forEach(function (s) {
        var v = s && (s.createdAt || s.at || s.date);
        var ms = typeof v === 'number' ? v : Date.parse(v);
        if (!isNaN(ms)) stamps.push(ms);
      });
    } catch (e) { /* bỏ qua */ }
    return stamps.length ? Math.max.apply(null, stamps) : 0;
  }
  function days(ms) { return ms / 86400000; }
  function shouldShow() {
    if (countRecords() < MIN_RECORDS) return null;
    var last = lastBackupTime();
    var ageDays = last ? days(Date.now() - last) : Infinity;
    if (ageDays < STALE_DAYS) return null;
    var snoozedUntil = Number(localStorage.getItem(NAG_KEY) || 0);
    if (snoozedUntil && Date.now() < snoozedUntil) return null;
    return { never: !last, ageDays: Math.floor(ageDays) };
  }
  function build(info) {
    var el = document.createElement('aside');
    el.className = 'backup-nag';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-labelledby', 'backupNagTitle');
    el.innerHTML =
      '<span class="backup-nag-icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>' +
        '<path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>' +
      '</span>' +
      '<div class="backup-nag-body">' +
        '<strong id="backupNagTitle"></strong>' +
        '<p></p>' +
      '</div>' +
      '<div class="backup-nag-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-nag="backup"></button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-nag="later"></button>' +
      '</div>';
    var title = el.querySelector('#backupNagTitle');
    var text = el.querySelector('p');
    title.textContent = t('Đã lâu chưa sao lưu', 'It has been a while since your last backup');
    text.textContent = info.never
      ? t('Dữ liệu chỉ nằm trên máy này. Hãy tạo một bản sao lưu để không mất khi xóa dữ liệu trình duyệt.',
          'Your data lives on this device only. Create a backup so a browser cleanup cannot erase it.')
      : t('Bản sao lưu gần nhất cách đây ' + info.ageDays + ' ngày. Một bản sao lưu mới chỉ mất vài giây.',
          'Your last backup was ' + info.ageDays + ' days ago. A fresh backup takes seconds.');
    var btnBackup = el.querySelector('[data-nag="backup"]');
    var btnLater = el.querySelector('[data-nag="later"]');
    btnBackup.textContent = t('Sao lưu ngay', 'Back up now');
    btnLater.textContent = t('Để sau', 'Later');
    btnBackup.addEventListener('click', function () {
      localStorage.setItem(NAG_KEY, String(Date.now() + SNOOZE_DAYS * 86400000));
      dismiss(el);
      if (window.UniBackup && typeof UniBackup.open === 'function') UniBackup.open('backup');
    });
    btnLater.addEventListener('click', function () {
      localStorage.setItem(NAG_KEY, String(Date.now() + SNOOZE_DAYS * 86400000));
      if (window.toast) {
        window.toast(t('Sẽ nhắc lại sau 7 ngày. Bạn có thể sao lưu bất cứ lúc nào ở nút ổ đĩa trên thanh trên.',
          'Reminder snoozed for 7 days. You can back up any time from the drive button in the top bar.'), 'info');
      }
      dismiss(el);
    });
    return el;
  }
  function dismiss(el) {
    el.classList.remove('show');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
  }
  function toastHost() {
    // Dùng chung vùng thông báo ở góc trên phải: không đẩy bố cục, không chặn cú bấm.
    let box = document.querySelector('.toast-container');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toast-container';
      box.setAttribute('role', 'region');
      box.setAttribute('aria-label', t('Thông báo', 'Notifications'));
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    return box;
  }
  function mount(info) {
    var el = build(info);
    var host = toastHost();
    host.insertBefore(el, host.firstChild);
    requestAnimationFrame(function () { el.classList.add('show'); });
    // Tự ẩn sau 25 giây để không che nội dung mãi (vẫn còn nhắc lần sau)
    setTimeout(function () { if (el.parentNode) dismiss(el); }, 25000);
    return el;
  }
  function check() {
    if (document.querySelector('.backup-nag')) return;
    var info = shouldShow();
    if (!info) return;
    mount(info);
  }
  function init() {
    // Chèn đồng bộ trong DOMContentLoaded (trước lần vẽ đầu) để không gây nhảy bố cục
    check();
    document.addEventListener('unispace:languagechange', function () {
      var old = document.querySelector('.backup-nag');
      if (!old) return;
      old.parentNode.removeChild(old);
      var info = shouldShow();
      if (!info) return;
      mount(info);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.UniBackupReminder = { check: check, shouldShow: shouldShow };
})();
