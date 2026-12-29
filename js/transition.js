/* ==========================================================================
   UniANI(2) — Điều hướng TRƯỢT DỌC, tối ưu độ mượt (transition.js)
   --------------------------------------------------------------------------
   - Bấm lại đúng danh mục/trang đang mở: KHÔNG tải lại trang (hết "nháy").
   - Chuyển sang trang khác: nội dung trượt dọc ra/vào, điều hướng diễn ra
     NGAY (chỉ đợi 2 khung hình) nên bấm là thấy phản hồi, không bị "lag".
   - Chuyển tab trong trang: panel trượt ngang theo thứ tự danh mục.
   - Bấm lại tab đang mở: chỉ rung nhẹ, không render lại (biểu đồ không chớp).
   Tôn trọng prefers-reduced-motion.
   ========================================================================== */
(function () {
  'use strict';
  var NAV_KEY = 'unia_nav_pending';   // cờ bàn giao giữa hai trang
  var DIR_KEY = 'unia_nav_dir';       // hướng điều hướng: 'next' | 'prev'
  var EXIT_FRAMES = 2;                // chỉ đợi 2 khung hình (~33ms) rồi đi ngay
  var EXIT_FALLBACK_MS = 130;         // dự phòng khi tab bị ẩn (rAF không chạy)
  var PAGE_ORDER = ['index.html', 'expense.html', 'schedule.html', 'lien_he.html'];
  var html = document.documentElement;
  var pendingPanelAnim = false;
  var pendingPanelDir = 'next';
  function reduceMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  /* ---------------------------------------------------------------- tiện ích */
  function reflow(el) {
    // Ép trình duyệt tính lại style để animation chạy lại từ đầu
    return el.offsetWidth;
  }
  function pulse(el, cls) {
    if (!el || reduceMotion()) return;
    var name = cls || 'unia-pulse';
    el.classList.remove(name);
    reflow(el);
    el.classList.add(name);
    el.addEventListener('animationend', function handler() {
      el.classList.remove(name);
      el.removeEventListener('animationend', handler);
    });
  }
  function setFlag(on) {
    try {
      if (on) sessionStorage.setItem(NAV_KEY, '1');
      else sessionStorage.removeItem(NAV_KEY);
    } catch (e) { /* chế độ riêng tư: bỏ qua */ }
  }
  function pageName(url) {
    var parts = (url || window.location.pathname).split('/');
    return (parts[parts.length - 1] || 'index.html').toLowerCase();
  }
  // Hướng đi: đi theo thứ tự menu là 'next', ngược lại là 'prev'
  function directionOf(targetHref) {
    var from = PAGE_ORDER.indexOf(pageName());
    var to = PAGE_ORDER.indexOf(pageName(new URL(targetHref, window.location.href).pathname));
    if (from === -1 || to === -1 || from === to) return 'next';
    return to > from ? 'next' : 'prev';
  }
  function isSamePage(url) {
    return url.origin === window.location.origin &&
      url.pathname === window.location.pathname &&
      url.search === window.location.search;
  }
  /* --------------------------------------------------- điều hướng sang trang */
  function navigateTo(href) {
    if (reduceMotion()) {
      window.location.assign(href);
      return;
    }
    var dir = directionOf(href);
    try { sessionStorage.setItem(DIR_KEY, dir); } catch (e) {}
    html.classList.add('unia-leaving');
    html.classList.add('unia-dir-' + dir);
    setFlag(true);
    var done = false;
    function go() {
      if (done) return;
      done = true;
      window.location.assign(href);
    }
    // Đi ngay sau 2 khung hình: animation rời trang kịp hiện ra mà không
    // cộng thêm độ trễ chờ đáng kể nào cho người dùng.
    var frame = 0;
    function tick() {
      frame++;
      if (frame >= EXIT_FRAMES) { go(); return; }
      window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);
    window.setTimeout(go, EXIT_FALLBACK_MS);
  }
  /* ------------------------------------- đổi hash trong trang, không tải lại */
  function applyHash(hash) {
    var next = hash || (window.location.pathname + window.location.search);
    try {
      window.history.pushState(null, '', next);
    } catch (e) {
      window.location.hash = hash || '';
    }
    // Các trang (expense.js) lắng nghe hashchange để mở đúng tab
    try {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (e) {
      window.dispatchEvent(new Event('hashchange'));
    }
  }
  /* ------------------------------------------- bắt sự kiện bấm liên kết nội bộ */
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest ? event.target.closest('a[href]') : null;
    if (!link) return;
    if (link.hasAttribute('download') || link.hasAttribute('data-no-transition')) return;
    if (link.target && link.target !== '_self') return;
    var raw = link.getAttribute('href');
    if (!raw || raw.indexOf('javascript:') === 0 || raw.indexOf('mailto:') === 0 || raw.indexOf('tel:') === 0) return;
    var url;
    try {
      url = new URL(raw, window.location.href);
    } catch (e) {
      return;
    }
    if (url.origin !== window.location.origin) return;   // link ngoài: để mặc định
    /* ---- Trang khác: chuyển động rồi mới đi ---- */
    if (!isSamePage(url)) {
      event.preventDefault();
      navigateTo(url.href);
      return;
    }
    /* ---- Cùng trang: tuyệt đối không tải lại ---- */
    event.preventDefault();
    if (url.hash && url.hash !== window.location.hash) {
      // Đi tới một mục/tab khác trong cùng trang
      applyHash(url.hash);
      pulse(link);
      window.setTimeout(function () {
        animateActivePanels('next');
        var id = decodeURIComponent(url.hash.slice(1));
        var target = document.getElementById(id) || document.getElementById('panel-' + id);
        if (target && target.scrollIntoView) {
          target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
        }
      }, 40);
      return;
    }
    if (!url.hash && window.location.hash) {
      // Bỏ hash: trở lại trạng thái mặc định của trang, không tải lại
      applyHash('');
      pulse(link);
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      return;
    }
    // Bấm lại đúng danh mục đang mở: chỉ phản hồi nhẹ + cuộn lên đầu
    pulse(link);
    if (window.scrollY > 8) {
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  }, false);
  /* --------------------------------------------- tab / chế độ xem trong trang */
  var TAB_SELECTOR = '.tab-btn[data-tab], #viewSwitch button[data-view], .tab-btn[data-cattype]';
  function siblingButtons(btn) {
    var parent = btn.parentElement;
    if (!parent) return [];
    return Array.prototype.filter.call(parent.children, function (el) {
      return el.classList.contains('tab-btn') || el.hasAttribute('data-view');
    });
  }
  // Pha capture: chạy TRƯỚC handler của trang
  document.addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest(TAB_SELECTOR) : null;
    if (!btn) return;
    if (btn.classList.contains('active')) {
      // Đang mở đúng danh mục này: chặn render lại (nguồn gốc của hiện tượng nháy)
      event.preventDefault();
      if (btn.matches('[data-tab], [data-view]')) {
        event.stopPropagation();
        // Vẫn đóng menu avatar nếu đang mở (hành vi "bấm ra ngoài để đóng")
        var menu = document.getElementById('avatarMenu');
        if (menu && menu.classList.contains('open')) document.body.click();
      }
      pulse(btn, 'unia-tab-pulse');
      return;
    }
    if (btn.matches('[data-tab], [data-view]')) {
      pendingPanelAnim = true;
      var group = siblingButtons(btn);
      var targetIndex = group.indexOf(btn);
      var currentIndex = -1;
      group.forEach(function (el, i) { if (el.classList.contains('active')) currentIndex = i; });
      pendingPanelDir = (targetIndex >= currentIndex) ? 'next' : 'prev';
    }
  }, true);
  function animateActivePanels(dir) {
    if (reduceMotion()) return;
    var direction = dir === 'prev' ? 'prev' : 'next';
    var panels = document.querySelectorAll('.tab-panel.active, .cal-view.active');
    Array.prototype.forEach.call(panels, function (panel) {
      panel.classList.remove('unia-panel-next', 'unia-panel-prev');
      reflow(panel);
      panel.classList.add('unia-panel-' + direction);
      panel.addEventListener('animationend', function handler(ev) {
        if (ev.target !== panel) return;
        panel.classList.remove('unia-panel-next', 'unia-panel-prev');
        panel.removeEventListener('animationend', handler);
      });
    });
  }
  // Pha bubble: chạy SAU handler của trang (panel đã được bật/tắt xong)
  document.addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest(TAB_SELECTOR) : null;
    if (!btn || !pendingPanelAnim) {
      pendingPanelAnim = false;
      return;
    }
    pendingPanelAnim = false;
    var dir = pendingPanelDir;
    window.requestAnimationFrame(function () { animateActivePanels(dir); });
  }, false);
  /* ------------------------- cuộn tới mục được trỏ bởi hash khi mới vào trang */
  function revealHashTarget() {
    var hash = window.location.hash;
    if (!hash || hash.length < 2) return;
    var id;
    try { id = decodeURIComponent(hash.slice(1)); } catch (e) { return; }
    var el = document.getElementById(id);
    if (!el || !el.scrollIntoView) return;
    // Chỉ can thiệp khi trình duyệt chưa cuộn tới (mục được JS đổ nội dung sau khi tải)
    if (window.scrollY > 4) return;
    if (el.getBoundingClientRect().top > 8) el.scrollIntoView({ behavior: 'auto', block: 'start' });
  }
  window.addEventListener('load', function () {
    window.setTimeout(revealHashTarget, 300);
  });
  /* --------------------------------- nạp trước các trang còn lại khi rảnh rỗi */
  function prefetchOtherPages() {
    if (!document.createElement) return;
    var here = pageName();
    PAGE_ORDER.forEach(function (name) {
      if (name === here) return;
      if (document.querySelector('link[rel="prefetch"][href="' + name + '"]')) return;
      var link = document.createElement('link');
      link.rel = 'prefetch';
      link.as = 'document';
      link.href = name;
      document.head.appendChild(link);
    });
  }
  function schedulePrefetch() {
    if (window.requestIdleCallback) window.requestIdleCallback(prefetchOtherPages, { timeout: 2500 });
    else window.setTimeout(prefetchOtherPages, 1200);
  }
  window.addEventListener('load', schedulePrefetch);
  /* ---------------------------------------- dọn dẹp khi quay lại / bfcache */
  function clearLeaving() {
    html.classList.remove('unia-leaving');
    // Chỉ gỡ hướng đi khi không còn animation vào trang đang chạy
    if (!html.classList.contains('unia-enter')) {
      html.classList.remove('unia-dir-next', 'unia-dir-prev');
    }
  }
  window.addEventListener('pageshow', clearLeaving);
  window.addEventListener('popstate', clearLeaving);
  // Nếu vì lý do nào đó việc rời trang không xảy ra, gỡ trạng thái sau 1,2 giây
  window.addEventListener('pageshow', function () {
    window.setTimeout(function () {
      if (html.classList.contains('unia-leaving')) {
        setFlag(false);
        clearLeaving();
      }
    }, 1200);
  });
  /* ------------------------------------------------------------- API công khai */
  window.UniTransition = {
    go: navigateTo,
    animatePanels: animateActivePanels,
    pulse: pulse,
    directionTo: directionOf
  };
})();
