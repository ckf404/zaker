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

  var state = { s: D.subjects[0].key, g: 'all' };
  var qs = new URLSearchParams(location.search);
  var EAGER = qs.get('eager') === '1';
  if (qs.get('s') && D.subjects.some(function (x) { return x.key === qs.get('s'); })) {
    state.s = qs.get('s');
  }
  if (qs.get('g') && D.grades.some(function (x) { return x.key === qs.get('g'); })) {
    state.g = qs.get('g');
  }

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
        drawTabs(); drawGrades(); render();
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
    body.appendChild(crow);
    body.appendChild(h('p', 'desc', b.desc));

    var meta = h('div', 'meta');
    if (b.pages) { meta.appendChild(h('span', 'pages', b.pages + ' صفحة')); }
    if (b.note) { meta.appendChild(h('span', 'note', b.note)); }
    meta.appendChild(b.price
      ? h('span', 'price', b.price + ' ج.م')
      : h('span', 'price ask', 'اسأل عن السعر'));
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
    var o = h('a', 'btn-order', 'اطلب على واتساب');
    o.href = waLink(ORDER + b.order + (b.price ? ' — السعر: ' + b.price + ' ج.م.' : '.'));
    o.target = '_blank';
    o.rel = 'noopener';
    acts.appendChild(o);
    el.appendChild(acts);

    return el;
  }

  function offers(skey) {
    var list = (D.bundles || []).filter(function (x) { return x.s === skey; });
    if (!list.length) { return null; }
    var box = h('section', 'offers');
    box.id = 'offers';
    box.appendChild(h('h2', 'offers-h', 'عروض الباكدجات'));
    list.forEach(function (o) {
      var row = h('div', 'offer');
      var t = h('div', 'offer-t');
      var on = h('div', 'offer-name');
      on.appendChild(tico(o.type || 'bundle'));
      on.appendChild(h('b', null, o.name));
      t.appendChild(on);
      t.appendChild(h('span', null, 'الفيزياء · ' + gradeOf('b2').short));
      row.appendChild(t);
      row.appendChild(h('div', 'offer-p', o.price + ' ج.م'));
      var a = h('a', 'btn-order sm', 'اطلب');
      a.href = waLink(ORDER + o.order + (o.price ? ' — السعر: ' + o.price + ' ج.م.' : '.'));
      a.target = '_blank';
      a.rel = 'noopener';
      row.appendChild(a);
      box.appendChild(row);
    });
    return box;
  }

  /* ---------- render ---------- */
  function render() {
    var sb = subj();
    document.body.setAttribute('data-s', state.s);

    var list = D.booklets.filter(function (b) {
      return b.s === state.s && (state.g === 'all' || b.g === state.g);
    });

    elCount.textContent = list.length
      ? list.length + ' ملزمة' + (state.g === 'all' ? ' في ' + sb.name : ' في ' + gradeOf(state.g).name)
      : '';
    elEmpty.hidden = list.length > 0;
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

    if (state.g === 'all') {
      var off = offers(state.s);
      if (off) { elResults.appendChild(off); }
    }
  }

  /* ---------- wire ---------- */
  var waTop = document.getElementById('waTop');
  var waFoot = document.getElementById('waFoot');
  if (waTop) { waTop.href = waLink(ASK); }
  if (waFoot) { waFoot.href = waLink(ASK); }

  drawTabs();
  drawGrades();
  render();
})();
