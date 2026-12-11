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
    body.appendChild(h('h3', null, b.kind));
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
    o.href = waLink(ORDER + b.order + '.');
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
      t.appendChild(h('b', null, o.name));
      t.appendChild(h('span', null, 'الفيزياء · ' + gradeOf('b2').short));
      row.appendChild(t);
      row.appendChild(h('div', 'offer-p', o.price + ' ج.م'));
      var a = h('a', 'btn-order sm', 'اطلب');
      a.href = waLink(ORDER + o.order + '.');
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
