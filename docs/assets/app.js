(function () {
  'use strict';

  var LS_KEY = 'zaker.teacher.v1';

  var form = document.getElementById('f');
  var teacherEl = document.getElementById('teacher');
  var phoneEl = document.getElementById('phone');
  var wmEl = document.getElementById('watermark');
  var gradeEl = document.getElementById('grade');
  var subjectEl = document.getElementById('subject');
  var infoEl = document.getElementById('packInfo');
  var errEl = document.getElementById('err');
  var goEl = document.getElementById('go');
  var wmImgEl = document.getElementById('wmImg');
  var wmPreview = document.getElementById('wmPreview');
  var wmPreviewImg = document.getElementById('wmPreviewImg');
  var wmClear = document.getElementById('wmClear');
  var emptyEl = document.getElementById('empty');

  var state = { grades: [], packs: [] };
  var WM_IMG_KEY = 'zaker.wm.img';

  function getWmImage() {
    try {
      if (window.ZakerStore) return window.ZakerStore.getWm().image || '';
      return localStorage.getItem(WM_IMG_KEY) || '';
    } catch (e) { return ''; }
  }

  function setWmImage(v) {
    try {
      if (window.ZakerStore) { window.ZakerStore.setWm({ image: v }); return; }
      if (v) localStorage.setItem(WM_IMG_KEY, v);
      else localStorage.removeItem(WM_IMG_KEY);
    } catch (e) { /* المتصفح ممكن يمنع التخزين */ }
  }

  function renderWmPreview() {
    var v = getWmImage();
    if (v) {
      wmPreviewImg.src = v;
      wmPreview.hidden = false;
    } else {
      wmPreview.hidden = true;
      wmPreviewImg.removeAttribute('src');
    }
  }

  function showErr(msg) {
    errEl.textContent = msg;
    errEl.hidden = false;
  }

  function clearErr() {
    errEl.hidden = true;
    errEl.textContent = '';
  }

  function saveLocal() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        teacher: teacherEl.value.trim(),
        phone: phoneEl.value.trim(),
        watermark: wmEl.value.trim()
      }));
    } catch (e) { /* المتصفح ممكن يمنع التخزين */ }
  }

  function restoreLocal() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      var v = JSON.parse(raw);
      if (v.teacher) teacherEl.value = v.teacher;
      if (v.phone) phoneEl.value = v.phone;
      if (v.watermark) wmEl.value = v.watermark;
    } catch (e) { /* تجاهل */ }
  }

  function normalizePhone(v) {
    var digits = String(v || '').replace(/[^\d]/g, '');
    if (digits.indexOf('0020') === 0) digits = digits.slice(4);
    else if (digits.indexOf('20') === 0 && digits.length === 12) digits = '0' + digits.slice(2);
    return digits;
  }

  function validPhone(v) {
    return /^01[0125]\d{8}$/.test(v);
  }

  function packsFor(grade, subject) {
    return state.packs.filter(function (p) {
      return (!grade || p.grade === grade) && (!subject || p.subject === subject);
    });
  }

  function fillSelect(el, items, placeholder) {
    el.innerHTML = '';
    var ph = document.createElement('option');
    ph.value = '';
    ph.textContent = placeholder;
    el.appendChild(ph);
    items.forEach(function (it) {
      var o = document.createElement('option');
      o.value = it.id;
      o.textContent = it.name;
      el.appendChild(o);
    });
  }

  function refreshSubjects() {
    var grade = gradeEl.value;
    var seen = {};
    var subs = [];
    packsFor(grade, '').forEach(function (p) {
      if (!seen[p.subject]) {
        seen[p.subject] = true;
        subs.push({ id: p.subject, name: p.subjectName });
      }
    });
    subs.sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
    var keep = subjectEl.value;
    fillSelect(subjectEl, subs, 'اختار المادة');
    if (keep && seen[keep]) subjectEl.value = keep;
    else if (subs.length === 1) subjectEl.value = subs[0].id;
    refreshInfo();
  }

  function currentPack() {
    var list = packsFor(gradeEl.value, subjectEl.value);
    if (!list.length) return null;
    list.sort(function (a, b) { return a.term - b.term; });
    return list[0];
  }

  function refreshInfo() {
    var pack = currentPack();
    if (!pack) {
      infoEl.textContent = '';
      goEl.disabled = true;
      return;
    }
    infoEl.textContent = pack.title + ' — ' + pack.pages + ' صفحة A4 جاهزة للطباعة';
    goEl.disabled = false;
  }

  function load() {
    fetch('content/index.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        state.grades = data.grades || [];
        state.packs = data.packs || [];
        fillSelect(gradeEl, state.grades, 'اختار الصف');
        if (state.grades.length === 1) gradeEl.value = state.grades[0].id;
        refreshSubjects();
        emptyEl.hidden = state.packs.length > 0;
        form.hidden = state.packs.length === 0;
      })
      .catch(function () {
        showErr('مش قادر أحمّل قائمة المحتوى. حدّث الصفحة وجرب تاني.');
      });
  }

  gradeEl.addEventListener('change', refreshSubjects);
  subjectEl.addEventListener('change', refreshInfo);

  [teacherEl, phoneEl, wmEl].forEach(function (el) {
    el.addEventListener('change', saveLocal);
  });

  phoneEl.addEventListener('input', function () {
    var v = normalizePhone(phoneEl.value);
    if (v !== phoneEl.value) phoneEl.value = v;
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    clearErr();

    var teacher = teacherEl.value.trim().replace(/\s+/g, ' ');
    var phone = normalizePhone(phoneEl.value);
    var watermark = wmEl.value.trim().replace(/\s+/g, ' ');

    if (teacher.length < 3) {
      showErr('اكتب اسم المدرس زي ما عايزه يظهر على الملزمة.');
      teacherEl.focus();
      return;
    }
    if (!validPhone(phone)) {
      showErr('رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.');
      phoneEl.focus();
      return;
    }

    var pack = currentPack();
    if (!pack) {
      showErr('مفيش محتوى متاح للصف/المادة دي.');
      return;
    }

    phoneEl.value = phone;
    saveLocal();

    var q = new URLSearchParams({
      pack: pack.id,
      t: teacher,
      p: phone
    });
    if (watermark) q.set('w', watermark);
    q.set('wimg', getWmImage() ? '1' : '0');

    var url = 'print.html?' + q.toString();
    var win = window.open(url, '_blank');
    if (!win) {
      window.location.href = url;
    }
  });

  if (wmImgEl) {
    wmImgEl.addEventListener('change', function () {
      var f = wmImgEl.files && wmImgEl.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) {
        showErr('الملف لازم يكون صورة.');
        wmImgEl.value = '';
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 900;
          var scale = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var data = c.toDataURL('image/jpeg', 0.82);
          if (data.length > 400000) data = c.toDataURL('image/jpeg', 0.6);
          setWmImage(data);
          renderWmPreview();
          clearErr();
        };
        img.onerror = function () { showErr('مش قادر أقرا الصورة دي.'); };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(f);
    });
  }

  if (wmClear) {
    wmClear.addEventListener('click', function () {
      setWmImage('');
      if (wmImgEl) wmImgEl.value = '';
      renderWmPreview();
    });
  }

  renderWmPreview();
  restoreLocal();
  load();
})();
