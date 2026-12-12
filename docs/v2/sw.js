/* ذاكر — service worker لموقع البيع (v2)
   الهدف: الصفحة تفتح وتشتغل أوفلاين بشكل أساسي، وأي تحديث يظهر على طول.
   الاستراتيجية:
   - التنقل (فتح صفحة): من الشبكة الأول، ولو مفيش نت نرجّع index.html من الكاش.
   - ملفات ثابتة (css/js/صور/خطوط): من الكاش فورًا مع تحديث في الخلفية.
   - العينات (pdf) وملفات تانية: من الشبكة عادي، من غير كاش (حجمها كبير ومتغيّرة).
*/
var CACHE = 'zaker-v2-2';
var SHELL = [
  './',
  './index.html',
  './style.css',
  './fonts.css',
  './app.js',
  './promo.js',
  './data.js',
  './logo.svg',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function cacheable(url) {
  if (/version\.json$/.test(url.pathname)) { return false; }
  return /\.(css|js|json|svg|png|webp|jpg|jpeg|woff2?|ttf)$/i.test(url.pathname);
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') { return; }
  var url = new URL(req.url);
  if (url.origin !== location.origin) { return; }

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) {
          return r || new Response('<h1>مفيش نت</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        });
      })
    );
    return;
  }

  if (!cacheable(url)) { return; }

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
