/* ذاكر — صفحة العميل: الطلبات، تجهيز الملازم، إعدادات العلامة المائية */
(function () {
  'use strict';

  var S = window.ZakerStore;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var cid = params.get('id');
  var cust = cid ? S.get(cid) : null;
  var packs = [];
  var selected = {};

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  function termName(t) {
    return t === 1 || t === '1' ? 'الأول' : t === 2 || t === '2' ? 'الثاني' : String(t || '');
  }

  function packLabel(p) {
    return p.subjectName + ' — ' + p.gradeName + ' — الترم ' + termName(p.term);
  }

  /* ---------- قايمة العملاء (سايد بار + منسدلة على الموبايل) ---------- */
  function custList() {
    return (S.list ? S.list() : [])
      .filter(function (c) { return c && c.id && !c.deleted; })
      .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  }

  function renderSide() {
    var all = custList();
    var q = ($('sideSearch').value || '').trim();
    var shown = q ? all.filter(function (c) {
      return (String(c.name || '') + ' ' + String(c.phone || '')).indexOf(q) >= 0;
    }) : all;
    $('sideCount').textContent = all.length;
    $('sideList').innerHTML = shown.length
      ? shown.map(function (c) {
          var n = (c.orders || []).length;
          var wa = S.waLink(c.phone);
          return '<div class="sideItem' + (c.id === cid ? ' on' : '') + '" data-go="' + esc(c.id) + '" tabindex="0" role="link">' +
            '<span class="nm">' + esc(c.name || 'بدون اسم') + '</span>' +
            '<span class="mt">' +
              (wa ? '<a class="wa" href="' + wa + '" target="_blank" rel="noopener" dir="ltr">' + esc(c.phone) + '</a>' : esc(c.phone || '')) +
              (n ? ' · ' + n + ' طلب' : '') + '</span>' +
            '</div>';
        }).join('')
      : '<p class="empty">مفيش عميل بالاسم ده.</p>';
    [].forEach.call($('sideList').querySelectorAll('[data-go]'), function (b) {
      b.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        openCustomer(b.getAttribute('data-go'));
      });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCustomer(b.getAttribute('data-go')); }
      });
    });
    $('custPick').innerHTML = all.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.name || 'بدون اسم') +
        (c.phone ? ' — ' + esc(c.phone) : '') + '</option>';
    }).join('');
    if (cid) $('custPick').value = cid;
    $('custBar').hidden = !all.length;
    $('custSide').hidden = !all.length;
  }

  function openCustomer(id) {
    if (!id || id === cid) { renderSide(); return; }
    var c = S.get(id);
    if (!c) { toast('العميل مش موجود'); return; }
    cid = id;
    cust = c;
    selected = {};
    try { history.replaceState(null, '', 'customer.html?id=' + encodeURIComponent(id)); } catch (e) {}
    $('missing').hidden = true;
    $('page').hidden = false;
    paintCustomer();
    $('wmText').value = c.name || '';
    renderOrders();
    renderPicker();
    paintWm();
    renderSide();
    window.scrollTo(0, 0);
  }

  $('custPick').addEventListener('change', function () { openCustomer($('custPick').value); });
  $('sideSearch').addEventListener('input', renderSide);

  renderSide();

  if (!cust) {
    $('missing').hidden = false;
    $('sideList') && renderSide();
    return;
  }
  $('page').hidden = false;
  function paintCustomer() {
    $('topName').textContent = (cust && cust.name) || 'ملف العميل';
    /* ---------- بيانات العميل ---------- */
    $('fName').value = (cust && cust.name) || '';
    $('fPhone').value = (cust && cust.phone) || '';
    $('fNote').value = (cust && cust.note) || '';
    paintWa();
  }

  /* رابط واتساب جنب خانة الموبايل — بيتحدّث مع الكتابة */
  function paintWa() {
    var a = $('fWa');
    if (!a) return;
    var l = S.waLink($('fPhone').value);
    if (l) { a.href = l; a.hidden = false; }
    else { a.removeAttribute('href'); a.hidden = true; }
  }
  if ($('fPhone')) $('fPhone').addEventListener('input', paintWa);
  paintCustomer();

  $('saveBtn').addEventListener('click', function () {
    var name = $('fName').value.trim();
    var phone = $('fPhone').value.trim();
    if (!name || !phone) { toast('الاسم والرقم مطلوبين'); return; }
    cust = S.update(cust.id, { name: name, phone: phone, note: $('fNote').value });
    $('topName').textContent = cust.name;
    toast('اتحفظ');
    renderOrders();
  });

  $('delBtn').addEventListener('click', function () {
    if (!confirm('مسح العميل «' + (cust.name || '') + '» وكل طلباته؟')) return;
    S.remove(cust.id);
    location.href = 'customers.html';
  });

  /* ---------- الطلبات ---------- */
  function renderOrders() {
    cust = S.get(cid);
    if (!cust) { $('status').textContent = 'العميل مش موجود على الجهاز ده لسه — حدّث الصفحة.'; return; }
    var orders = cust.orders || [];
    $('orderCount').textContent = orders.length;
    $('noOrders').hidden = orders.length > 0;

    $('orders').innerHTML = orders
      .map(function (o) {
        var checked = selected[o.id] ? ' checked' : '';
        return (
          '<div class="order' + (o.generatedAt ? ' done' : '') + '">' +
          '<input type="checkbox" data-sel="' + esc(o.id) + '"' + checked + ' style="width:20px;height:20px;accent-color:#2e7d5b">' +
          '<span class="info"><span class="nm">' + esc(o.subject || o.packId) + ' — ' + esc(o.grade || '') + (o.chapterTitle ? ' · ' + esc(o.chapterTitle) : '') + '</span>' +
          '<span class="meta">الترم ' + esc(termName(o.term)) + ' · ' +
          (o.generatedAt ? 'اتجهزت ' + new Date(o.generatedAt).toLocaleDateString('ar-EG') : 'لسه متجهزتش') +
          '</span></span>' +
          '<span class="acts">' +
          '<button class="btn small" data-one="' + esc(o.id) + '" type="button">تنزيل</button>' +
          '<button class="btn small ghost" data-del="' + esc(o.id) + '" type="button">حذف</button>' +
          '</span></div>'
        );
      })
      .join('');

    [].forEach.call($('orders').querySelectorAll('[data-sel]'), function (cb) {
      cb.addEventListener('change', function () {
        selected[cb.getAttribute('data-sel')] = cb.checked;
        updateSelButton();
      });
    });
    [].forEach.call($('orders').querySelectorAll('[data-one]'), function (b) {
      b.addEventListener('click', function () {
        var o = (cust.orders || []).filter(function (x) { return x.id === b.getAttribute('data-one'); })[0];
        if (o) generate([o]);
      });
    });
    [].forEach.call($('orders').querySelectorAll('[data-del]'), function (b) {
      b.addEventListener('click', function () {
        var oid = b.getAttribute('data-del');
        if (!confirm('تحذف المادة دي من طلبات العميل؟')) return;
        S.removeOrder(cust.id, oid);
        delete selected[oid];
        renderOrders();
        renderPicker();
      });
    });
    updateSelButton();
    renderPicker();
  }

  function selectedOrders() {
    return (cust.orders || []).filter(function (o) { return selected[o.id]; });
  }

  function updateSelButton() {
    var n = selectedOrders().length;
    $('prepSel').disabled = n === 0;
    $('prepSel').textContent = n ? 'تجهيز المحدد (' + n + ')' : 'تجهيز المحدد';
  }

  /* ---------- اختيار المادة والقسم ---------- */
  function chaptersOf(p) {
    if (!p) return [];
    return (p.chapters || []).slice();
  }


  /* ترتيب الملازم: العربي كله الأول، بعده الإنجليزي كله.
     وجوه كل لغة: الميكانيكا مع بعض، بعدها الموجات، بعدها التقييمات/الاختبارات/المراجعة،
     وجوه كل موضوع: شرح، بنك أسئلة، كويزات، ملخصات. */
  var KIND_ORDER = {
    'الشرح': 0, 'بنك الأسئلة': 1, 'الكويزات': 2, 'الملخصات والخرائط': 3,
    'التقييمات والأداءات': 4, 'الاختبارات الشاملة': 5, 'المراجعة النهائية': 6
  };
  function libLang(b) { return /إنجليزي/.test(String((b && b.title) || '')) ? 1 : 0; }
  function libTopic(b) {
    var t = String((b && b.title) || '');
    if (/ميكانيكا/.test(t)) return 0;
    if (/موجات/.test(t)) return 1;
    return 2;
  }
  function libKind(b) {
    var k = KIND_ORDER[b && b.kind];
    return k === undefined ? 9 : k;
  }
  function libIsPhy(b) { return /فيزياء/.test(String((b && b.subject) || '')); }
  function libSort(a, b) {
    var d = libLang(a) - libLang(b);
    if (d) return d;
    if (libIsPhy(a) && libIsPhy(b)) {
      d = libTopic(a) - libTopic(b);
      if (d) return d;
      d = libKind(a) - libKind(b);
      if (d) return d;
    }
    return (a.part || 0) - (b.part || 0);
  }

  var GRADE_RANK = { p1: 1, p2: 2, p3: 3, p4: 4, p5: 5, p6: 6, s1: 7, s2: 8, s3: 9, b1: 10, b2: 11 };

  function libPacks() {
    if (!LIB.length) return [];
    var groups = {};
    var order = [];
    LIB.forEach(function (b) {
      var s = b.subject || 'ملازم';
      var g = b.gradeKey || '';
      var key = s + '|' + g;
      if (!groups[key]) {
        groups[key] = { subject: s, gradeKey: g, grade: b.grade || '', books: [] };
        order.push(key);
      }
      groups[key].books.push(b);
    });
    return order.map(function (key) {
      var grp = groups[key];
      var books = grp.books.slice().sort(libSort);
      var pages = books.reduce(function (a, b) { return a + (b.pages || 0); }, 0);
      return {
        id: 'library:' + grp.subject + ':' + grp.gradeKey,
        isLibrary: true,
        subjectName: grp.subject,
        gradeName: grp.grade,
        gradeKey: grp.gradeKey,
        term: 1,
        pages: pages,
        chapters: books.map(function (b) {
          return { id: b.id, title: libName(b), pages: b.pages, libraryId: b.id, grade: b.grade,
                   detail: DET[b.id] || null };
        })
      };
    }).sort(function (a, b) {
      return (GRADE_RANK[a.gradeKey] || 99) - (GRADE_RANK[b.gradeKey] || 99);
    });
  }

  function allPacks() {
    return packs.concat(libPacks());
  }

  function pickLabel(p) {
    if (p.isLibrary) return p.subjectName + ' — ' + (p.gradeName || '') + ' — ملازم جاهزة (PDF)';
    return p.subjectName + ' — ' + p.gradeName + ' — الترم ' + termName(p.term);
  }

  var pickTouched = false;

  function renderPicker() {
    var sel = $('pickPack');
    if (!sel) return;
    var prev = sel.value;
    var list = allPacks();
    if (!list.length) {
      sel.innerHTML = '<option value="">مفيش مواد</option>';
      $('noAvailable').hidden = false;
      $('pickChapters').innerHTML = '';
      $('addPick').disabled = true;
      return;
    }
    $('noAvailable').hidden = true;
    $('addPick').disabled = false;
    sel.innerHTML = list
      .map(function (p) {
        return '<option value="' + esc(p.id) + '">' + esc(pickLabel(p)) + '</option>';
      })
      .join('');
    if (prev && pickTouched && list.some(function (p) { return p.id === prev; })) sel.value = prev;
    else sel.value = list[0].id;
    renderChapters();
  }

  var pickSel = {};

  function paintPickCount() {
    var n = Object.keys(pickSel).length;
    if ($('pickCount')) $('pickCount').textContent = n;
    $('addPick').disabled = n === 0;
    $('addPick').textContent = n ? 'أضف المحدد للطلبات (' + n + ')' : 'أضف المحدد للطلبات';
  }

  function renderChapters() {
    var box = $('pickChapters');
    if (!box) return;
    var p = allPacks().filter(function (x) { return x.id === $('pickPack').value; })[0];
    var have = {};
    (cust.orders || []).forEach(function (o) {
      if (o.packId === (p && p.id)) have[o.chapter || ''] = true;
    });
    var list = p && p.isLibrary
      ? chaptersOf(p)
      : [{ id: '', title: 'الملزمة كاملة', pages: p ? p.pages : 0 }].concat(chaptersOf(p));
    box.innerHTML = list.map(function (c) {
      var done = !!have[c.id || ''];
      var on = !!pickSel[c.id || ''] && !done;
      var lb = c.libraryId ? libById[c.libraryId] : null;
      var nameTxt = lb ? shortLine(lb) : c.title;
      return '<label class="pickItem' + (done ? ' done' : '') + (on ? ' on' : '') + '">' +
        '<input type="checkbox" data-ch="' + esc(c.id) + '"' + (on ? ' checked' : '') + (done ? ' disabled' : '') + '>' +
        '<span class="pickTxt"><span class="pickName">' + esc(nameTxt) + (c.pages ? ' — ' + c.pages + ' صفحة' : '') + (done ? ' ✓ اتضاف' : '') + '</span></span>' +
        '</label>';
    }).join('') || '<p class="empty">مفيش أقسام.</p>';
    [].forEach.call(box.querySelectorAll('input[data-ch]'), function (cb) {
      cb.addEventListener('change', function () {
        var k = cb.getAttribute('data-ch');
        if (cb.checked) pickSel[k] = true; else delete pickSel[k];
        if (cb.parentNode && cb.parentNode.classList) cb.parentNode.classList.toggle('on', cb.checked);
        paintPickCount();
      });
    });
    paintPickCount();
  }

  $('pickPack').addEventListener('change', function () {
    pickTouched = true;
    pickSel = {};
    renderChapters();
  });

  $('pickAll').addEventListener('click', function () {
    [].forEach.call($('pickChapters').querySelectorAll('input[data-ch]'), function (cb) {
      if (cb.disabled) return;
      cb.checked = true;
      pickSel[cb.getAttribute('data-ch')] = true;
      if (cb.parentNode && cb.parentNode.classList) cb.parentNode.classList.add('on');
    });
    paintPickCount();
  });

  $('pickNone').addEventListener('click', function () {
    pickSel = {};
    renderChapters();
  });

  $('addPick').addEventListener('click', function () {
    var p = allPacks().filter(function (x) { return x.id === $('pickPack').value; })[0];
    if (!p) { toast('اختار مادة'); return; }
    var ids = Object.keys(pickSel);
    if (!ids.length) { toast('علّم على قسم واحد على الأقل'); return; }
    var chapters = chaptersOf(p);
    var batch = ids.map(function (id) {
      var ch = id ? chapters.filter(function (c) { return c.id === id; })[0] : null;
      return {
        packId: p.id,
        chapter: ch ? ch.id : '',
        chapterTitle: ch ? ch.title : '',
        libraryId: ch && ch.libraryId ? ch.libraryId : '',
        grade: ch && ch.grade ? ch.grade : p.gradeName,
        subject: p.subjectName,
        term: p.term
      };
    }).filter(function (o) { return !p.isLibrary || o.chapter; });
    if (!batch.length) { toast('اختار الملزمة'); return; }
    S.addOrders(cust.id, batch);
    toast(batch.length === 1 ? 'اتضاف قسم واحد' : 'اتضافوا ' + batch.length + ' أقسام');
    pickSel = {};
    renderOrders();
  });

  /* ---------- العلامة المائية ---------- */
  var wm = S.getWm();

  function paintPreview() {
    if (!window.Zaker || !window.Zaker.paintWatermark) return;
    window.Zaker.paintWatermark($('wmLayer'), {
      text: ($('wmText').value || '').trim(),
      img: wm.image,
      withText: wm.withText !== false,
      angle: wm.angle,
      size: wm.size,
      pos: wm.pos,
      opacity: wm.opacity,
      style: wm.style,
      repeat: wm.repeat,
      cols: wm.cols,
      rows: wm.rows
    });
  }

  /* بصمة إعدادات العلامة المائية: لو اتغيرت، أي طلب متجهّز قبل كده لازم
     يتبني تاني لوحده — من غير ما المستخدم يفتكر يضغط «أعد تجهيز». */
  function wmSignature() {
    var img = wm.image || '';
    return [
      wm.angle, wm.size, wm.pos, wm.opacity, wm.style, wm.repeat, wm.cols, wm.rows,
      wm.withText === false ? '0' : '1',
      img ? img.length + ':' + img.slice(-24) : '',
      ($('wmText').value || '').trim(),
      (cust && cust.name) || '',
      (cust && cust.phone) || ''
    ].join('|');
  }

  function paintWm() {
    $('wmAngle').value = wm.angle;
    $('wmAngleVal').textContent = wm.angle + '°';
    $('wmSize').value = wm.size;
    $('wmSizeVal').textContent = wm.size + '%';
    $('wmOpacity').value = wm.opacity;
    $('wmOpacityVal').textContent = wm.opacity + '%';
    [].forEach.call($('wmGrid').querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-pos') === wm.pos);
    });
    [].forEach.call($('wmStyleGrid').querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-style') === wm.style);
    });
    [].forEach.call($('wmRepeatGrid').querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-repeat') === wm.repeat);
    });
    $('wmCols').value = wm.cols;
    $('wmRows').value = wm.rows;
    $('wmRepeatBox').hidden = wm.repeat !== 'grid';
    $('wmAscii').checked = !!wm.ascii;
    if ($('wmWithText')) $('wmWithText').checked = wm.withText !== false;
    paintPreview();
    if (wm.image) {
      $('wmPreview').hidden = false;
      $('wmPreviewImg').src = wm.image;
    } else {
      $('wmPreview').hidden = true;
      $('wmPreviewImg').removeAttribute('src');
    }
  }

  $('wmAngle').addEventListener('input', function () {
    wm = S.setWm({ angle: Number(this.value) });
    paintWm();
  });
  $('wmSize').addEventListener('input', function () {
    wm = S.setWm({ size: Number(this.value) });
    paintWm();
  });

  $('wmOpacity').addEventListener('input', function () {
    wm = S.setWm({ opacity: Number(this.value) });
    paintWm();
  });

  $('wmText').addEventListener('input', paintPreview);

  if ($('wmWithText')) {
    $('wmWithText').addEventListener('change', function () {
      wm = S.setWm({ withText: !!this.checked });
      paintWm();
    });
  }

  $('wmStyleGrid').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-style]');
    if (!b) return;
    wm = S.setWm({ style: b.getAttribute('data-style') });
    paintWm();
  });

  $('wmRepeatGrid').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-repeat]');
    if (!b) return;
    wm = S.setWm({ repeat: b.getAttribute('data-repeat') });
    paintWm();
  });

  function clampNum(v, lo, hi, dflt) {
    var n = parseInt(v, 10);
    if (!isFinite(n)) return dflt;
    return Math.max(lo, Math.min(hi, n));
  }
  $('wmCols').addEventListener('change', function () {
    wm = S.setWm({ cols: clampNum(this.value, 1, 6, 3) });
    paintWm();
  });
  $('wmRows').addEventListener('change', function () {
    wm = S.setWm({ rows: clampNum(this.value, 1, 8, 4) });
    paintWm();
  });
  $('wmGrid').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-pos]');
    if (!b) return;
    wm = S.setWm({ pos: b.getAttribute('data-pos') });
    paintWm();
  });

  $('wmAscii').addEventListener('change', function () {
    wm = S.setWm({ ascii: !!this.checked });
  });

  $('wmImg').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 900;
        var w = im.width;
        var h = im.height;
        if (w > max) { h = Math.round((h * max) / w); w = max; }
        var cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        cv.getContext('2d').drawImage(im, 0, 0, w, h);
        wm = S.setWm({ image: cv.toDataURL('image/jpeg', 0.85) });
        paintWm();
        toast('اتحفظت الصورة');
      };
      im.src = String(r.result);
    };
    r.readAsDataURL(f);
  });

  $('wmClear').addEventListener('click', function () {
    wm = S.setWm({ image: '' });
    $('wmImg').value = '';
    paintWm();
    toast('اتشالت الصورة');
  });

  /* ---------- ملازم جاهزة (PDF من مكتبة المدرس) ---------- */
  var LIB = [];
  var DET = {};
  var libById = {};


  /* سطر قصير واحد على الكارت: نوع الملف (لغة) — الصف — الجزء — الوحدة */
  var KIND_SHORT = {
    'الشرح': 'شرح', 'بنك الأسئلة': 'بنك أسئلة', 'الكويزات': 'كويزات',
    'الملخصات والخرائط': 'ملخصات', 'التقييمات والأداءات': 'تقييمات وأداءات',
    'الاختبارات الشاملة': 'اختبارات شاملة', 'المراجعة النهائية': 'مراجعة نهائية',
    'تمارين على المقرر': 'تمارين', '٣٠ اختباراً شاملاً': '٣٠ اختبار شامل',
    'ملخص المنهج والخرائط الذهنية': 'ملخص المنهج', 'نماذج الإجابة': 'نماذج الإجابة',
    'الملزمة الكاملة': 'الملزمة الكاملة', 'ملف الإجابات': 'ملف الإجابات'
  };
  var ORD = { 1: 'الأول', 2: 'الثاني', 3: 'الثالث', 4: 'الرابع', 5: 'الخامس', 6: 'السادس', 7: 'السابع', 8: 'الثامن' };
  function hasEnglish(subject) {
    for (var i = 0; i < LIB.length; i++) {
      if (LIB[i].subject === subject && /إنجليزي/.test(String(LIB[i].title || ''))) return true;
    }
    return false;
  }
  function shortLine(b) {
    if (!b) return '';
    var t = String(b.title || '');
    var kind = KIND_SHORT[b.kind] || b.kind || '';
    var lang = '';
    if (hasEnglish(b.subject)) lang = /إنجليزي/.test(t) ? ' (إنجليزي)' : ' (عربي)';
    var topic = /ميكانيكا/.test(t) ? 'الميكانيكا' : (/موجات/.test(t) ? 'الموجات' : '');
    var part = topic
      ? (topic === 'الميكانيكا' ? 'الجزء الأول' : 'الجزء الثاني')
      : (b.part && ORD[b.part] ? 'الجزء ' + ORD[b.part] : '');
    var bits = [kind + lang];
    if (b.grade) bits.push(b.grade);
    if (part) bits.push(part);
    if (topic) bits.push(topic);
    return bits.join(' — ');
  }

  function libName(b) {
    return b.grade + ' — ج' + b.part + ' ' + b.kind + (/إنجليزي/.test(b.title || '') ? ' (إنجليزي)' : '');
  }

  Promise.all([
    fetch('library/index.json', { cache: 'no-cache' })
      .then(function (r) { return r.json(); }).catch(function () { return null; }),
    fetch('library/phy-details.json', { cache: 'no-cache' })
      .then(function (r) { return r.json(); }).catch(function () { return null; })
  ]).then(function (res) {
    var d = res[0], dd = res[1];
    LIB = (d && d.booklets) || [];
    DET = (dd && dd.booklets) || {};
    LIB.forEach(function (b) { libById[b.id] = b; });
    renderPicker();
  });

  /* ---------- تجهيز الملازم ---------- */
  var busy = false;

  function setBusy(on) {
    busy = on;
    $('prepAll').disabled = on;
    $('prepSel').disabled = on || selectedOrders().length === 0;
  }

  /* شريط التجهيز: نسبة حقيقية بتتحرك مع كل صفحة، مش مع كل ملف بس */
  var job = null;

  function fmtSecs(ms) {
    var s = Math.round(ms / 1000);
    if (s < 60) return s + ' ثانية';
    return Math.floor(s / 60) + ' دقيقة' + (s % 60 ? ' و' + (s % 60) + ' ثانية' : '');
  }

  function overallPct() {
    if (!job || !job.totalFiles) return 0;
    var within = job.curPages ? Math.min(1, (job.curPage || 0) / job.curPages) : 0;
    var frac = (job.doneFiles + within) / job.totalFiles;
    return Math.max(0, Math.min(99, Math.round(frac * 100)));
  }

  function etaText() {
    if (!job) return '';
    var pct = overallPct();
    if (pct < 4) return '';
    var elapsed = Date.now() - job.startedAt;
    var remaining = (elapsed / pct) * (100 - pct);
    if (!isFinite(remaining) || remaining <= 0) return '';
    return ' · باقي حوالي ' + fmtSecs(remaining);
  }

  function paintProgress(detail) {
    var pct = overallPct();
    $('progBar').style.width = pct + '%';
    $('progPct').textContent = pct + '%';
    $('status').textContent = detail + etaText();
  }

  function progress(done, total, label, page, pages) {
    if (job) {
      job.doneFiles = done;
      if (pages) { job.curPages = pages; job.curPage = page || 0; }
    }
    var t = 'ملف ' + Math.min(done + 1, total) + ' من ' + total;
    if (label) t += ' — ' + label;
    if (page && pages) t += ' · صفحة ' + page + ' من ' + pages;
    paintProgress(t);
  }

  /* تنزيل ملف الـPDF الجاهز مع تتبّع البايتات عشان الشريط يتحرك فعلاً */
  function fetchBlobWithProgress(url, onFrac) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var total = Number(r.headers.get('content-length') || 0);
      if (!r.body || !r.body.getReader || !total) return r.blob();
      var reader = r.body.getReader();
      var chunks = [];
      var got = 0;
      function pump() {
        return reader.read().then(function (res) {
          if (res.done) return new Blob(chunks, { type: r.headers.get('content-type') || 'application/pdf' });
          chunks.push(res.value);
          got += res.value.length;
          if (onFrac) onFrac(Math.min(1, got / total));
          return pump();
        });
      }
      return pump();
    });
  }

  /* ختم ملفات الملازم الجاهزة ببيانات العميل */
  function stampBlob(blob, book) {
    if (!window.ZakerStamp) return Promise.resolve(blob);
    return blob.arrayBuffer()
      .then(function (buf) {
        return window.ZakerStamp.stampPdf(buf, {
          layout: (book && book.stampLayout) || '',
          cover: (book && book.stampCover) || null,
          name: (cust && cust.name) || '',
          phone: (cust && cust.phone) || '',
          wmText: ($('wmText').value || '').trim(),
          wmImage: wm.image,
          withText: wm.withText !== false,
          wmAngle: wm.angle,
          wmSize: wm.size,
          wmOpacity: wm.opacity
        });
      })
      .then(function (bytes) { return new Blob([bytes], { type: 'application/pdf' }); })
      .catch(function () { return blob; });
  }

  /* ---------- تنزيل منظم: فولدر باسم العميل أو ملف مضغوط واحد ---------- */
  var dirHandle = null;
  var DB_NAME = 'zaker-fs';

  /* نسخة 2: بنتأكد إن المخزن موجود، لأن قاعدة قديمة من غير المخزن كانت
     بتخلي الحفظ يفشل في صمت، والفولدر يضيع بعد كل ريفريش. */
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, 2);
      r.onupgradeneeded = function () {
        var db = r.result;
        if (!db.objectStoreNames.contains('h')) db.createObjectStore('h');
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
      r.onblocked = function () { rej(new Error('blocked')); };
    });
  }

  function saveDirHandle(h) {
    try { localStorage.setItem('zaker.dir.name', h.name || ''); } catch (e) {}
    return idb()
      .then(function (db) {
        return new Promise(function (res, rej) {
          var tx = db.transaction('h', 'readwrite');
          tx.objectStore('h').put(h, 'dl');
          tx.oncomplete = function () { res(true); };
          tx.onerror = tx.onabort = function () { rej(tx.error || new Error('tx')); };
        });
      })
      .catch(function () { return false; });
  }

  function loadDirHandle() {
    return idb().then(function (db) {
      return new Promise(function (res) {
        var tx = db.transaction('h', 'readonly');
        var g = tx.objectStore('h').get('dl');
        g.onsuccess = function () { res(g.result || null); };
        g.onerror = function () { res(null); };
      });
    }).catch(function () { return null; });
  }

  function folderName() {
    return String((cust && cust.name) || 'عميل').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60) || 'عميل';
  }

  function dirLabel() {
    if (!$('dirName')) return;
    if (!dirHandle) {
      $('dirName').textContent = 'ملف مضغوط واحد باسم العميل';
      return;
    }
    var nm = dirHandle.name || '';
    if (!nm) { try { nm = localStorage.getItem('zaker.dir.name') || ''; } catch (e) { nm = ''; } }
    var txt = 'فولدر «' + (nm || 'اللي اخترته') + '» ← فولدر باسم العميل';
    $('dirName').textContent = txt;
    if (dirHandle.queryPermission) {
      dirHandle.queryPermission({ mode: 'readwrite' }).then(function (st) {
        if (st !== 'granted') $('dirName').textContent = txt + ' · محتاج إذن، هيطلبه أول تنزيل';
      }).catch(function () {});
    }
  }

  function pickFolder() {
    if (!window.showDirectoryPicker) {
      toast('المتصفح ده مابيدعمش اختيار فولدر — هينزلوا في ملف مضغوط واحد');
      return Promise.resolve(null);
    }
    return window.showDirectoryPicker({ mode: 'readwrite', id: 'zaker-dl' })
      .then(function (h) {
        dirHandle = h;
        return saveDirHandle(h).then(function (saved) {
          dirLabel();
          if (saved) {
            toast('تمام، الملفات هتنزل في فولدر باسم العميل جوه «' + (h.name || 'الفولدر') + '»');
          } else {
            toast('اخترت «' + (h.name || 'الفولدر') + '» — بس المتصفح مش قادر يفتكره بعد الريفريش، هتختاره تاني');
          }
          return h;
        });
      })
      .catch(function (e) {
        if (e && e.name === 'AbortError') return null;
        toast('المتصفح مسمحش باختيار الفولدر');
        return null;
      });
  }

  var permPromise = null;

  /* طلب الإذن لازم يحصل جوه ضغطة المستخدم نفسها. لو استنينا لحد ما الملف
     يخلص، المتصفح بيرفض الطلب من غير ما يظهر أي رسالة، والملفات تنزل في
     التنزيلات بدل فولدر العميل. */
  function primeDirPermission() {
    if (!dirHandle || !dirHandle.requestPermission) return;
    try {
      permPromise = dirHandle.requestPermission({ mode: 'readwrite' })
        .then(function (st) { return st === 'granted'; })
        .catch(function () { return false; });
    } catch (e) { permPromise = null; }
  }

  function ensureDirPermission() {
    if (!dirHandle) return Promise.resolve(false);
    if (!dirHandle.queryPermission) return Promise.resolve(true);
    var first = permPromise || Promise.resolve(null);
    return first
      .then(function () { return dirHandle.queryPermission({ mode: 'readwrite' }); })
      .then(function (st) {
        if (st === 'granted') return true;
        return dirHandle.requestPermission({ mode: 'readwrite' }).then(function (st2) { return st2 === 'granted'; });
      })
      .catch(function () { return false; });
  }

  function writeToFolder(files) {
    return ensureDirPermission().then(function (ok) {
      if (!ok || !dirHandle) return false;
      return dirHandle.getDirectoryHandle(folderName(), { create: true }).then(function (sub) {
        return files.reduce(function (chain, f) {
          return chain.then(function () {
            return sub.getFileHandle(f.name, { create: true })
              .then(function (fh) { return fh.createWritable(); })
              .then(function (w) { return w.write(f.blob).then(function () { return w.close(); }); });
          });
        }, Promise.resolve());
      }).then(function () { return true; }).catch(function () { return false; });
    });
  }

  /* ZIP بسيط (تخزين بدون ضغط — الـPDF مضغوط أصلاً) عشان الموبايل */
  var CRC_T = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function zipStore(files) {
    return Promise.all(files.map(function (f) {
      return f.blob.arrayBuffer().then(function (b) { return { name: f.name, data: new Uint8Array(b) }; });
    })).then(function (list) {
      var enc = new TextEncoder();
      var parts = [];
      var central = [];
      var offset = 0;
      function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
      function u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }
      list.forEach(function (f) {
        var nb = enc.encode(f.name);
        var crc = crc32(f.data);
        var head = [0x50, 0x4b, 0x03, 0x04].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
          u32(crc), u32(f.data.length), u32(f.data.length), u16(nb.length), u16(0));
        parts.push(new Uint8Array(head), nb, f.data);
        central.push({ nb: nb, crc: crc, size: f.data.length, off: offset });
        offset += head.length + nb.length + f.data.length;
      });
      var cdParts = [];
      var cdLen = 0;
      central.forEach(function (c) {
        var rec = [0x50, 0x4b, 0x01, 0x02].concat(u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
          u32(c.crc), u32(c.size), u32(c.size), u16(c.nb.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.off));
        cdParts.push(new Uint8Array(rec), c.nb);
        cdLen += rec.length + c.nb.length;
      });
      var end = [0x50, 0x4b, 0x05, 0x06].concat(u16(0), u16(0), u16(central.length), u16(central.length),
        u32(cdLen), u32(offset), u16(0));
      return new Blob(parts.concat(cdParts, [new Uint8Array(end)]), { type: 'application/zip' });
    });
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 5000);
  }

  function deliver(files) {
    if (!files.length) return Promise.resolve('');
    if (!dirHandle) {
      if (files.length === 1) {
        saveBlob(files[0].blob, files[0].name);
        return Promise.resolve('نزل ملف واحد');
      }
      return zipStore(files).then(function (zip) {
        saveBlob(zip, folderName() + ' - ملازم ذاكر.zip');
        return 'نزلوا في ملف مضغوط واحد باسم العميل';
      });
    }
    /* الفولدر المختار بيلزم حتى لو الملف واحد — قبل كده كان الملف الواحد
       بينزل في التنزيلات ويتجاهل الفولدر. */
    return writeToFolder(files).then(function (ok) {
      if (ok) {
        return (files.length === 1 ? 'اتحفظ في فولدر «' : 'اتحفظوا في فولدر «') +
          folderName() + '» جوه «' + dirHandle.name + '»';
      }
      var back = 'مقدرتش أكتب في فولدر «' + dirHandle.name + '» — دوس «اختار فولدر التحميل» تاني';
      if (files.length === 1) {
        saveBlob(files[0].blob, files[0].name);
        return back + ' · نزل ملف واحد في التنزيلات';
      }
      return zipStore(files).then(function (zip) {
        saveBlob(zip, folderName() + ' - ملازم ذاكر.zip');
        return back + ' · نزلوا في ملف مضغوط';
      });
    });
  }

  /* السيرفر بيعمل الـPDF الأول؛ لو وقع أو الرصيد خلص بيكمّل على الجهاز في نفس اللحظة.
     كل تجهيز بيجرّب السيرفر من جديد، فبيرجع له لوحده أول ما يرجع شغال. */
  var srv = { fails: 0, down: false };

  function tryServerPdf(o, opts, label) {
    if (srv.down) return Promise.reject(new Error('server_off'));
    if (!S.token || !S.token() || !S.apiBase) return Promise.reject(new Error('no_token'));
    var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 60000) : null;
    paintProgress('بنجهّز ' + label + ' على السيرفر…');
    return fetch(S.apiBase + '/api/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.token() },
      body: JSON.stringify({
        packId: o.packId,
        chapter: o.chapter || '',
        teacher: opts.teacher,
        phone: opts.phone,
        wmAngle: opts.wmAngle,
        wmSize: opts.wmSize,
        wmPos: opts.wmPos,
        wmOpacity: opts.wmOpacity,
        wmStyle: opts.wmStyle,
        wmRepeat: opts.wmRepeat,
        wmCols: opts.wmCols,
        wmRows: opts.wmRows,
        wmWithText: opts.wmWithText !== false,
        wmImage: opts.wmImage || '',
        wmText: opts.watermark || ''
      }),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('server_' + r.status);
      return r.blob();
    }).then(function (b) {
      if (!b || b.size < 2000) throw new Error('server_empty');
      if (timer) clearTimeout(timer);
      srv.fails = 0;
      return b;
    }).catch(function (e) {
      if (timer) clearTimeout(timer);
      srv.fails++;
      if (srv.fails >= 2) srv.down = true;
      throw e;
    });
  }

  function generate(orders) {
    if (busy || !orders.length) return;
    primeDirPermission();
    var buildSig = wmSignature();
    setBusy(true);
    var total = orders.length;
    var done = 0;
    var failed = [];
    var made = [];
    job = { startedAt: Date.now(), totalFiles: total, doneFiles: 0, curPages: 0, curPage: 0 };
    srv.down = false;
    srv.fails = 0;
    $('progBar').style.width = '0%';
    $('progPct').textContent = '0%';
    $('status').textContent = 'ببدأ…';

    function next() {
      if (!orders.length) {
        $('progBar').style.width = '100%';
        $('progPct').textContent = '100%';
        job = null;
        var msg = 'خلصت — ' + done + ' ملف';
        if (failed.length) msg += ' · فشل: ' + failed.join('، ');
        $('status').textContent = msg + ' · بجهّز التنزيل…';
        deliver(made.slice()).then(function (note) {
          $('status').textContent = msg + (note ? ' · ' + note : '');
          toast(note || 'الملفات جاهزة');
          setBusy(false);
          renderOrders();
        });
        return;
      }
      var o = orders.shift();
      var label = (o.subject || o.packId) + ' — ' + (o.grade || '') + (o.chapterTitle ? ' · ' + o.chapterTitle : '');
      if (o.libraryId) {
        var book = LIB.filter(function (b) { return b.id === o.libraryId; })[0];
        progress(done, total, 'بنزّل ' + label + '…', 0, 0);
        if (!book) {
          failed.push(label + ' (الملزمة مش موجودة)');
          done++;
          return next();
        }
        fetchBlobWithProgress(book.file, function (f) {
          if (job) { job.curPages = 1; job.curPage = f; }
          paintProgress('بنزّل ' + label + '… ' + Math.round(f * 100) + '%');
        })
          .then(function (blob) {
            var nm = window.ZakerPDF.fileName({
              teacher: cust.name,
              subject: book.subject,
              grade: book.grade,
              term: '',
              chapter: 'ج' + book.part + ' ' + book.kind
            });
            paintProgress('بختم بيانات العميل على ' + label + '…');
            return stampBlob(blob, book).then(function (out) {
              made.push({ name: nm + '.pdf', blob: out });
              S.markGenerated(cust.id, o.id, buildSig);
              done++;
            });
          })
          .catch(function (err) {
            failed.push(label + ' (' + (err && err.message ? err.message : 'خطأ') + ')');
          })
          .then(function () { return new Promise(function (r) { setTimeout(r, 500); }); })
          .then(next);
        return;
      }
      progress(done, total, 'بجهّز ' + label + '…', 0, 0);
      var opts = {
        teacher: cust.name,
        phone: cust.phone,
        watermark: ($('wmText').value || '').trim(),
        wmImage: wm.image,
        wmWithText: wm.withText !== false,
        wmAngle: wm.angle,
        wmSize: wm.size,
        wmPos: wm.pos,
        wmOpacity: wm.opacity,
        wmStyle: wm.style,
        wmRepeat: wm.repeat,
        wmCols: wm.cols,
        wmRows: wm.rows,
        chapter: o.chapter || ''
      };
      tryServerPdf(o, opts, label)
        .then(function (blob) {
          return { blob: blob, viaServer: true };
        })
        .catch(function () {
          return window.ZakerPDF.build(o.packId, opts, function (i, n) {
            progress(done, total, 'بجهّز ' + label + '…', i, n);
          }).then(function (res) {
            return { blob: res.blob, viaServer: false };
          });
        })
        .then(function (res) {
          var fname = window.ZakerPDF.fileName({
            teacher: cust.name,
            subject: o.subject,
            grade: o.grade,
            term: 'الترم ' + termName(o.term),
            ascii: !!wm.ascii,
            packId: o.packId,
            chapter: o.chapterTitle || '',
            phone: cust.phone
          });
          if (job) { job.curPages = 1; job.curPage = 1; }
          paintProgress('جهّزت ' + label + '…');
          made.push({ name: fname + '.pdf', blob: res.blob });
          S.markGenerated(cust.id, o.id, buildSig);
          done++;
          return new Promise(function (r) { setTimeout(r, 450); });
        })
        .catch(function (err) {
          failed.push(label + ' (' + (err && err.message ? err.message : 'خطأ') + ')');
        })
        .then(next);
    }

    next();
  }

  $('prepAll').addEventListener('click', function () {
    var all = (cust.orders || []).slice();
    if (!all.length) { toast('مفيش مواد في الطلبات'); return; }
    var sig = wmSignature();
    var fresh = all.filter(function (o) { return !o.generatedAt || o.wmSig !== sig; });
    if (!fresh.length) {
      $('progBar').style.width = '100%';
      $('progPct').textContent = '100%';
      $('status').textContent = 'كله متجهّز — ' + all.length + ' ملف بنفس الإعدادات · مفيش حاجة جديدة';
      toast('كله متجهّز بنفس الإعدادات — استخدم «أعد تجهيز الكل» لو عايز تعيده');
      return;
    }
    if (fresh.length < all.length) {
      toast('هجهّز ' + fresh.length + ' لأن إعدادات العلامة اتغيرت، و' + (all.length - fresh.length) + ' زي ما هما');
    }
    generate(fresh);
  });

  if ($('pickDir')) {
    $('pickDir').addEventListener('click', function () { pickFolder(); });
  }
  loadDirHandle().then(function (h) {
    if (h) { dirHandle = h; }
    dirLabel();
  });

  if ($('prepRedo')) {
    $('prepRedo').addEventListener('click', function () {
      var all = (cust.orders || []).slice();
      if (!all.length) { toast('مفيش مواد في الطلبات'); return; }
      generate(all);
    });
  }

  $('prepSel').addEventListener('click', function () {
    generate(selectedOrders());
  });

  /* ---------- تحميل فهرس المحتوى ---------- */
  fetch('content/index.json', { cache: 'no-cache' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (data) {
      packs = data.packs || [];
      renderOrders();
      paintWm();
    })
    .catch(function () {
      $('status').textContent = 'مش قادر أحمّل قائمة المواد. حدّث الصفحة.';
      paintWm();
    });

  /* ---------- مزامنة + دخول ---------- */
  S.init().then(function (s) {
    cust = cid ? S.get(cid) : null;
    renderSide();
    if (cust) {
      paintCustomer();
      renderOrders();
    }
    if (s.needLogin) {
      S.showLogin(function () {
        S.init().then(function () {
          cust = cid ? S.get(cid) : null;
          renderSide();
          if (cust) {
            paintCustomer();
            renderOrders();
            toast('اتزامن');
          }
        });
      });
    }
  });
})();
