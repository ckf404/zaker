// اختبار الـWorker بمخزن KV وهمي — node deploy/api/worker.test.mjs
import assert from 'node:assert/strict';
import worker, { mergeStores, safeEqual, cleanCustomers } from './worker.mjs';

function fakeKV() {
  const map = new Map();
  return {
    map,
    async get(k, type) {
      const v = map.get(k);
      if (v == null) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    async put(k, v) {
      map.set(k, v);
    },
  };
}

const env = { ZAKER_KV: fakeKV(), ZAKER_PASS: 'سري-123' };
const call = (path, opts = {}) => worker.fetch(new Request('https://x' + path, opts), env);

// 1) health
let r = await call('/api/health');
assert.equal(r.status, 200);
assert.equal((await r.json()).ok, true);

// 2) بدون توكن
r = await call('/api/store');
assert.equal(r.status, 401);

// 3) باسورد غلط
r = await call('/api/login', { method: 'POST', body: JSON.stringify({ password: 'غلط' }) });
assert.equal(r.status, 401);

// 4) باسورد صح → توكن
r = await call('/api/login', { method: 'POST', body: JSON.stringify({ password: 'سري-123' }) });
const { token } = await r.json();
assert.ok(token && token.length === 64, 'token must be 64 hex chars');

const H = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };

// 5) مخزن فاضي
r = await call('/api/store', { headers: H });
let store = await r.json();
assert.deepEqual(store.customers, []);
assert.equal(store.rev, 0);

// 6) إضافة عميل من «اللاب»
const c1 = { id: 'c1', name: 'مدرسة النور', phone: '01000000000', createdAt: 1000, updatedAt: 1000, orders: [{ id: 'o1', packId: 'sci-g4-t1', subject: 'العلوم', grade: 'رابعة', term: '1', addedAt: 1000, generatedAt: null }] };
r = await call('/api/store', { method: 'PUT', headers: H, body: JSON.stringify({ customers: [c1] }) });
store = await r.json();
assert.equal(store.customers.length, 1);
assert.equal(store.rev, 1);

// 7) «الموبايل» ضاف طلب تاني وعنده نسخة قديمة من نفس العميل
const fromPhone = { ...c1, orders: [...c1.orders, { id: 'o2', packId: 'sci-g4-t1', subject: 'الرياضيات', grade: 'رابعة', term: '1', addedAt: 2000, generatedAt: null }] };
r = await call('/api/store', { method: 'PUT', headers: H, body: JSON.stringify({ customers: [fromPhone] }) });
store = await r.json();
assert.equal(store.customers[0].orders.length, 2, 'الطلبات بتتحد مش بتتبدل');

// 8) اللاب عدّل الاسم بعد كده (updatedAt أحدث) → الاسم الجديد يكسب والطلبات تفضل
const renamed = { ...fromPhone, name: 'مدرسة النور والأمل', updatedAt: 5000, orders: fromPhone.orders };
r = await call('/api/store', { method: 'PUT', headers: H, body: JSON.stringify({ customers: [renamed] }) });
store = await r.json();
assert.equal(store.customers[0].name, 'مدرسة النور والأمل');
assert.equal(store.customers[0].orders.length, 2);

// 9) جهاز قديم رفع نسخة قديمة (updatedAt أقدم) ما يمسحش الاسم الجديد
const stale = { ...c1, name: 'اسم قديم', updatedAt: 1000 };
r = await call('/api/store', { method: 'PUT', headers: H, body: JSON.stringify({ customers: [stale] }) });
store = await r.json();
assert.equal(store.customers[0].name, 'مدرسة النور والأمل', 'النسخة القديمة ما تكسبش');

// 10) الحذف
const del = { ...store.customers[0], deleted: true, deletedAt: new Date().toISOString(), updatedAt: Date.now() };
r = await call('/api/store', { method: 'PUT', headers: H, body: JSON.stringify({ customers: [del] }) });
store = await r.json();
assert.equal(store.customers.length, 1, 'الحذف بيتم بس بيحتفظ بالعلامة');
assert.equal(store.customers[0].deleted, true);

// 11) الدمج المباشر: الأحدث يكسب
const merged = mergeStores([{ id: 'a', name: 'x', updatedAt: 1, orders: [] }], [{ id: 'a', name: 'y', updatedAt: 2, orders: [] }]);
assert.equal(merged[0].name, 'y');

// 12) مقارنة آمنة
assert.equal(safeEqual('abc', 'abc'), true);
assert.equal(safeEqual('abc', 'abd'), false);
assert.equal(safeEqual('abc', 'ab'), false);

// 13) حجم كبير مرفوض
r = await call('/api/store', { method: 'PUT', headers: { ...H, 'Content-Length': String(5 * 1024 * 1024) }, body: '{}' });
assert.equal(r.status, 413);

// 14) مسار مش موجود
r = await call('/api/nope', { headers: H });
assert.equal(r.status, 404);

// 15) CORS للأصل المنشور
r = await worker.fetch(new Request('https://x/api/health', { headers: { Origin: 'https://ckf404.github.io' } }), env);
assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://ckf404.github.io');
r = await worker.fetch(new Request('https://x/api/health', { headers: { Origin: 'https://evil.example' } }), env);
assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);

// 16) حذف الطلب بيوصل للسيرفر ومابيرجعش من الأجهزة التانية
const delStore = mergeStores(
  [{ id: 'a', updatedAt: 5, orders: [{ id: 'o1', addedAt: 1000 }], orderDeletes: { o1: 2000 } }],
  [{ id: 'a', updatedAt: 4, orders: [{ id: 'o1', addedAt: 1000 }] }]
);
assert.equal(delStore[0].orders.length, 0);
assert.equal(delStore[0].orderDeletes.o1, 2000);

// 17) لو الطلب اتضاف تاني بعد الحذف، يفضل موجود
const reAdd = mergeStores(
  [{ id: 'a', updatedAt: 6, orders: [{ id: 'o1', addedAt: 3000 }], orderDeletes: { o1: 2000 } }],
  [{ id: 'a', updatedAt: 4, orders: [{ id: 'o1', addedAt: 1000 }] }]
);
assert.equal(reAdd[0].orders.length, 1);
assert.equal(reAdd[0].orders[0].addedAt, 3000);

// 18) الحقول الجديدة بتعدي من التنظيف
const cleaned = cleanCustomers([{ id: 'a', orderDeletes: { o1: 2000 }, orders: [{ id: 'o1' }] }]);
assert.equal(cleaned[0].orderDeletes.o1, 2000);

console.log('كل الاختبارات نجحت (18)');

