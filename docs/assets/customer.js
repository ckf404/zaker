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
          return '<button class="sideItem' + (c.id === cid ? ' on' : '') + '" type="button" data-go="' + esc(c.id) + '">' +
            '<span class="nm">' + esc(c.name || 'بدون اسم') + '</span>' +
            '<span class="mt">' + esc(c.phone || '') + (n ? ' · ' + n + ' طلب' : '') + '</span>' +
            '</button>';
        }).join('')
      : '<p class="empty">مفيش عميل بالاسم ده.</p>';
    [].forEach.call($('sideList').querySelectorAll('[data-go]'), function (b) {
      b.addEventListener('click', function () { openCustomer(b.getAttribute('data-go')); });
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
    if (!$('wmText').value) $('wmText').value = (cust && cust.name) || '';
  }
  paintCustomer();

  $('saveBtn').addEventListener('click', function () {
    var name = $('fName').value.trim();
    var phone = $('fPhone').value.trim();
    if (!name || !phone) { toast('الاسم والرقم مطلوبين'); return; }
    cust = S.update(cust.id, { name: name, phone: phone, note: $('fNote').value });
    $('topName').textContent = cust.name;
    if (!$('wmText').value.trim()) $('wmText').value = cust.name;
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

  function libPack() {
    if (!LIB.length) return null;
    var pages = LIB.reduce(function (a, b) { return a + (b.pages || 0); }, 0);
    return {
      id: 'library',
      isLibrary: true,
      subjectName: 'اللغة العربية',
      gradeName: 'ملازم جاهزة (PDF)',
      term: 1,
      pages: pages,
      chapters: LIB.map(function (b) {
        return { id: b.id, title: libName(b), pages: b.pages, libraryId: b.id, grade: b.grade };
      })
    };
  }

  function allPacks() {
    var lp = libPack();
    return lp ? packs.concat([lp]) : packs.slice();
  }

  function pickLabel(p) {
    if (p.isLibrary) return 'اللغة العربية — ملازم جاهزة (PDF)';
    return p.subjectName + ' — ' + p.gradeName + ' — الترم ' + termName(p.term);
  }

  function renderPicker() {
    var sel = $('pickPack');
    if (!sel) return;
    var prev = sel.value;
    var list = allPacks();
    if (!list.length) {
      sel.innerHTML = '<option value="">مفيش مواد</option>';
      $('noAvailable').hidden = false;
      $('pickChapter').innerHTML = '<option value="">—</option>';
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
    if (prev && list.some(function (p) { return p.id === prev; })) sel.value = prev;
    renderChapters();
  }

  function renderChapters() {
    var sel = $('pickChapter');
    if (!sel) return;
    var p = allPacks().filter(function (x) { return x.id === $('pickPack').value; })[0];
    var have = {};
    (cust.orders || []).forEach(function (o) {
      if (o.packId === (p && p.id)) have[o.chapter || ''] = true;
    });
    var list = p && p.isLibrary
      ? chaptersOf(p)
      : [{ id: '', title: 'الملزمة كاملة', pages: p ? p.pages : 0 }].concat(chaptersOf(p));
    sel.innerHTML = list
      .map(function (c) {
        var added = have[c.id || ''];
        return '<option value="' + esc(c.id) + '"' + (added ? ' disabled' : '') + '>' +
          esc(c.title) + (c.pages ? ' — ' + c.pages + ' صفحة' : '') + (added ? ' ✓ اتضاف' : '') +
          '</option>';
      })
      .join('');
  }

  $('pickPack').addEventListener('change', renderChapters);

  $('addPick').addEventListener('click', function () {
    var p = allPacks().filter(function (x) { return x.id === $('pickPack').value; })[0];
    if (!p) { toast('اختار مادة'); return; }
    var cid2 = $('pickChapter').value;
    var ch = cid2 ? chaptersOf(p).filter(function (c) { return c.id === cid2; })[0] : null;
    if (p.isLibrary && !ch) { toast('اختار الملزمة'); return; }
    S.addOrders(cust.id, [{
      packId: p.id,
      chapter: ch ? ch.id : '',
      chapterTitle: ch ? ch.title : '',
      libraryId: ch && ch.libraryId ? ch.libraryId : '',
      grade: ch && ch.grade ? ch.grade : p.gradeName,
      subject: p.subjectName,
      term: p.term
    }]);
    toast(ch ? 'اتضاف: ' + ch.title : 'اتضافت الملزمة كاملة');
    renderOrders();
  });

  /* ---------- العلامة المائية ---------- */
  var wm = S.getWm();

  function paintPreview() {
    if (!window.Zaker || !window.Zaker.paintWatermark) return;
    window.Zaker.paintWatermark($('wmLayer'), {
      text: ($('wmText').value || (cust && cust.name) || '').trim(),
      img: wm.image,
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

  function libName(b) { return b.grade + ' — ج' + b.part + ' ' + b.kind; }

  function libSel() {
    var c = cust && S.get(cust.id);
    return ((c && c.library) || []).slice();
  }

  function libSum() {
    var ids = libSel();
    var items = LIB.filter(function (b) { return ids.indexOf(b.id) >= 0; });
    var mb = items.reduce(function (a, b) { return a + b.bytes; }, 0) / 1048576;
    if ($('libCount')) $('libCount').textContent = items.length;
    if ($('libDl')) $('libDl').disabled = !items.length;
    return { items: items, mb: mb };
  }

  function renderLib() {
    var box = $('libList');
    if (!box || !cust) return;
    var ids = libSel();
    box.innerHTML = '';
    LIB.forEach(function (b) {
      var row = document.createElement('label');
      row.className = 'pick';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = ids.indexOf(b.id) >= 0;
      cb.addEventListener('change', function () {
        var cur = libSel();
        var i = cur.indexOf(b.id);
        if (this.checked && i < 0) cur.push(b.id);
        if (!this.checked && i >= 0) cur.splice(i, 1);
        S.setLibrary(cust.id, cur);
        libSum();
      });
      var info = document.createElement('span');
      info.className = 'info';
      var nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = libName(b);
      var meta = document.createElement('span');
      meta.className = 'meta';
      meta.textContent = b.pages + ' صفحة · ' + (b.bytes / 1048576).toFixed(1) + ' ميجا';
      info.appendChild(nm);
      info.appendChild(meta);
      row.appendChild(cb);
      row.appendChild(info);
      box.appendChild(row);
    });
    libSum();
  }

  function downloadLib(done) {
    var items = libSum().items.slice();
    if (!items.length) { toast('مفيش ملازم مختارة'); if (done) done(0); return; }
    var n = 0;
    function one() {
      if (!items.length) { toast('نزلت ' + n + ' ملزمة'); if (done) done(n); return; }
      var b = items.shift();
      fetch(b.file)
        .then(function (r) { return r.blob(); })
        .then(function (blob) {
          window.ZakerPDF.download(blob, b.grade + ' - ج' + b.part + ' ' + b.kind);
          n++;
        })
        .catch(function () {})
        .then(function () { return new Promise(function (r) { setTimeout(r, 700); }); })
        .then(one);
    }
    one();
  }

  fetch('library/index.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) { LIB = (d && d.booklets) || []; renderLib(); renderPicker(); })
    .catch(function () {
      if ($('libEmpty')) { $('libEmpty').hidden = false; $('libEmpty').textContent = 'مش قادر أجيب قائمة الملازم.'; }
    });

  if ($('libDl')) $('libDl').addEventListener('click', function () { downloadLib(); });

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

  function generate(orders) {
    if (busy || !orders.length) return;
    setBusy(true);
    var total = orders.length;
    var done = 0;
    var failed = [];
    var made = [];
    job = { startedAt: Date.now(), totalFiles: total, doneFiles: 0, curPages: 0, curPage: 0 };
    $('progBar').style.width = '0%';
    $('progPct').textContent = '0%';
    $('status').textContent = 'ببدأ…';

    function next() {
      if (!orders.length) {
        $('progBar').style.width = '100%';
        $('progPct').textContent = '100%';
        job = null;
        var msg = 'خلصت — ' + done + ' ملف في مجلد التنزيلات';
        if (made.length) msg += ': ' + made.join(' · ');
        msg += '.';
        if (failed.length) msg += ' فشل: ' + failed.join('، ');
        $('status').textContent = msg;
        toast('الملفات جاهزة');
        if (libSum().items.length) downloadLib();
        setBusy(false);
        renderOrders();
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
        fetch(book.file)
          .then(function (r) { return r.blob(); })
          .then(function (blob) {
            var nm = book.grade + ' - ج' + book.part + ' ' + book.kind;
            window.ZakerPDF.download(blob, nm);
            made.push(nm + '.pdf');
            S.markGenerated(cust.id, o.id);
            done++;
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
        watermark: ($('wmText').value || cust.name || '').trim(),
        wmImage: wm.image,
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
      window.ZakerPDF.build(o.packId, opts, function (i, n) {
        progress(done, total, 'بجهّز ' + label + '…', i, n);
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
          window.ZakerPDF.download(res.blob, fname);
          made.push(fname + '.pdf');
          S.markGenerated(cust.id, o.id);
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
    generate(all);
  });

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
