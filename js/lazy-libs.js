/* Nạp thư viện nặng đúng lúc cần.
 * SheetJS nặng ~880 KB nhưng chỉ dùng khi xuất/nhập Excel, nên để tới lúc người dùng
 * bấm "Xuất Excel" / "Nhập file" mới nạp. Service Worker vẫn cache sẵn nên offline vẫn chạy.
 */
(function () {
  'use strict';
  function t(vi, en) {
    return (document.documentElement.lang || 'vi').toLowerCase().indexOf('en') === 0 ? en : vi;
  }
  var loaders = {};
  function inject(src) {
    if (!loaders[src]) {
      loaders[src] = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = function () { resolve(); };
        s.onerror = function () { reject(new Error('Failed to load ' + src)); }; // lỗi kỹ thuật, chỉ vào console
        document.head.appendChild(s);
      });
    }
    return loaders[src];
  }
  window.UniLibs = {
    /** Bảo đảm XLSX đã sẵn sàng; trả về Promise */
    ensureXLSX: function () {
      if (typeof window.XLSX !== 'undefined') return Promise.resolve();
      return inject('vendor/xlsx.full.min.js').catch(function (err) {
        if (window.toast) {
          window.toast(t('Không tải được thư viện Excel. Kiểm tra kết nối rồi thử lại.',
                         'Could not load the Excel library. Check your connection and try again.'), 'error');
        }
        throw err;
      });
    },
    isXLSXReady: function () { return typeof window.XLSX !== 'undefined'; },
    /** Gọi lại lúc rảnh (sau khi trang đã tương tác được) để bấm nút là có ngay */
    warmUp: function (src) {
      if (window.requestIdleCallback) window.requestIdleCallback(function () { inject(src).catch(function () {}); }, { timeout: 3000 });
      else setTimeout(function () { inject(src).catch(function () {}); }, 1200);
    }
  };
})();
