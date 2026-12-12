/* ذاكر — service worker لموقع التجهيز (library.html / customer.html)
   بيخدم صفحات التجهيز وملفاتها بس، وأي حاجة تانية (صفحات تانية، PDF، v2) بتمرّ على الشبكة زي ما هي.
   - التنقل: من الشبكة الأول، ولو مفيش نت نرجّع آخر نسخة محفوظة.
   - ملفات الصفحات (قايمة محددة): من الكاش فورًا مع تحديث في الخلفية.
*/
var CACHE = 'zaker-prep-1';
var PAGES = ['./library.html', './customer.html', './customers.html'];
var DATA = [
  './library/index.json',
  './content/index.json',
  './library/phy-details.json'
];
var ASSETS = [
  './assets/dash.css',
  './assets/store.js',
  './assets/pack.js',
  './assets/pdf.js',
  './assets/stamp.js',
  './assets/customer.js',
  './assets/customers.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

function rel(p) {
  return new URL(p, self.registration.scope).pathname;
}

var PAGE_PATHS = PAGES.map(rel);
var ASSET_PATHS = ASSETS.map(rel);
var DATA_PATHS = DATA.map(rel);

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(PAGES.concat(ASSETS, DATA).map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') { return; }
  var url = new URL(req.url);
  if (url.origin !== location.origin) { return; }
  if (url.pathname.indexOf('/v2/') === 0) { return; }   /* موقع البيع له الـservice worker بتاعه */

  var path = url.pathname;
  var isPage = PAGE_PATHS.indexOf(path) >= 0 || (req.mode === 'navigate' && /^\/(library|customer|customers)\.html$/.test(path));

  if (isPage) {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(path, copy); });
        return res;
      }).catch(function () {
        return caches.match(path).then(function (r) {
          return r || caches.match('./library.html');
        });
      })
    );
    return;
  }

  if (DATA_PATHS.indexOf(path) >= 0) {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(path, copy); });
        return res;
      }).catch(function () { return caches.match(path); })
    );
    return;
  }

  if (ASSET_PATHS.indexOf(path) >= 0) {
    e.respondWith(
      caches.match(path).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(path, copy); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      })
    );
  }
});
