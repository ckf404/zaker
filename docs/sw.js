/* ذاكر — service worker
   - التنقل (الصفحات): من الشبكة الأول، ولو مفيش نت نرجّع آخر نسخة محفوظة.
   - الأيقونات والمانيفست: من الكاش فورًا.
   - PDF وأي ملف تاني: بيمر على الشبكة زي ما هو (الملازم بتتخزن في IndexedDB).
*/
var CACHE = 'zaker-v4';
var PAGES = ['./', './index.html', './prep-history.html', './prep-ar.html', './library.html', './customer.html', './customers.html'];
var STATIC = ['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
              './assets/dash.css', './assets/store.js', './assets/pack.js', './assets/pdf.js', './assets/stamp.js',
              './assets/customer.js', './assets/customers.js'];

function rel(p) { return new URL(p, self.registration.scope).pathname; }
var PAGE_PATHS = PAGES.map(rel);
var STATIC_PATHS = STATIC.map(rel);

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(PAGES.concat(STATIC).map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var path = url.pathname;

  if (req.mode === 'navigate' || PAGE_PATHS.indexOf(path) >= 0) {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match(rel('./index.html')) || Response.error();
        });
      })
    );
    return;
  }

  if (STATIC_PATHS.indexOf(path) >= 0) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        return res;
      });
    }));
  }
});
