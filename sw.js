/* Service Worker — danh sách tệp nạp sẵn nằm trong SHELL bên dưới.
 * Chiến lược:
 *   - Có mạng  : network-first → luôn lấy bản mới nhất (không bị "kẹt" ở tệp cũ khi đang phát triển)
 *   - Không mạng: trả bản trong cache; trang lạ → offline.html
 *   - Mọi phản hồi 200 cùng origin đều được lưu lại để lần sau dùng offline
 */
const VERSION = "2026-12-29.2";
const CACHE = "uniup-" + VERSION;
const OFFLINE_URL = "./offline.html";
const SHELL = [
  "./assets/avatar.webp",
  "./assets/ref-google-calendar.png",
  "./assets/ref-money-plus.png",
  "./css/backup.css",
  "./css/expense.css",
  "./css/fonts.css",
  "./css/index.css",
  "./css/lien_he.css",
  "./css/mono.css",
  "./css/offline.css",
  "./css/responsive.css",
  "./css/schedule.css",
  "./css/themes.css",
  "./css/transition.css",
  "./expense.html",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./index.html",
  "./js/backup.js",
  "./js/chatbot.js",
  "./js/contact.js",
  "./js/email-config.js",
  "./js/excel.js",
  "./js/expense.js",
  "./js/i18n.js",
  "./js/lazy-libs.js",
  "./js/main.js",
  "./js/pwa.js",
  "./js/reminder.js",
  "./js/role.js",
  "./js/schedule.js",
  "./js/storage.js",
  "./js/theme.js",
  "./js/transition.js",
  "./lien_he.html",
  "./offline.html",
  "./schedule.html",
  "./vendor/chart.umd.min.js",
  "./vendor/email.min.js",
  "./vendor/fonts/bvp-400-latin.woff2",
  "./vendor/fonts/bvp-400-viet.woff2",
  "./vendor/fonts/bvp-500-latin.woff2",
  "./vendor/fonts/bvp-500-viet.woff2",
  "./vendor/fonts/bvp-600-latin.woff2",
  "./vendor/fonts/bvp-600-viet.woff2",
  "./vendor/fonts/bvp-700-latin.woff2",
  "./vendor/fonts/bvp-700-viet.woff2",
  "./vendor/xlsx.full.min.js"
];
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Nạp sẵn từng tệp; tệp nào lỗi thì bỏ qua để lần cài đặt không hỏng toàn bộ
    await Promise.all(SHELL.map((url) =>
      fetch(new Request(url, { cache: "reload" }))
        .then((res) => (res && res.ok ? cache.put(url, res) : null))
        .catch(() => null)
    ));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
  });
}
async function offlineResponse(req, cache) {
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  if (req.mode === "navigate") {
    const page = await cache.match(OFFLINE_URL);
    if (page) return page;
  }
  return new Response("", { status: 504, statusText: "Offline" });
}
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API bên thứ ba: để trình duyệt tự xử lý
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await withTimeout(fetch(req), req.mode === "navigate" ? 4000 : 8000);
      if (res && res.ok) {
        cache.put(req, res.clone());
        return res;
      }
      // 404/500 khi đang có mạng: với điều hướng trang thì đưa về trang offline thân thiện
      if (req.mode === "navigate") {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        const page = await cache.match(OFFLINE_URL);
        if (res && res.status === 404 && page) return page;
      }
      return res;
    } catch (e) {
      return offlineResponse(req, cache);
    }
  })());
});
self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});
