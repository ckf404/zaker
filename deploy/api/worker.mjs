// zaker-api — مزامنة عملاء «ذاكر» بين الموبايل واللاب.
//
// التخزين: KV namespace اسمه ZAKER_KV، ملف JSON واحد تحت المفتاح "store".
// السر: ZAKER_PASS (باسورد واحد). الدخول بيرجع توكن ثابت مشتق من الباسورد (HMAC)،
// فمفيش قراءة KV لكل طلب — قراءة واحدة بس لما بنجيب البيانات.
//
// المسارات:
//   GET  /api/health            → {ok:true}
//   POST /api/login  {password} → {token}
//   GET  /api/store             → {rev, updatedAt, customers:[...]}
//   PUT  /api/store  {customers}→ يدمج ويحفظ ويرجع النسخة المدموجة
//
// الدمج: لكل عميل الأحدث (updatedAt) بيكسب، والطلبات بتتحد (union) بالـid عشان
// ما يضيعش طلب اتضاف من جهاز تاني.

const STORE_KEY = 'store';
const SESSION_LABEL = 'zaker-session-v1';
const MAX_BODY = 2 * 1024 * 1024;
const ALLOWED_ORIGINS = [
  'https://ckf404.github.io',
  'http://localhost:8781',
  'http://127.0.0.1:8781',
  'http://localhost:8777',
  'http://127.0.0.1:8777',
];

function originAllowed(origin) {
  if (!origin) return '';
  if (ALLOWED_ORIGINS.indexOf(origin) >= 0) return origin;
  // أي بورت على localhost للتجربة المحلية
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return origin;
  return '';
}

function corsHeaders(origin) {
  const h = {
    'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign(
      { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      corsHeaders(origin)
    ),
  });
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacHex(secret, msg) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function tokenFor(pass) {
  return hmacHex(pass, SESSION_LABEL);
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function mergeOrders(a, b) {
  const byId = new Map();
  const add = (o) => {
    if (!o || typeof o !== 'object') return;
    const id = String(o.id || '');
    if (!id) return;
    const prev = byId.get(id);
    if (!prev) return byId.set(id, o);
    // لو واحد اتجهّز وواحد لأ، ناخد المتجهّز؛ غير كده الأحدث إضافةً
    const score = (x) => (x.generatedAt ? 2 : 0) + num(x.addedAt) / 1e15;
    byId.set(id, score(o) >= score(prev) ? o : prev);
  };
  (Array.isArray(a) ? a : []).forEach(add);
  (Array.isArray(b) ? b : []).forEach(add);
  return [...byId.values()].sort((x, y) => num(x.addedAt) - num(y.addedAt));
}

function mergeDeletes(a, b) {
  const out = {};
  const add = (m) => {
    if (!m || typeof m !== 'object') return;
    Object.keys(m).forEach((k) => {
      const t = num(m[k]);
      if (!k || !t) return;
      if (!out[k] || t > out[k]) out[k] = t;
    });
  };
  add(a);
  add(b);
  return out;
}

function dropDeleted(orders, deletes) {
  return orders.filter((o) => {
    const t = num(deletes[o.id]);
    return !t || t < num(o.addedAt);
  });
}

function cleanDeletes(m) {
  const out = {};
  if (!m || typeof m !== 'object') return out;
  Object.keys(m).slice(0, 400).forEach((k) => {
    const t = num(m[k]);
    if (k && t) out[String(k).slice(0, 60)] = t;
  });
  return out;
}

function mergeCustomer(x, y) {
  const newer = num(y.updatedAt) > num(x.updatedAt) ? y : x;
  const older = newer === x ? y : x;
  const out = {
    id: newer.id,
    name: newer.name != null ? newer.name : older.name,
    phone: newer.phone != null ? newer.phone : older.phone,
    note: newer.note != null ? newer.note : older.note,
    createdAt: Math.min(num(x.createdAt) || Infinity, num(y.createdAt) || Infinity) || num(newer.createdAt),
    updatedAt: Math.max(num(x.updatedAt), num(y.updatedAt)),
    orderDeletes: mergeDeletes(x.orderDeletes, y.orderDeletes),
    orders: dropDeleted(mergeOrders(x.orders, y.orders), mergeDeletes(x.orderDeletes, y.orderDeletes)),
    // اختيار «الملازم الجاهزة» بيتحفظ مع العميل، والأحدث هو اللي يكسب
    library: (newer.library != null ? newer.library : older.library) || [],
  };
  const del = [x.deletedAt, y.deletedAt].filter(Boolean).sort().pop();
  if (del) {
    out.deletedAt = del;
    // الحذف بيكسب إلا لو الجهاز التاني عدّل العميل بعد الحذف بأكتر من ثانية
    // (بنسامح بثانية عشان ترتيب Date.now() مقابل ISO string)
    if (Date.parse(del) + 1000 >= num(older.updatedAt)) out.deleted = true;
  }
  return out;
}

function mergeStores(local, remote) {
  const byId = new Map();
  const put = (c) => {
    if (!c || !c.id) return;
    const prev = byId.get(String(c.id));
    byId.set(String(c.id), prev ? mergeCustomer(prev, c) : c);
  };
  (Array.isArray(local) ? local : []).forEach(put);
  (Array.isArray(remote) ? remote : []).forEach(put);
  const customers = [...byId.values()];
  // نحتفظ بالحذف ٩٠ يوم بس عشان الملف ما يكبرش
  const cutoff = Date.now() - 90 * 86400000;
  return customers.filter((c) => !c.deletedAt || Date.parse(c.deletedAt) > cutoff);
}

function cleanCustomers(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((c) => c && typeof c === 'object' && c.id)
    .slice(0, 2000)
    .map((c) => ({
      id: String(c.id),
      name: String(c.name || '').slice(0, 120),
      phone: String(c.phone || '').slice(0, 40),
      note: String(c.note || '').slice(0, 400),
      createdAt: num(c.createdAt) || Date.now(),
      updatedAt: num(c.updatedAt) || Date.now(),
      deletedAt: c.deletedAt ? String(c.deletedAt).slice(0, 40) : undefined,
      deleted: c.deleted ? true : undefined,
      orderDeletes: cleanDeletes(c.orderDeletes),
      library: (Array.isArray(c.library) ? c.library : [])
        .slice(0, 60)
        .map((x) => String(x || '').slice(0, 40))
        .filter(Boolean),
      orders: (Array.isArray(c.orders) ? c.orders : []).slice(0, 200).map((o) => ({
        wmSig: o.wmSig ? String(o.wmSig).slice(0, 240) : undefined,
        id: String(o.id || ''),
        packId: String(o.packId || '').slice(0, 60),
        chapter: String(o.chapter || '').slice(0, 60),
        chapterTitle: String(o.chapterTitle || '').slice(0, 160),
        libraryId: String(o.libraryId || '').slice(0, 40),
        grade: String(o.grade || '').slice(0, 120),
        subject: String(o.subject || '').slice(0, 120),
        term: String(o.term || '').slice(0, 20),
        note: String(o.note || '').slice(0, 300),
        addedAt: num(o.addedAt) || Date.now(),
        generatedAt: num(o.generatedAt) || null,
      })),
    }));
}

async function readStore(env) {
  const raw = await env.ZAKER_KV.get(STORE_KEY, 'json');
  if (!raw || !Array.isArray(raw.customers)) return { rev: 0, updatedAt: 0, customers: [] };
  return raw;
}

async function writeStore(env, store) {
  await env.ZAKER_KV.put(STORE_KEY, JSON.stringify(store));
  return store;
}

export default {
  async fetch(request, env) {
    const origin = originAllowed(request.headers.get('Origin') || '');
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (path === '/' || path === '/api/health') {
      return json({ ok: true, service: 'zaker-api' }, 200, origin);
    }

    if (!env.ZAKER_PASS) {
      return json({ ok: false, error: 'not_configured' }, 503, origin);
    }

    if (path === '/api/login' && request.method === 'POST') {
      let body = null;
      try {
        body = await request.json();
      } catch (e) {
        return json({ ok: false, error: 'bad_json' }, 400, origin);
      }
      const pass = String((body && body.password) || '');
      if (!safeEqual(pass, env.ZAKER_PASS)) {
        await new Promise((r) => setTimeout(r, 350));
        return json({ ok: false, error: 'bad_password' }, 401, origin);
      }
      return json({ ok: true, token: await tokenFor(env.ZAKER_PASS) }, 200, origin);
    }

    /* صورة العلامة المائية: بتتحفظ في KV وقت طلب الـPDF، والـprint.html
       بيجيبها من هنا. المفتاح عشوائي وبينتهي بعد ساعة. */
    if (path === '/api/wmimg' && request.method === 'GET') {
      const id = (url.searchParams.get('id') || '').replace(/[^a-zA-Z0-9]/g, '');
      if (!id) return json({ ok: false, error: 'bad_id' }, 400, origin);
      let v = null;
      try {
        v = await env.ZAKER_KV.get('wmimg:' + id);
      } catch (e) {
        v = null;
      }
      if (!v) return json({ ok: false, error: 'not_found' }, 404, origin);
      const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(v);
      if (!m) return json({ ok: false, error: 'bad_image' }, 400, origin);
      const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
      return new Response(bytes, {
        status: 200,
        headers: { ...corsHeaders(origin), 'Content-Type': m[1], 'Cache-Control': 'public, max-age=3600' },
      });
    }

    // باقي المسارات محتاجة توكن
    const auth = request.headers.get('Authorization') || '';
    const got = auth.replace(/^Bearer\s+/i, '').trim();
    const want = await tokenFor(env.ZAKER_PASS);
    if (!safeEqual(got, want)) {
      return json({ ok: false, error: 'unauthorized' }, 401, origin);
    }

    if (path === '/api/store' && request.method === 'GET') {
      const store = await readStore(env);
      return json({ ok: true, rev: num(store.rev), updatedAt: num(store.updatedAt), customers: store.customers || [] }, 200, origin);
    }

    if (path === '/api/store' && request.method === 'PUT') {
      const len = Number(request.headers.get('Content-Length') || 0);
      if (len > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413, origin);
      let body = null;
      try {
        body = await request.json();
      } catch (e) {
        return json({ ok: false, error: 'bad_json' }, 400, origin);
      }
      const incoming = cleanCustomers(body && body.customers);
      const current = await readStore(env);
      const merged = mergeStores(incoming, current.customers || []);
      const next = { rev: num(current.rev) + 1, updatedAt: Date.now(), customers: merged };
      await writeStore(env, next);
      return json({ ok: true, rev: next.rev, updatedAt: next.updatedAt, customers: merged }, 200, origin);
    }


    /* بناء PDF على السيرفر (Browser Rendering). لو مش متظبط أو فشل،
       المتصفح بيكمّل على الجهاز — السيرفر مش أساسي. */
    if (path === '/api/pdf' && request.method === 'POST') {
      if (!env.CF_ACCOUNT_ID || !env.CF_API_TOKEN) {
        return json({ ok: false, error: 'not_configured' }, 503, origin);
      }
      let body = null;
      try {
        body = await request.json();
      } catch (e) {
        return json({ ok: false, error: 'bad_json' }, 400, origin);
      }
      const b = body || {};
      const packId = String(b.packId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
      if (!packId) return json({ ok: false, error: 'bad_pack' }, 400, origin);
      const u = new URL('https://ckf404.github.io/zaker/print.html');
      u.searchParams.set('pack', packId);
      /* كسر كاش: متصفح Browser Rendering بيكاش صفحة الطباعة، فلازم رابط جديد كل مرة */
      u.searchParams.set('z', String(Date.now()));
      const set = (k, v, max) => { if (v != null && v !== '') u.searchParams.set(k, String(v).slice(0, max || 60)); };
      set('chapter', b.chapter, 40);
      set('t', b.teacher, 90);
      /* العلامة المائية بتيجي من الخانة اللي في صفحة العميل، وممكن تكون فاضية
         (يعني مفيش علامة) — فبنبعتها زي ما هي ومش بنرجع لاسم المدرس. */
      if (typeof b.wmText === 'string') u.searchParams.set('w', b.wmText.slice(0, 90));
      else set('w', b.teacher, 90);
      set('p', b.phone, 30);
      set('a', b.wmAngle, 10);
      set('s', b.wmSize, 10);
      set('o', b.wmOpacity, 10);
      set('st', b.wmStyle, 20);
      set('rp', b.wmRepeat, 20);
      set('c', b.wmCols, 4);
      set('rw', b.wmRows, 4);
      set('pos', b.wmPos, 10);
      if (b.wmWithText === false) set('wt', '0', 2);
      const wmImg = typeof b.wmImage === 'string' ? b.wmImage : '';
      if (/^data:image\//.test(wmImg) && wmImg.length < 3000000 && env.ZAKER_KV) {
        const imgId = [...crypto.getRandomValues(new Uint8Array(12))]
          .map((x) => x.toString(16).padStart(2, '0'))
          .join('');
        try {
          await env.ZAKER_KV.put('wmimg:' + imgId, wmImg, { expirationTtl: 3600 });
          set('img', imgId, 40);
        } catch (e) {}
      }
      let br = null;
      try {
        br = await fetch(
          'https://api.cloudflare.com/client/v4/accounts/' + env.CF_ACCOUNT_ID + '/browser-rendering/pdf',
          {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + env.CF_API_TOKEN,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              url: u.toString(),
              pdfOptions: { printBackground: true, preferCSSPageSize: true },
              gotoOptions: { waitUntil: 'networkidle0', timeout: 45000 },
            }),
          }
        );
      } catch (e) {
        return json({ ok: false, error: 'render_unreachable' }, 502, origin);
      }
      if (!br.ok) {
        let detail = '';
        try {
          detail = (await br.text()).slice(0, 200);
        } catch (e) {}
        return json({ ok: false, error: 'render_failed', status: br.status, detail }, 502, origin);
      }
      const buf = await br.arrayBuffer();
      return new Response(buf, {
        status: 200,
        headers: { ...corsHeaders(origin), 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' },
      });
    }

    return json({ ok: false, error: 'not_found' }, 404, origin);
  },
};

// للاختبارات
export { mergeStores, mergeCustomer, mergeOrders, cleanCustomers, safeEqual };
