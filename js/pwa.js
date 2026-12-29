/* PWA: đăng ký Service Worker, nút "Cài đặt ứng dụng", cập nhật ngầm.
 * Trình duyệt không hỗ trợ thì bỏ qua, phần còn lại vẫn chạy bình thường.
 */
(function () {
  'use strict';
  var isEn = function () {
    return (document.documentElement.lang || 'vi').toLowerCase().indexOf('en') === 0;
  };
  var t = function (vi, en) { return isEn() ? en : vi; };
  function say(message, type) {
    if (typeof window.toast === 'function') window.toast(message, type);
  }
  /* ---------------- 1. Nút cài đặt trong menu tài khoản ---------------- */
  var installButtons = function () {
    return Array.prototype.slice.call(document.querySelectorAll('[data-action="install"]'));
  };
  function showInstallButtons(show) {
    installButtons().forEach(function (btn) { btn.hidden = !show; });
  }
  var deferredPrompt = null;
  var isStandalone = function () {
    return window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      window.navigator.standalone === true;
  };
  var isIos = function () {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  };
  var isSafari = function () {
    return /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  };
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandalone()) showInstallButtons(true);
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    showInstallButtons(false);
    say(t('Đã cài UniSpace lên thiết bị. Mở từ màn hình chính để dùng như ứng dụng.',
      'UniSpace is installed. Open it from your home screen like an app.'));
  });
  function handleInstallClick() {
    if (deferredPrompt) {
      var prompt = deferredPrompt;
      deferredPrompt = null;
      prompt.prompt();
      if (prompt.userChoice && typeof prompt.userChoice.then === 'function') {
        prompt.userChoice.then(function (choice) {
          if (choice && choice.outcome === 'accepted') showInstallButtons(false);
        }).catch(function () {});
      }
      return;
    }
    if (isIos() && isSafari()) {
      say(t('Trên iPhone/iPad: bấm nút Chia sẻ rồi chọn “Thêm vào MH chính”.',
        'On iPhone/iPad: tap Share, then “Add to Home Screen”.'), 'info');
      return;
    }
    say(t('Trình duyệt này chưa cho phép cài trực tiếp. Hãy dùng menu trình duyệt → “Cài đặt ứng dụng” / “Cài thành ứng dụng”.',
      'This browser cannot install directly yet. Use the browser menu → “Install app”.'), 'info');
  }
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-action="install"]') : null;
    if (btn) handleInstallClick();
  });
  /* ---------------- 2. Đăng ký Service Worker ---------------- */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return; // mở trực tiếp bằng file:// thì không đăng ký
    navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
      // Có bản mới đang chờ → kích hoạt rồi nạp lại một lần cho đồng bộ
      if (reg.waiting) reg.waiting.postMessage('skip-waiting');
      reg.addEventListener('updatefound', function () {
        var sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', function () {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            sw.postMessage('skip-waiting');
          }
        });
      });
    }).catch(function () { /* offline / bị chặn: bỏ qua */ });
    // Chỉ tự tải lại khi ĐANG có bản cũ điều khiển và vừa được thay bằng bản mới.
    // Lần cài đặt đầu tiên cũng bắn "controllerchange" — nếu tải lại lúc đó sẽ làm trang
    // vừa mở bị nạp lại giữa chừng (đã từng gây lỗi khó hiểu ở lần chạy đầu).
    var hadController = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloaded) return;
      reloaded = true;
      if (document.visibilityState === 'visible') location.reload();
    });
  }
  /* ---------------- 3. Báo khi mất / có mạng ---------------- */
  window.addEventListener('offline', function () {
    say(t('Mất kết nối mạng — UniSpace vẫn dùng được, dữ liệu không bị ảnh hưởng.',
      'You are offline — UniSpace keeps working, your data is safe.'), 'info');
  });
  window.addEventListener('online', function () {
    say(t('Đã có mạng trở lại.', 'You are back online.'), 'info');
  });
  function init() {
    registerServiceWorker();
    if (isStandalone()) showInstallButtons(false);
    else if (isIos() && isSafari()) showInstallButtons(true);
    // iOS/Safari không phát sự kiện beforeinstallprompt nên phải tự hiện nút hướng dẫn
  }
  if (document.readyState === 'complete') init();
  else window.addEventListener('load', init);
  window.UniPWA = {
    install: handleInstallClick,
    isStandalone: isStandalone,
    canPrompt: function () { return !!deferredPrompt; }
  };
})();
