/* ذاكر — عرض افتتاحي: نافذة منبثقة + شريط بعداد تنازلي.
   العداد 24 ساعة من أول زيارة، ومحفوظ في localStorage.
   لما الوقت يخلص: النافذة والشريط يختفوا، والخصم يتشال حتى لو كان مطبّق. */
(function () {
  'use strict';

  var PROMO = {
    pct: 35,          /* نسبة الخصم — غيّر الرقم ده بس */
    hours: 24,        /* مدة العرض بالساعات */
    key: 'zaker_promo_v1'
  };

  function read() {
    try {
      var o = JSON.parse(localStorage.getItem(PROMO.key) || 'null');
      return (o && typeof o.start === 'number') ? o : null;
    } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(PROMO.key, JSON.stringify(state)); } catch (e) {}
  }

  var state = read();
  if (!state) { state = { start: Date.now(), applied: false, dismissed: false }; save(); }
  if (typeof state.applied !== 'boolean') { state.applied = false; }
  if (typeof state.dismissed !== 'boolean') { state.dismissed = false; }

  function endsAt() { return state.start + PROMO.hours * 3600000; }
  function remaining() { return endsAt() - Date.now(); }
  function active() { return remaining() > 0; }
  function isOn() { return !!state.applied && active(); }

  function fire() {
    try { document.dispatchEvent(new CustomEvent('promo:change')); } catch (e) {}
  }

  /* ---------- الواجهة ---------- */
  var elBar, elBarClock, elBarBtn, elModal, elModalClock, elModalBtn, timer = null;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clockText(ms) {
    var t = Math.max(0, Math.floor(ms / 1000));
    var hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = t % 60;
    return pad(hh) + ':' + pad(mm) + ':' + pad(ss);
  }

  function paintClock() {
    var txt = clockText(remaining());
    if (elBarClock) { elBarClock.textContent = txt; }
    if (elModalClock) { elModalClock.textContent = txt; }
  }

  function paintApplied() {
    var on = isOn();
    [elBarBtn, elModalBtn].forEach(function (b) {
      if (!b) { return; }
      b.disabled = on;
      b.textContent = on ? 'الخصم مطبّق ✓' : 'طبّق الخصم';
      b.classList.toggle('on', on);
    });
    document.body.classList.toggle('promo-on', on);
  }

  function expire() {
    if (state.applied) { state.applied = false; save(); fire(); }
    hideAll();
  }

  function hideAll() {
    if (elBar) { elBar.hidden = true; }
    if (elModal) { elModal.hidden = true; }
    document.body.classList.remove('promo-live');
    if (timer) { clearInterval(timer); timer = null; }
  }

  function tick() {
    if (!active()) { expire(); return; }
    paintClock();
  }

  function apply() {
    if (!active()) { expire(); return; }
    state.applied = true;
    state.dismissed = true;
    save();
    paintApplied();
    fire();
    closeModal();
  }

  function openModal() {
    if (!elModal || !active()) { return; }
    elModal.hidden = false;
  }
  function closeModal() {
    if (!elModal) { return; }
    elModal.hidden = true;
    state.dismissed = true;
    save();
  }

  function build() {
    elBar = document.getElementById('promoBar');
    elBarClock = document.getElementById('pbClock');
    elBarBtn = document.getElementById('pbApply');
    elModal = document.getElementById('promoModal');
    elModalClock = document.getElementById('pmClock');
    elModalBtn = document.getElementById('pmApply');

    var pct = document.querySelectorAll('[data-promo-pct]');
    for (var i = 0; i < pct.length; i++) { pct[i].textContent = PROMO.pct + '%'; }

    if (elBarBtn) { elBarBtn.addEventListener('click', apply); }
    if (elModalBtn) { elModalBtn.addEventListener('click', apply); }

    var x = document.getElementById('pmClose');
    if (x) { x.addEventListener('click', closeModal); }
    var later = document.getElementById('pmLater');
    if (later) { later.addEventListener('click', closeModal); }
    if (elModal) {
      elModal.addEventListener('click', function (e) {
        if (e.target === elModal) { closeModal(); }
      });
    }
    var back = document.getElementById('pbOpen');
    if (back) { back.addEventListener('click', openModal); }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && elModal && !elModal.hidden) { closeModal(); }
    });

    /* ارتفاع الهيدر عشان الشريط يقف تحته مش فوقه */
    function fitHeader() {
      var hdr = document.querySelector('.hdr');
      if (hdr) { document.documentElement.style.setProperty('--hdr-h', hdr.offsetHeight + 'px'); }
    }
    fitHeader();
    window.addEventListener('resize', fitHeader);
  }

  function start() {
    build();
    if (!active()) { expire(); return; }
    document.body.classList.add('promo-live');
    if (elBar) { elBar.hidden = false; }
    paintClock();
    paintApplied();
    if (!state.dismissed) { openModal(); }
    timer = setInterval(tick, 1000);
  }

  window.ZAKER_PROMO = {
    pct: PROMO.pct,
    hours: PROMO.hours,
    on: isOn,
    active: active,
    applied: function () { return !!state.applied; },
    endsAt: endsAt,
    remaining: remaining,
    apply: apply,
    open: openModal,
    /* للاختبار: نحدد بداية العرض لوقت في الماضي */
    _setStart: function (ms) { state.start = ms; save(); if (!active()) { expire(); } }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
