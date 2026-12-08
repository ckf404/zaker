/* ذاكر — تخزين العملاء والطلبات.
   البيانات بتتزامن مع zaker-api (Cloudflare Worker + KV) عشان تبان على الموبايل واللاب.
   localStorage بيفضل كاش: الصفحة بتفتح فورًا من الكاش وبعدين تتزامن، ولو الشبكة وقعت
   بتفضل شغالة وتقول «مش متزامن»، وأول ما ترجع بتزامن.
   لو window.ZAKER_API فاضي، البرنامج بيشتغل محلي على الجهاز زي الأول. */
(function () {
  'use strict';

  var KEY = 'zaker.customers.v1';
  var WM_KEY = 'zaker.wm.v1';
  var TOKEN_KEY = 'zaker.token.v1';
  var API = (typeof window.ZAKER_API === 'string' ? window.ZAKER_API : '').replace(/\/+$/, '');

  var state = {
    customers: [],
    rev: 0,
    online: false,
    syncing: false,
    dirty: false,
    error: '',
    loaded: false
  };
  var listeners = [];
  var pushTimer = null;

  // الكاش بيتقرأ فورًا عشان الصفحات تلاقي البيانات قبل أي شبكة
  state.customers = readCache();

  /* ---------- كاش محلي ---------- */
  function readCache() {
    try {
      var raw = localStorage.getItem(KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || !Array.isArray(data.customers)) return [];
      return data.customers;
    } catch (e) {
      return [];
    }
  }

  function writeCache() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 2, customers: state.customers, cachedAt: Date.now() }));
    } catch (e) {}
  }

  /* ---------- حالة للواجهة ---------- */
  function status() {
    return {
      api: !!API,
      online: state.online,
      syncing: state.syncing,
      dirty: state.dirty,
      error: state.error,
      needLogin: !!API && !token()
    };
  }

  function notify() {
    var s = status();
    listeners.forEach(function (fn) {
      try { fn(s); } catch (e) {}
    });
  }

  function onChange(fn) {
    listeners.push(fn);
    fn(status());
  }

  /* ---------- توكن ---------- */
  function token() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  function setToken(t) {
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }

  /* ---------- دمج (نفس قواعد السيرفر) ---------- */
  function num(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  function mergeOrders(a, b) {
    var byId = {};
    var order = [];
    function add(o) {
      if (!o || typeof o !== 'object' || !o.id) return;
      if (!byId[o.id]) { byId[o.id] = o; order.push(o.id); return; }
      var prev = byId[o.id];
      var score = function (x) { return (x.generatedAt ? 2 : 0) + num(x.addedAt) / 1e15; };
      byId[o.id] = score(o) >= score(prev) ? o : prev;
    }
    (a || []).forEach(add);
    (b || []).forEach(add);
    return order
      .map(function (id) { return byId[id]; })
      .sort(function (x, y) { return num(x.addedAt) - num(y.addedAt); });
  }

  function mergeDeletes(a, b) {
    var out = {};
    function add(m) {
      if (!m || typeof m !== 'object') return;
      Object.keys(m).forEach(function (k) {
        var t = num(m[k]);
        if (!k || !t) return;
        if (!out[k] || t > out[k]) out[k] = t;
      });
    }
    add(a); add(b);
    return out;
  }

  function mergeCustomer(x, y) {
    var newer = num(y.updatedAt) > num(x.updatedAt) ? y : x;
    var older = newer === x ? y : x;
    var out = {
      id: newer.id,
      name: newer.name != null ? newer.name : older.name,
      phone: newer.phone != null ? newer.phone : older.phone,
      note: newer.note != null ? newer.note : older.note,
      createdAt: Math.min(num(x.createdAt) || Infinity, num(y.createdAt) || Infinity) || num(newer.createdAt),
      updatedAt: Math.max(num(x.updatedAt), num(y.updatedAt)),
      library: (newer.library != null ? newer.library : older.library) || [],
      orderDeletes: mergeDeletes(x.orderDeletes, y.orderDeletes)
    };
    var dels = out.orderDeletes;
    out.orders = mergeOrders(x.orders, y.orders).filter(function (o) {
      var t = num(dels[o.id]);
      return !t || t < num(o.addedAt);
    });
    var del = [x.deletedAt, y.deletedAt].filter(Boolean).sort().pop();
    if (del) {
      out.deletedAt = del;
      if (Date.parse(del) + 1000 >= num(older.updatedAt)) out.deleted = true;
    }
    return out;
  }

  function mergeInto(localList, remoteList) {
    var byId = {};
    var ids = [];
    function put(c) {
      if (!c || !c.id) return;
      if (!byId[c.id]) { byId[c.id] = c; ids.push(c.id); return; }
      byId[c.id] = mergeCustomer(byId[c.id], c);
    }
    (localList || []).forEach(put);
    (remoteList || []).forEach(put);
    return ids.map(function (id) { return byId[id]; });
  }

  /* ---------- شبكة ---------- */
  function apiFetch(path, opts) {
    opts = opts || {};
    var headers = { 'Content-Type': 'application/json' };
    var t = token();
    if (t) headers.Authorization = 'Bearer ' + t;
    return fetch(API + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store'
    }).then(function (r) {
      if (r.status === 401) {
        setToken('');
        var e = new Error('unauthorized');
        e.auth = true;
        throw e;
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function login(password) {
    return fetch(API + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: password })
    }).then(function (r) {
      if (r.status === 401) throw new Error('الباسورد غلط');
      if (!r.ok) throw new Error('مش قادر أدخل دلوقتي (HTTP ' + r.status + ')');
      return r.json();
    }).then(function (data) {
      if (!data || !data.token) throw new Error('رد غير متوقع من السيرفر');
      setToken(data.token);
      return pull();
    }).then(function () {
      notify();
      return true;
    });
  }

  function logout() {
    setToken('');
    state.online = false;
    notify();
  }

  function pull() {
    return apiFetch('/api/store').then(function (data) {
      state.customers = mergeInto(state.customers, data.customers || []);
      state.rev = data.rev || 0;
      state.online = true;
      state.error = '';
      writeCache();
      notify();
      return state.customers;
    });
  }

  function push() {
    var body = { customers: state.customers };
    return apiFetch('/api/store', { method: 'PUT', body: body }).then(function (data) {
      state.customers = data.customers || state.customers;
      state.rev = data.rev || state.rev;
      state.online = true;
      state.dirty = false;
      state.error = '';
      writeCache();
      notify();
      return state.customers;
    });
  }

  function flush() {
    if (!API || !token() || state.syncing) return Promise.resolve(false);
    if (!state.dirty) return Promise.resolve(false);
    state.syncing = true;
    notify();
    return push()
      .catch(function (e) {
        state.online = false;
        state.error = e.auth ? 'الجلسة خلصت — سجّل دخول تاني' : 'مش متزامن: ' + e.message;
        return false;
      })
      .then(function (v) {
        state.syncing = false;
        notify();
        return v;
      });
  }

  function schedulePush() {
    writeCache();
    if (!API || !token()) { notify(); return; }
    state.dirty = true;
    notify();
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flush, 1200);
  }

  function refresh() {
    if (!API || !token()) return Promise.resolve(false);
    return pull().catch(function (e) {
      state.online = false;
      state.error = e.auth ? 'الجلسة خلصت — سجل دخول تاني' : 'مش قادر أحدّث: ' + e.message;
      notify();
      return false;
    });
  }

  function init() {
    state.customers = readCache();
    state.loaded = true;
    notify();
    if (!API || !token()) return Promise.resolve(status());
    return pull()
      .catch(function (e) {
        state.online = false;
        state.error = e.auth ? 'الجلسة خلصت' : 'مش متزامن: ' + e.message;
        notify();
      })
      .then(function () { return status(); });
  }

  /* ---------- عمليات على العملاء ---------- */
  function alive() {
    return state.customers.filter(function (c) { return !c.deleted && !c.deletedAt; });
  }

  function uid() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function touch(c) {
    c.updatedAt = Date.now();
    schedulePush();
    return c;
  }

  function list() {
    return alive().slice().sort(function (a, b) {
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
  }

  function get(id) {
    return alive().filter(function (c) { return c.id === id; })[0] || null;
  }

  function add(info) {
    var now = Date.now();
    var c = {
      id: uid(),
      name: (info.name || '').trim(),
      phone: (info.phone || '').trim(),
      note: (info.note || '').trim(),
      createdAt: now,
      updatedAt: now,
      orders: []
    };
    state.customers.push(c);
    schedulePush();
    return c;
  }

  function update(id, patch) {
    var c = get(id);
    if (!c) return null;
    ['name', 'phone', 'note'].forEach(function (k) {
      if (typeof patch[k] === 'string') c[k] = patch[k].trim();
    });
    return touch(c);
  }

  function remove(id) {
    var c = get(id);
    if (!c) return false;
    c.deleted = true;
    c.deletedAt = new Date().toISOString();
    c.updatedAt = Date.now();
    schedulePush();
    return true;
  }

  function addOrders(id, picks) {
    var c = get(id);
    if (!c) return null;
    var have = {};
    (c.orders || []).forEach(function (o) { have[o.packId + '|' + (o.chapter || '')] = true; });
    (picks || []).forEach(function (p) {
      if (!p || !p.packId) return;
      var key = p.packId + '|' + (p.chapter || '');
      if (have[key]) return;
      have[key] = true;
      c.orders.push({
        id: 'o' + Math.random().toString(36).slice(2, 8),
        packId: p.packId,
        chapter: p.chapter || '',
        chapterTitle: p.chapterTitle || '',
        libraryId: p.libraryId || '',
        grade: p.grade || '',
        subject: p.subject || '',
        term: p.term || '',
        note: p.note || '',
        addedAt: Date.now(),
        generatedAt: null
      });
    });
    return touch(c);
  }

  function removeOrder(id, orderId) {
    var c = get(id);
    if (!c) return null;
    c.orders = (c.orders || []).filter(function (o) { return o.id !== orderId; });
    c.orderDeletes = c.orderDeletes || {};
    c.orderDeletes[orderId] = Date.now();
    return touch(c);
  }

  function setLibrary(id, ids) {
    var c = get(id);
    if (!c) return null;
    c.library = (ids || []).filter(Boolean).slice(0, 40);
    return touch(c);
  }

  /* sig: بصمة إعدادات العلامة المائية وقت التجهيز — بنخزّنها مع الطلب عشان
     نعرف نعيد بناءه لوحده لو الإعدادات اتغيرت. */
  function markGenerated(id, orderId, sig) {
    var c = get(id);
    if (!c) return null;
    (c.orders || []).forEach(function (o) {
      if (o.id === orderId) {
        o.generatedAt = Date.now();
        if (sig) o.wmSig = String(sig);
      }
    });
    return touch(c);
  }

  /* رابط واتساب من رقم العميل: 01xxxxxxxxx → 20xxxxxxxxx (مصر) */
  function waLink(phone) {
    var d = String(phone || '').replace(/[^0-9]/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.charAt(0) === '0') d = '20' + d.slice(1);
    else if (d.length === 10 && d.charAt(0) === '1') d = '20' + d;
    if (d.length < 8) return '';
    return 'https://wa.me/' + d;
  }

  /* ---------- نسخة احتياطية ---------- */
  function exportJson() {
    return JSON.stringify({ v: 2, exportedAt: new Date().toISOString(), customers: alive() }, null, 2);
  }

  function importJson(text) {
    var data = JSON.parse(text);
    var incoming = Array.isArray(data) ? data : data.customers;
    if (!Array.isArray(incoming)) throw new Error('الملف مش نسخة احتياطية صحيحة');
    state.customers = mergeInto(state.customers, incoming);
    schedulePush();
    return alive().length;
  }

  /* ---------- العلامة المائية ---------- */
  function getWm() {
    var def = { angle: -18, size: 90, pos: 'center', image: '', withText: true, ascii: false, opacity: 7, style: 'solid', repeat: 'once', cols: 3, rows: 4 };
    try {
      var raw = localStorage.getItem(WM_KEY);
      if (!raw) return def;
      var o = JSON.parse(raw);
      return {
        angle: typeof o.angle === 'number' ? o.angle : def.angle,
        size: typeof o.size === 'number' ? o.size : def.size,
        pos: o.pos || def.pos,
        image: o.image || '',
        withText: o.withText === false ? false : true,
        ascii: !!o.ascii,
        opacity: typeof o.opacity === 'number' ? o.opacity : def.opacity,
        style: o.style || def.style,
        repeat: o.repeat === 'grid' ? 'grid' : 'once',
        cols: typeof o.cols === 'number' ? o.cols : def.cols,
        rows: typeof o.rows === 'number' ? o.rows : def.rows
      };
    } catch (e) {
      return def;
    }
  }

  function setWm(patch) {
    var cur = getWm();
    var next = {
      angle: typeof patch.angle === 'number' ? patch.angle : cur.angle,
      size: typeof patch.size === 'number' ? patch.size : cur.size,
      pos: patch.pos || cur.pos,
      image: typeof patch.image === 'string' ? patch.image : cur.image,
      withText: typeof patch.withText === 'boolean' ? patch.withText : cur.withText,
      ascii: typeof patch.ascii === 'boolean' ? patch.ascii : cur.ascii,
      opacity: typeof patch.opacity === 'number' ? patch.opacity : cur.opacity,
      style: patch.style || cur.style,
      repeat: patch.repeat === 'grid' ? 'grid' : (patch.repeat === 'once' ? 'once' : cur.repeat),
      cols: typeof patch.cols === 'number' ? patch.cols : cur.cols,
      rows: typeof patch.rows === 'number' ? patch.rows : cur.rows
    };
    try { localStorage.setItem(WM_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
  }

  /* ---------- شريط الحالة + شاشة الدخول ---------- */
  var ui = null;

  function ensureUi() {
    if (!window.ZAKER_SHOW_SYNC) {
      if (!ui) ui = { chip: null, overlay: null, onLogin: null };
      return ui;
    }
    if (ui && ui.chip) return ui;
    var chip = document.createElement('div');
    chip.className = 'sync-chip';
    chip.id = 'syncChip';
    chip.innerHTML = '<span class="dot"></span><span class="txt"></span>';
    document.body.appendChild(chip);

    var ov = document.createElement('div');
    ov.className = 'login-overlay';
    ov.id = 'loginOverlay';
    ov.innerHTML =
      '<form class="login-card">' +
      '<h2>دخول</h2>' +
      '<p class="sub">الباسورد بتاعك، عشان عملاءك تفضل معاك على أي جهاز.</p>' +
      '<input type="password" id="loginPass" autocomplete="current-password" placeholder="الباسورد">' +
      '<button class="btn primary" type="submit">دخول</button>' +
      '<p class="err" id="loginErr"></p>' +
      '</form>';
    document.body.appendChild(ov);
    ov.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = document.getElementById('loginPass');
      var err = document.getElementById('loginErr');
      var btn = ov.querySelector('button');
      err.textContent = '';
      btn.disabled = true;
      login(inp.value)
        .then(function () {
          inp.value = '';
          ov.classList.remove('show');
          btn.disabled = false;
          if (ui.onLogin) ui.onLogin();
        })
        .catch(function (ex) {
          btn.disabled = false;
          err.textContent = ex.message || 'مش قادر أدخل';
        });
    });
    chip.addEventListener('click', function () {
      var s = status();
      if (!s.api) return;
      if (s.needLogin) return showLogin(function () {});
      refresh();
    });
    ui = { chip: chip, overlay: ov, onLogin: null };
    return ui;
  }

  function paintChip() {
    var u = ensureUi();
    if (!u.chip) return;
    var s = status();
    var txt, cls;
    if (!s.api) { txt = 'محلي على الجهاز'; cls = 'local'; }
    else if (s.needLogin) { txt = 'مش داخل'; cls = 'off'; }
    else if (s.syncing) { txt = 'بيزامن…'; cls = 'busy'; }
    else if (s.dirty) { txt = 'فيه تغييرات لسه'; cls = 'busy'; }
    else if (s.online) { txt = 'متزامن'; cls = 'ok'; }
    else { txt = s.error || 'مش متزامن'; cls = 'off'; }
    u.chip.className = 'sync-chip ' + cls;
    u.chip.querySelector('.txt').textContent = txt;
    u.chip.title = s.api ? 'البيانات مشتركة بين أجهزتك' : 'البيانات على الجهاز ده بس';
  }

  function showLogin(onDone) {
    var u = ensureUi();
    if (!u.overlay) return;
    u.onLogin = onDone || null;
    u.overlay.classList.add('show');
    setTimeout(function () {
      var i = document.getElementById('loginPass');
      if (i) i.focus();
    }, 60);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      if (state.dirty) {
        try {
          var t = token();
          if (API && t) {
            fetch(API + '/api/store', {
              method: 'PUT',
              keepalive: true,
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
              body: JSON.stringify({ customers: state.customers })
            }).catch(function () {});
          }
        } catch (e) {}
      }
    } else if (API && token() && !state.dirty) {
      refresh();
    }
  });

  window.addEventListener('online', function () {
    if (state.dirty) flush();
    else refresh();
  });

  window.ZakerStore = {
    init: init,
    status: status,
    onChange: onChange,
    refresh: refresh,
    flush: flush,
    login: login,
    logout: logout,
    showLogin: showLogin,
    apiBase: API,
    token: token,
    list: list,
    get: get,
    add: add,
    update: update,
    remove: remove,
    addOrders: addOrders,
    setLibrary: setLibrary,
    removeOrder: removeOrder,
    markGenerated: markGenerated,
    waLink: waLink,
    exportJson: exportJson,
    importJson: importJson,
    getWm: getWm,
    setWm: setWm,
    _mergeInto: mergeInto
  };

  listeners.push(paintChip);
  document.addEventListener('DOMContentLoaded', function () {
    ensureUi();
    paintChip();
  });
})();
