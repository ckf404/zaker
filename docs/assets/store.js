/* ذاكر — تخزين العملاء والطلبات في المتصفح (localStorage) + نسخة احتياطية JSON.
   ملاحظة: البيانات بتتحفظ على الجهاز/المتصفح ده بس. للنسخ الاحتياطي فيه تصدير/استيراد. */
(function () {
  'use strict';

  var KEY = 'zaker.customers.v1';
  var WM_KEY = 'zaker.wm.v1';

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || !Array.isArray(data.customers)) return { v: 1, customers: [] };
      return data;
    } catch (e) {
      return { v: 1, customers: [] };
    }
  }

  function write(data) {
    localStorage.setItem(KEY, JSON.stringify(data));
    return data;
  }

  function uid() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function list() {
    return read().customers.slice().sort(function (a, b) {
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
  }

  function get(id) {
    return read().customers.filter(function (c) { return c.id === id; })[0] || null;
  }

  function add(info) {
    var data = read();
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
    data.customers.push(c);
    write(data);
    return c;
  }

  function update(id, patch) {
    var data = read();
    var c = data.customers.filter(function (x) { return x.id === id; })[0];
    if (!c) return null;
    ['name', 'phone', 'note'].forEach(function (k) {
      if (typeof patch[k] === 'string') c[k] = patch[k].trim();
    });
    c.updatedAt = Date.now();
    write(data);
    return c;
  }

  function remove(id) {
    var data = read();
    data.customers = data.customers.filter(function (c) { return c.id !== id; });
    write(data);
  }

  function addOrders(id, picks) {
    var data = read();
    var c = data.customers.filter(function (x) { return x.id === id; })[0];
    if (!c) return null;
    c.orders = c.orders || [];
    picks.forEach(function (p) {
      var exists = c.orders.some(function (o) { return o.packId === p.packId; });
      if (exists) return;
      c.orders.push({
        id: 'o' + Math.random().toString(36).slice(2, 8),
        packId: p.packId,
        grade: p.grade || '',
        subject: p.subject || '',
        term: p.term || '',
        note: p.note || '',
        addedAt: Date.now(),
        generatedAt: null
      });
    });
    c.updatedAt = Date.now();
    write(data);
    return c;
  }

  function removeOrder(id, orderId) {
    var data = read();
    var c = data.customers.filter(function (x) { return x.id === id; })[0];
    if (!c) return null;
    c.orders = (c.orders || []).filter(function (o) { return o.id !== orderId; });
    c.updatedAt = Date.now();
    write(data);
    return c;
  }

  function markGenerated(id, orderId) {
    var data = read();
    var c = data.customers.filter(function (x) { return x.id === id; })[0];
    if (!c) return null;
    (c.orders || []).forEach(function (o) {
      if (o.id === orderId) o.generatedAt = Date.now();
    });
    c.updatedAt = Date.now();
    write(data);
    return c;
  }

  function exportJson() {
    return JSON.stringify(read(), null, 2);
  }

  function importJson(text) {
    var data = JSON.parse(text);
    if (!data || !Array.isArray(data.customers)) throw new Error('الملف مش نسخة احتياطية صالحة');
    var cur = read();
    var byId = {};
    cur.customers.forEach(function (c) { byId[c.id] = c; });
    data.customers.forEach(function (c) {
      if (!c.id) c.id = uid();
      byId[c.id] = c;
    });
    write({ v: 1, customers: Object.keys(byId).map(function (k) { return byId[k]; }) });
    return list().length;
  }

  /* إعدادات العلامة المائية (بتتطبق على الطباعة وتوليد الـPDF) */
  function getWm() {
    var def = { angle: -18, size: 90, pos: 'center', image: '', ascii: false };
    try {
      var raw = localStorage.getItem(WM_KEY);
      if (!raw) return def;
      var o = JSON.parse(raw);
      return {
        angle: typeof o.angle === 'number' ? o.angle : def.angle,
        size: typeof o.size === 'number' ? o.size : def.size,
        pos: o.pos || def.pos,
        image: o.image || '',
        ascii: !!o.ascii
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
      ascii: typeof patch.ascii === 'boolean' ? patch.ascii : cur.ascii
    };
    localStorage.setItem(WM_KEY, JSON.stringify(next));
    return next;
  }

  window.ZakerStore = {
    list: list,
    get: get,
    add: add,
    update: update,
    remove: remove,
    addOrders: addOrders,
    removeOrder: removeOrder,
    markGenerated: markGenerated,
    exportJson: exportJson,
    importJson: importJson,
    getWm: getWm,
    setWm: setWm
  };
})();
