(function () {
  'use strict';
  var D = window.ZAKER;
  if (!D) { return; }

  var COLOR = { ar: '#a9542f', sci: '#0f6b52', din: '#2b4f8a', phy: '#3a4680' };
  var ICONS = {
    ar: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20.2l1.2-4.4L15.4 5.6a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L9.2 19.8 4 20.2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M14.2 7l2.8 2.8" stroke="currentColor" stroke-width="1.5"/></svg>',
    sci: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 3h4.8v4.3l3.9 9.6A2 2 0 0 1 16.5 20h-9a2 2 0 0 1-1.8-3.1l3.9-9.6V3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 13.6h8" stroke="currentColor" stroke-width="1.5"/></svg>',
    din: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6.2 20v-5.6a5.8 5.8 0 0 1 11.6 0V20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 3.2v4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    phy: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="1.9" fill="currentColor"/><ellipse cx="12" cy="12" rx="9" ry="3.9" fill="none" stroke="currentColor" stroke-width="1.3"/><ellipse cx="12" cy="12" rx="9" ry="3.9" fill="none" stroke="currentColor" stroke-width="1.3" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.9" fill="none" stroke="currentColor" stroke-width="1.3" transform="rotate(120 12 12)"/></svg>'
  };

  var TYPE_ICONS = {
    summary: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 5.5h6.5a1.8 1.8 0 0 1 1.8 1.8V19a1.8 1.8 0 0 0-1.8-1.8H4z"/><path d="M20 5.5h-6.5A1.8 1.8 0 0 0 11.7 7.3V19a1.8 1.8 0 0 1 1.8-1.8H20z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 4.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H5z"/><path d="M19 4.5h-4a2 2 0 0 0-2 2V20a2 2 0 0 1 2-2h4z"/><path d="M7 8h3M7 11h3"/></svg>',
    bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h3M4 12h3M4 17h3"/><path d="M10.5 7h9.5M10.5 12h9.5M10.5 17h9.5"/></svg>',
    quiz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M13 3L5.5 14H10l-1 7 8-11h-4.5z"/></svg>',
    tests: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M6 3.5h7.5L18 8v12.5H6z"/><path d="M13.5 3.5V8H18"/><path d="M9 14.5l2 2 4-4.5"/></svg>',
    answers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12.5l4 4 6.5-7.5"/><path d="M11 15.5l2.5 2.5L21 8"/></svg>',
    laws: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M10 20V8a3 3 0 0 1 3-3"/><path d="M6.5 11h7"/><path d="M13.5 11l5 9M18.5 11l-5 9"/></svg>',
    assess: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="5" y="5" width="14" height="15.5" rx="2"/><path d="M9 5V3.5h6V5"/><path d="M9 12.5l2 2 4-4"/></svg>',
    review: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M6.5 21V4"/><path d="M6.5 4h10.5l-2 4 2 4H6.5z"/></svg>',
    bundle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>'
  };
  function tico(type) {
    var s = document.createElement('span');
    s.className = 'tico';
    s.innerHTML = TYPE_ICONS[type] || TYPE_ICONS.summary;
    return s;
  }

  var state = { s: D.subjects[0].key, g: 'all', t: 1, lang: 'ar' };
  var qs = new URLSearchParams(location.search);
  var EAGER = qs.get('eager') === '1';
  if (qs.get('s') && D.subjects.some(function (x) { return x.key === qs.get('s'); })) {
    state.s = qs.get('s');
  }
  if (qs.get('t') === '2' || qs.get('t') === '1') {
    state.t = Number(qs.get('t'));
  } else {
    try { if (Number(localStorage.getItem('zaker_term_v2')) === 2) { state.t = 2; } } catch (e) {}
  }
  if (qs.get('g') && D.grades.some(function (x) { return x.key === qs.get('g'); })) {
    state.g = qs.get('g');
  }
  if (qs.get('lang') === 'en' || qs.get('lang') === 'ar') {
    state.lang = qs.get('lang');
  } else {
    try { if (localStorage.getItem('zaker_lang_v1') === 'en') { state.lang = 'en'; } } catch (e) {}
  }

  var elLang = document.getElementById('langChips');

  var elTerms = document.getElementById('termChips');
  var elSubj = document.getElementById('subjTabs');
  var elGrades = document.getElementById('gradeChips');
  var elResults = document.getElementById('results');
  var elCount = document.getElementById('count');
  var elEmpty = document.getElementById('empty');

  function waLink(msg) {
    return 'https://wa.me/' + D.whatsapp + '?text=' + encodeURIComponent(msg);
  }
  var ASK = 'السلام عليكم، عايز أسأل عن ملازم ذاكر.';
  var ORDER = 'السلام عليكم، عايز أطلب من ذاكر: ';

  /* الأسعار بأصلها — مفيش أي خصم أو عرض على الموقع */
  function pz(n) { return n; }

  function priceNode(n, cls) {
    var w = document.createElement('span');
    w.className = cls || 'price';
    w.textContent = money(n);
    return w;
  }

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }
  function subj() {
    return D.subjects.filter(function (x) { return x.key === state.s; })[0] || D.subjects[0];
  }
  function subjOf(key) {
    return D.subjects.filter(function (x) { return x.key === key; })[0] || { name: '', short: '' };
  }
  function gradeOf(key) {
    return D.grades.filter(function (x) { return x.key === key; })[0] || { name: key, short: key };
  }
  function dot(key) {
    var d = h('span', 'dot');
    d.style.background = COLOR[key] || 'var(--muted)';
    return d;
  }

  /* ---------- controls ---------- */
  function termOf(b) { return (Number(b.term) || 1); }
  function langOf(b) { return b.lang || 'ar'; }
  function langsOf(sb) { return (sb && sb.langs) || []; }
  function normLang() {
    var L = langsOf(subj());
    if (!L.length) { state.lang = 'ar'; return; }
    if (!L.some(function (x) { return x.key === state.lang; })) { state.lang = L[0].key; }
  }

  function drawLangs() {
    if (!elLang) { return; }
    var L = langsOf(subj());
    elLang.textContent = '';
    elLang.hidden = L.length < 2;
    if (L.length < 2) { return; }
    L.forEach(function (l) {
      var n = D.booklets.filter(function (b) {
        return b.s === state.s && langOf(b) === l.key;
      }).length;
      var b = h('button', null, l.label);
      b.type = 'button';
      b.setAttribute('data-lang', l.key);
      b.setAttribute('aria-pressed', String(state.lang === l.key));
      b.appendChild(h('span', 'tcount', String(n)));
      b.addEventListener('click', function () {
        if (state.lang === l.key) { return; }
        state.lang = l.key;
        try { localStorage.setItem('zaker_lang_v1', l.key); } catch (e) {}
        drawLangs(); drawTerms(); drawGrades(); render();
        if (!elEmpty.hidden) {
          try { elEmpty.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e2) {}
        }
      });
      elLang.appendChild(b);
    });
  }

  function drawTerms() {
    if (!elTerms) { return; }
    var counts = [1, 2].map(function (t) {
      return D.booklets.filter(function (b) {
        return b.s === state.s && langOf(b) === state.lang && termOf(b) === t;
      }).length;
    });
    var hide = counts[1] === 0 && state.lang !== 'ar';
    elTerms.hidden = hide;
    if (hide) { state.t = 1; }
    elTerms.textContent = '';
    if (hide) { return; }
    [1, 2].forEach(function (t, i) {
      var n = counts[i];
      var b = h('button', null, t === 1 ? 'الترم الأول ' : 'الترم الثاني ');
      b.type = 'button';
      b.setAttribute('data-term', String(t));
      b.setAttribute('aria-pressed', String(state.t === t));
      b.appendChild(h('span', 'tcount', String(n)));
      b.addEventListener('click', function () {
        if (state.t === t) { return; }
        state.t = t;
        try { localStorage.setItem('zaker_term_v2', String(t)); } catch (e) {}
        drawTerms(); render();
        if (!elEmpty.hidden) {
          try { elEmpty.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e2) {}
        }
      });
      elTerms.appendChild(b);
    });
  }

  function drawTabs() {
    elSubj.textContent = '';
    D.subjects.forEach(function (s) {
      var b = h('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(state.s === s.key));
      b.innerHTML = ICONS[s.key] || '';
      b.appendChild(document.createTextNode(s.name));
      b.addEventListener('click', function () {
        if (state.s === s.key) { return; }
        state.s = s.key;
        state.g = 'all';
        normLang(); drawTabs(); drawLangs(); drawTerms(); drawGrades(); render();
      });
      elSubj.appendChild(b);
    });
  }

  function drawGrades() {
    var sb = subj();
    elGrades.textContent = '';
    elGrades.hidden = sb.grades.length < 2;
    if (elGrades.hidden) { return; }
    [{ key: 'all', short: 'كل الصفوف' }].concat(sb.grades.map(gradeOf)).forEach(function (g) {
      var b = h('button', null, g.short);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(state.g === g.key));
      b.addEventListener('click', function () {
        state.g = g.key;
        drawGrades(); render();
      });
      elGrades.appendChild(b);
    });
  }

  /* ---------- cards ---------- */
  function card(b) {
    var el = h('article', 'card');

    var thumb = h('div', 'thumb');
    var img = document.createElement('img');
    img.src = b.cover;
    img.alt = 'غلاف ' + b.title + ' — ' + b.kind;
    img.loading = EAGER ? 'eager' : 'lazy';
    img.decoding = 'async';
    thumb.appendChild(img);
    thumb.appendChild(h('span', 'badge', b.badge));
    el.appendChild(thumb);

    var body = h('div', 'body');
    var kicker = h('div', 'kicker');
    kicker.appendChild(dot(b.s));
    kicker.appendChild(document.createTextNode(subjOf(b.s).short + ' · ' + gradeOf(b.g).short));
    body.appendChild(kicker);
    var crow = h('div', 'crow');
    crow.appendChild(tico(b.type));
    crow.appendChild(h('h3', null, b.kind));
    if (b.tag) { crow.appendChild(h('span', 'tag', b.tag)); }
    body.appendChild(crow);
    body.appendChild(h('p', 'desc', b.desc));

    if (b.details && b.details.inc && b.details.inc.length) {
      var det = document.createElement('details');
      det.className = 'cd';
      var sm = document.createElement('summary');
      sm.textContent = 'التفاصيل';
      det.appendChild(sm);
      var box = h('div', 'cd-box');
      box.appendChild(h('b', null, 'الملزمة بتشمل'));
      var ul = document.createElement('ul');
      b.details.inc.forEach(function (x) { ul.appendChild(h('li', null, x)); });
      box.appendChild(ul);
      if (b.details.org) {
        box.appendChild(h('b', null, 'طريقة التنظيم'));
        box.appendChild(h('p', null, b.details.org));
      }
      det.appendChild(box);
      body.appendChild(det);
    }

    var meta = h('div', 'meta');
    if (b.pages) { meta.appendChild(h('span', 'pages', b.pages + ' صفحة')); }
    if (b.note) { meta.appendChild(h('span', 'note', b.note)); }
    meta.appendChild(b.price
      ? priceNode(b.price, 'price')
      : (b.inBundle ? h('span', 'price inbundle', 'ضمن الباكدج')
                    : (b.priceSoon ? h('span', 'price soon', 'السعر قريبًا')
                                   : h('span', 'price ask', 'اسأل عن السعر'))));
    body.appendChild(meta);
    el.appendChild(body);

    var acts = h('div', 'acts');
    if (b.sample) {
      var a = h('a', 'btn-sample', 'شوف العينة');
      a.href = b.sample;
      a.target = '_blank';
      a.rel = 'noopener';
      acts.appendChild(a);
    } else {
      var soon = h('span', 'btn-soon', 'العينة قريبًا');
      soon.setAttribute('aria-disabled', 'true');
      acts.appendChild(soon);
    }
    if (!b.inBundle && !b.priceSoon) { acts.appendChild(addBtn(b)); }
    el.appendChild(acts);

    return el;
  }

  function offerSaving(o) {
    var list = 0;
    o.ids.forEach(function (x) { var it = itemById(x); if (it && it.price) { list += it.price; } });
    return list - o.price;
  }

  function offers(skey) {
    var subs = (D.offers || []).filter(function (o) { return o.s === skey; });
    var bundles = (D.bundles || []).filter(function (x) { return x.s === skey; });
    if (!subs.length && !bundles.length) { return null; }
    var box = h('section', 'offers');
    box.id = 'offers';
    box.appendChild(h('h2', 'offers-h', 'العروض'));
    bundles.forEach(function (o) {
      var row = h('div', 'offer');
      var t = h('div', 'offer-t');
      var on = h('div', 'offer-name');
      on.appendChild(tico(o.type || 'bundle'));
      on.appendChild(h('b', null, o.name));
      t.appendChild(on);
      t.appendChild(h('span', null, 'باكدج جاهز'));
      row.appendChild(t);
      row.appendChild(priceNode(o.price, 'offer-p'));
      row.appendChild(addBtn(o));
      box.appendChild(row);
    });
    subs.forEach(function (o) {
      var save = offerSaving(o);
      var row = h('div', 'offer');
      var t = h('div', 'offer-t');
      var on = h('div', 'offer-name');
      on.appendChild(tico('bundle'));
      on.appendChild(h('b', null, o.label));
      t.appendChild(on);
      if (o.note) { t.appendChild(h('span', null, o.note)); }
      row.appendChild(t);
      var pr = h('div', 'offer-p');
      var listP = save + o.price, nowP = pz(o.price), saveP = listP - nowP;
      if (saveP > 0) {
        pr.appendChild(h('span', 'offer-old', money(listP)));
        pr.appendChild(document.createTextNode(' '));
        pr.appendChild(h('b', null, money(nowP)));
        pr.appendChild(h('span', 'offer-save', 'وفّر ' + money(saveP)));
      } else {
        pr.appendChild(h('b', null, money(nowP)));
      }
      row.appendChild(pr);
      box.appendChild(row);
    });
    return box;
  }

  /* ---------- السلة ---------- */
  var CART_KEY = 'zaker_cart_v1';
  var cartIds = (function () {
    try {
      var v = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : [];
    } catch (e) { return []; }
  })();

  function cartSave() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cartIds)); } catch (e) {}
  }
  function itemById(id) {
    var all = (D.booklets || []).concat(D.bundles || []);
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) { return all[i]; } }
    return null;
  }
  function cartHas(id) { return cartIds.indexOf(id) >= 0; }
  function cartItems() {
    return cartIds.map(itemById).filter(function (x) { return !!x; });
  }
  function money(n) { return n + ' ج.م'; }
  function priceText(it) {
    if (it.price) { return money(pz(it.price)); }
    if (it.inBundle) { return 'ضمن الباكدج'; }
    return it.priceSoon ? 'السعر قريبًا' : 'اسأل عن السعر';
  }

  /* ---------- العروض: أرخص سعر ممكن للسلة ---------- */
  function bestOfferSet(ids) {
    var offs = (D.offers || []).filter(function (o) {
      return o.ids.every(function (x) { return ids.indexOf(x) >= 0; });
    });
    if (offs.length > 14) { offs = offs.slice(0, 14); }
    var n = offs.length, best = null;
    for (var mask = 1; mask < (1 << n); mask++) {
      var used = {}, price = 0, list = 0, picked = [], ok = true;
      for (var i = 0; i < n && ok; i++) {
        if (!(mask & (1 << i))) { continue; }
        var o = offs[i];
        for (var j = 0; j < o.ids.length; j++) {
          var x = o.ids[j];
          if (used[x]) { ok = false; break; }
          used[x] = 1;
          var it = itemById(x);
          list += (it && it.price) ? pz(it.price) : 0;
        }
        if (!ok) { break; }
        price += pz(o.price); picked.push(o);
      }
      if (!ok || !picked.length) { continue; }
      var save = list - price;
      if (save > 0 && (!best || save > best.save)) { best = { save: save, price: price, offers: picked }; }
    }
    return best;
  }

  function cartPricing() {
    var items = cartItems();
    var ids = items.map(function (x) { return x.id; });
    var best = bestOfferSet(ids);
    var disc = {}, labels = [], unknown = 0, list = 0, orig = 0;
    items.forEach(function (it) {
      if (it.price) { list += pz(it.price); orig += it.price; } else { unknown += 1; }
    });
    if (best) {
      var keys = [];
      best.offers.forEach(function (o) {
        labels.push(o.label);
        o.ids.forEach(function (x) { if (keys.indexOf(x) < 0) { keys.push(x); } });
      });
      var listIn = 0;
      keys.forEach(function (x) { var it = itemById(x); listIn += (it && it.price) ? pz(it.price) : 0; });
      var pool = best.price;
      keys.forEach(function (x, i) {
        var it = itemById(x), pr = (it && it.price) ? pz(it.price) : 0;
        var v = (i === keys.length - 1) ? pool : Math.round(best.price * pr / listIn);
        if (v > pool) { v = pool; }
        pool -= v; disc[x] = v;
      });
    }
    var total = 0;
    items.forEach(function (it) {
      total += (disc[it.id] !== undefined) ? disc[it.id] : (it.price ? pz(it.price) : 0);
    });
    return { items: items, ids: ids, disc: disc, labels: labels,
             list: list, orig: orig, total: total, unknown: unknown, saving: list - total };
  }

  function offerHints(ids) {
    return [];
    var out = [];
    (D.offers || []).forEach(function (o) {
      var missing = o.ids.filter(function (x) { return ids.indexOf(x) < 0; });
      if (missing.length !== 1) { return; }
      var list = 0;
      o.ids.forEach(function (x) { var it = itemById(x); list += (it && it.price) ? it.price : 0; });
      var save = list - o.price;
      var m = itemById(missing[0]);
      if (save <= 0 || !m) { return; }
      out.push({ save: save, text: 'ضيف ' + (m.kind || m.name) + ' (' + subjOf(m.s).short + ' · ' +
                gradeOf(m.g).short + ') كمان ووفّر ' + money(save) });
    });
    out.sort(function (a, b) { return b.save - a.save; });
    return out.slice(0, 2);
  }

  /* ---------- رسالة الواتس ---------- */
  function itemTail(it) {
    var parts = String(it.order || '').split(' — ');
    if (parts.length > 2) { return parts.slice(2).join(' — '); }
    return it.kind || it.name || it.order || 'ملزمة';
  }

  function orderMessage() {
    var P = cartPricing();
    var out = [];
    out.push('*طلب جديد من موقع ذاكر* ✓');
    var groups = [], seen = {};
    P.items.forEach(function (it) {
      var k = it.s + '|' + it.g;
      if (!seen[k]) { seen[k] = { s: it.s, g: it.g, items: [] }; groups.push(seen[k]); }
      seen[k].items.push(it);
    });
    groups.forEach(function (grp) {
      out.push('');
      out.push('*' + subjOf(grp.s).name + ' · ' + gradeOf(grp.g).short + '*');
      grp.items.forEach(function (it) {
        var v = (P.disc[it.id] !== undefined) ? P.disc[it.id] : (it.price ? pz(it.price) : 0);
        out.push('> ' + itemTail(it) + ' — ' + (v ? money(v) : 'السعر يتأكد على واتساب'));
      });
    });
    out.push('');
    if (P.total) {
      out.push('الإجمالي: ' + money(P.total));
    } else {
      out.push('الإجمالي: يتأكد على واتساب');
    }
    return out.join('\n');
  }

  var elCartBtn = document.getElementById('cartBtn');
  var elCartCount = document.getElementById('cartCount');
  var elCartWrap = document.getElementById('cartWrap');
  var elCartList = document.getElementById('cartList');
  var elCartFoot = document.getElementById('cartFoot');
  var elCartClose = document.getElementById('cartClose');
  var elCartBackdrop = document.getElementById('cartBackdrop');

  function cartCountRefresh() {
    var n = cartItems().length;
    if (elCartCount) { elCartCount.textContent = String(n); elCartCount.hidden = n === 0; }
    if (elCartBtn) { elCartBtn.classList.toggle('has', n > 0); }
  }

  function syncAddButtons() {
    var btns = document.querySelectorAll('.btn-add');
    for (var i = 0; i < btns.length; i++) {
      var id = btns[i].getAttribute('data-id');
      var on = cartHas(id);
      var locked = !on && !!pkgInCartFor(id);
      btns[i].classList.toggle('on', on);
      btns[i].classList.toggle('locked', locked);
      btns[i].disabled = locked;
      btns[i].textContent = on ? 'في السلة ✓' : (locked ? 'جوّه الباكدج' : 'ضيف للسلة');
    }
  }

  function toast(msg) {
    var t = h('div', 'toast', msg);
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('go'); }, 30);
    setTimeout(function () { if (t.parentNode) { t.parentNode.removeChild(t); } }, 1900);
  }

  function pkgInCartFor(id) {
    for (var i = 0; i < cartIds.length; i++) {
      var it = itemById(cartIds[i]);
      if (it && it.contains && it.contains.indexOf(id) >= 0) { return it; }
    }
    return null;
  }

  function addToCart(id) {
    if (pkgInCartFor(id)) { return; }
    var self = itemById(id);
    if (self && self.contains) {
      cartIds = cartIds.filter(function (x) { return self.contains.indexOf(x) < 0; });
    }
    if (!cartHas(id)) { cartIds.push(id); }
    cartSave(); cartCountRefresh(); syncAddButtons(); renderCart();
  }

  function removeFromCart(id) {
    cartIds = cartIds.filter(function (x) { return x !== id; });
    cartSave(); cartCountRefresh(); syncAddButtons(); renderCart();
  }

  function renderCart() {
    if (!elCartList) { return; }
    var items = cartItems();
    var P = cartPricing();
    elCartList.textContent = '';
    if (!items.length) {
      var e = h('div', 'cart-empty');
      e.appendChild(h('b', null, 'السلة فاضية'));
      e.appendChild(h('span', null, 'ضيف الملازم اللي عايزها واطلبها كلها في رسالة واحدة.'));
      elCartList.appendChild(e);
    }
    var total = 0, unknown = 0;
    items.forEach(function (it) {
      var row = h('div', 'cart-row');
      var info = h('div', 'cart-info');
      info.appendChild(h('b', null, it.kind || it.name));
      info.appendChild(h('span', null, it.type === 'bundle'
        ? subjOf(it.s).short + ' · باكدج'
        : subjOf(it.s).short + ' · ' + gradeOf(it.g).short + (it.badge ? ' · ' + it.badge : '')));
      row.appendChild(info);
      var dp = P.disc[it.id];
      var base = it.price ? pz(it.price) : 0;
      if (dp !== undefined && it.price && dp < base) {
        var pw = h('span', 'cart-pricewrap');
        pw.appendChild(h('span', 'cart-price-old', money(base)));
        pw.appendChild(h('span', 'cart-price new', money(dp)));
        row.appendChild(pw);
      } else {
        row.appendChild(h('span', 'cart-price' + (it.price ? '' : ' ask'), priceText(it)));
      }
      var x = h('button', 'cart-del', '×');
      x.type = 'button';
      x.setAttribute('aria-label', 'شيل ' + it.kind);
      x.addEventListener('click', function () { removeFromCart(it.id); });
      row.appendChild(x);
      elCartList.appendChild(row);
    });
    var total = P.total, unknown = P.unknown;

    elCartFoot.textContent = '';
    if (!items.length) { return; }
    var sum = h('div', 'cart-sum');
    sum.appendChild(h('span', null, 'الإجمالي'));
    if (P.orig > P.total) {
      sum.appendChild(h('s', 'cart-price-old', money(P.orig)));
      sum.appendChild(h('b', 'cart-price new', money(P.total)));
    } else {
      sum.appendChild(h('b', null, P.list ? money(P.list) : 'يتأكد على واتساب'));
    }
    elCartFoot.appendChild(sum);
    if (P.orig > P.total) {
      var bits = [];
      if (P.labels.length) { bits.push(P.labels.join(' + ')); }
      elCartFoot.appendChild(h('p', 'cart-note', 'طبّقنا ' + bits.join(' + ') +
        ' — وفّرت ' + money(P.orig - P.total) + '.'));
    }
    offerHints(P.ids).forEach(function (hint) {
      elCartFoot.appendChild(h('p', 'cart-hint', hint.text));
    });
    if (unknown) {
      elCartFoot.appendChild(h('p', 'cart-note', unknown === 1
        ? 'ومعاها ملزمة سعرها يتأكد على واتساب.'
        : 'ومعاهم ' + unknown + ' ملازم سعرهم يتأكد على واتساب.'));
    }

    var o = h('a', 'btn-order wide', 'اطلب الكل على واتساب');
    o.href = waLink(orderMessage());
    o.target = '_blank';
    o.rel = 'noopener';
    elCartFoot.appendChild(o);
    var c = h('button', 'cart-clear', 'امسح السلة');
    c.type = 'button';
    c.addEventListener('click', function () {
      cartIds = []; cartSave(); cartCountRefresh(); syncAddButtons(); renderCart();
    });
    elCartFoot.appendChild(c);
  }

  function openCart() {
    if (!elCartWrap) { return; }
    elCartWrap.hidden = false;
    document.body.classList.add('cart-open');
    renderCart();
  }
  function closeCart() {
    if (!elCartWrap) { return; }
    elCartWrap.hidden = true;
    document.body.classList.remove('cart-open');
  }

  function addBtn(item) {
    var on = cartHas(item.id);
    var locked = !on && !!pkgInCartFor(item.id);
    var b = h('button', 'btn-add' + (on ? ' on' : '') + (locked ? ' locked' : ''),
              on ? 'في السلة ✓' : (locked ? 'جوّه الباكدج' : 'ضيف للسلة'));
    b.type = 'button';
    b.setAttribute('data-id', item.id);
    b.disabled = locked;
    b.addEventListener('click', function () {
      if (cartHas(item.id)) { openCart(); return; }
      if (pkgInCartFor(item.id)) { return; }
      addToCart(item.id);
      toast('اتضافت للسلة');
    });
    return b;
  }

  /* ---------- render ---------- */
  function render() {
    var sb = subj();
    document.body.setAttribute('data-s', state.s);

    var list = D.booklets.filter(function (b) {
      return b.s === state.s && termOf(b) === state.t && langOf(b) === state.lang &&
             (state.g === 'all' || b.g === state.g);
    });

    elCount.textContent = list.length
      ? list.length + ' ملزمة' + (state.g === 'all' ? ' في ' + sb.name : ' في ' + gradeOf(state.g).name)
      : '';
    elEmpty.hidden = list.length > 0;
    if (!list.length) {
      elEmpty.textContent = state.t === 2
        ? (state.lang === 'en'
            ? 'ملازم إنجليزي الترم الثاني لسه ما نزلتش.'
            : 'ملازم الترم الثاني لسه ما نزلتش — أول ما تنزل هتلاقيها هنا.')
        : 'مفيش ملازم في الاختيار ده.';
    }
    elResults.textContent = '';
    if (!list.length) { return; }

    sb.groups.forEach(function (gr) {
      var group = list.filter(function (b) { return b.grp === gr.key; });
      if (!group.length) { return; }
      var head = h('div', 'gsec');
      head.appendChild(h('h2', null, gr.label));
      head.appendChild(h('span', null, group.length + ' ملازم'));
      elResults.appendChild(head);
      var grid = h('div', 'grid');
      group.forEach(function (b) { grid.appendChild(card(b)); });
      elResults.appendChild(grid);
    });

    /* العروض بقت في السلة بس */
  }

  /* ---------- wire ---------- */
  var waTop = document.getElementById('waTop');
  var waFoot = document.getElementById('waFoot');
  if (waTop) { waTop.href = waLink(ASK); }
  if (waFoot) { waFoot.href = waLink(ASK); }

  if (elCartBtn) { elCartBtn.addEventListener('click', openCart); }
  if (elCartClose) { elCartClose.addEventListener('click', closeCart); }
  if (elCartBackdrop) { elCartBackdrop.addEventListener('click', closeCart); }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && elCartWrap && !elCartWrap.hidden) { closeCart(); }
  });
  cartCountRefresh();
  renderCart();

  normLang();
  drawTabs();
  drawLangs();
  drawTerms();
  drawGrades();
  render();
})();
