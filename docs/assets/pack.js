/* ذاكر — تحميل حزمة المحتوى وبناء صفحاتها.
   مشترك بين صفحة الطباعة (print.html) وتوليد الـPDF (assets/pdf.js). */
(function () {
  'use strict';

  var DEFAULT_WM = { angle: -18, size: 90, pos: 'center', opacity: 7, style: 'solid', repeat: 'once', cols: 3, rows: 4 };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* كل ملف صفحة بيعرّف ستايلات في <head> بتخصه هو.
     في المحرّك الأصلي كل ملف بيتطبع لوحده، فاستايلاته مش بتتسرّب لغيره.
     هنا الصفحات كلها في مستند واحد، فلازم نحصر كل ملف في حاوية .doc-N. */
  function scopeCss(css, scope) {
    css = css.replace(/\/\*[\s\S]*?\*\//g, '');
    var out = '';
    var i = 0;
    while (i < css.length) {
      var open = css.indexOf('{', i);
      if (open === -1) break;
      var prelude = css.slice(i, open);
      var depth = 1;
      var j = open + 1;
      while (j < css.length && depth > 0) {
        var ch = css.charAt(j);
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        j++;
      }
      var body = css.slice(open + 1, j - 1);
      var p = prelude.trim();
      if (/^@(media|supports)/i.test(p)) {
        out += p + '{' + scopeCss(body, scope) + '}';
      } else if (p.charAt(0) === '@') {
        out += p + '{' + body + '}';
      } else if (p) {
        var sel = p.split(',').map(function (s) {
          s = s.trim();
          if (!s) return '';
          if (s === 'body' || s === 'html' || s === ':root') return '';
          if (/^(body|html)\s+/.test(s)) s = s.replace(/^(body|html)\s+/, '');
          return scope + ' ' + s;
        }).filter(Boolean).join(',');
        if (sel) out += sel + '{' + body + '}';
      }
      i = j;
    }
    return out;
  }

  /* بنكتب الاسم زي ما هو محفوظ بالظبط، من غير أي لقب نضيفه أو نشيله.
     القوالب القديمة كانت بتحط «أ/» قبل الاسم، فكان يطلع «أ/ م/فارس». */
  function cleanName(v) {
    return String(v || '').replace(/\s+/g, ' ').trim();
  }

  function substitute(html, o) {
    return html
      .split('{{TEACHER}}').join(esc(cleanName(o.teacher)))
      .split('{{PHONE}}').join(esc(o.phone))
      .split('{{WATERMARK}}').join(esc(cleanName(o.watermark || o.teacher)));
  }

  function addStylesheet(href) {
    return new Promise(function (resolve) {
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.onload = resolve;
      l.onerror = resolve;
      document.head.appendChild(l);
    });
  }

  function waitForAssets(root) {
    var fonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    var imgs = [].slice.call((root || document).querySelectorAll('img')).filter(function (im) {
      return !im.complete;
    });
    var imgWait = imgs.map(function (im) {
      return new Promise(function (res) { im.onload = im.onerror = res; });
    });
    return Promise.all([fonts].concat(imgWait)).then(function () {
      return new Promise(function (res) { setTimeout(res, 120); });
    });
  }

  /* بنرسم نص العلامة المائية مرة واحدة على canvas وبنحطه كصورة:
     الرسم على canvas بيشكّل الحروف العربية صح، والصورة بتطلع في الـPDF
     زي ما هي. أما نص DOM كبير أو SVG فكان بيتقطّع وقت التصدير. */
  function wmTextImage(text, style) {
    var FS = 200, PAD = 40;
    var c = document.createElement('canvas');
    var g = c.getContext('2d');
    var font = '900 ' + FS + 'px "Noto Kufi Arabic", "Noto Sans Arabic", sans-serif';
    g.font = font;
    var w = Math.ceil(g.measureText(text).width) + PAD * 2;
    var h = Math.ceil(FS * 1.7);
    c.width = Math.max(40, w);
    c.height = h;
    g = c.getContext('2d');
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    try { g.direction = 'rtl'; } catch (e) {}
    var cx = c.width / 2, cy = h / 2;
    if (style === 'outline') {
      g.strokeStyle = '#14213d';
      g.lineWidth = Math.max(2, Math.round(FS * 0.03));
      g.lineJoin = 'round';
      g.strokeText(text, cx, cy);
    } else if (style === 'shadow') {
      g.fillStyle = '#14213d';
      g.shadowColor = 'rgba(20,33,61,0.55)';
      g.shadowBlur = FS * 0.09;
      g.shadowOffsetX = FS * 0.02;
      g.shadowOffsetY = FS * 0.03;
      g.fillText(text, cx, cy);
    } else {
      g.fillStyle = '#14213d';
      g.fillText(text, cx, cy);
    }
    return c.toDataURL('image/png');
  }

  /* مكان العلامة المائية: الشاشة RTL، فـ flex-start في المحور الأفقي = يمين */
  var POS = {
    center: ['center', 'center'],
    top: ['flex-start', 'center'],
    bottom: ['flex-end', 'center'],
    right: ['center', 'flex-start'],
    left: ['center', 'flex-end'],
    tr: ['flex-start', 'flex-start'],
    tl: ['flex-start', 'flex-end'],
    br: ['flex-end', 'flex-start'],
    bl: ['flex-end', 'flex-end']
  };

  /* بيرسم العلامة المائية جوه أي عنصر (صفحة الملزمة أو بانل المعاينة).
     o: {text, img, angle, size, pos, opacity, style, repeat, cols, rows} */
  function paintWatermark(el, o) {
    if (!el) return;
    var pos = POS[o.pos] ? o.pos : DEFAULT_WM.pos;
    var pair = POS[pos];
    var angle = typeof o.angle === 'number' ? o.angle : DEFAULT_WM.angle;
    var size = typeof o.size === 'number' ? o.size : DEFAULT_WM.size;
    var pct = typeof o.opacity === 'number' ? o.opacity : DEFAULT_WM.opacity;
    var alpha = Math.max(0.01, Math.min(1, pct / 100));
    var style = o.style || DEFAULT_WM.style;
    var tiled = o.repeat === 'grid';
    var cols = Math.max(1, Math.min(6, Math.round(o.cols || DEFAULT_WM.cols)));
    var rows = Math.max(1, Math.min(8, Math.round(o.rows || DEFAULT_WM.rows)));
    /* الصورة والاسم مع بعض: مفيش واحدة بتلغي التانية.
       o.withText === false معناها الصورة لوحدها. */
    var imgSrc = o.img || '';
    /* علامة فاضية = مفيش علامة خالص. مفيش أي بديل ومفيش مستطيل فاضي. */
    var wmLabel = String(o.text == null ? '' : o.text).trim();
    var textSrc = (wmLabel && (o.withText !== false || !imgSrc)) ? wmTextImage(wmLabel, style) : '';
    var layers = [];
    if (imgSrc) layers.push({ src: imgSrc, logo: !!textSrc });
    if (textSrc) layers.push({ src: textSrc, logo: false });

    /* ستايل الحزمة بيحط على .wm دوران ثابت و opacity .055 و flex-wrap،
       وده كان بيلغي اختيار المستخدم: المكان مبيتحركش، والشفافية بتتضرب في نفسها
       فالعلامة تطلع باهتة أوي. بنصفّر كل ده هنا عشان الاختيارات تشتغل زي ما هي. */
    el.style.transform = 'none';
    el.style.display = 'flex';
    el.style.flexDirection = 'row';
    el.style.flexWrap = 'nowrap';
    el.style.alignContent = 'normal';
    el.style.gap = '0';
    el.style.opacity = '1';
    el.style.boxSizing = 'border-box';
    el.style.padding = '6%';
    el.style.alignItems = pair[0];
    el.style.justifyContent = pair[1];
    el.innerHTML = '';
    if (!layers.length) { el.style.display = 'none'; return; }

    function tile(maxW, maxH) {
      var wrap = document.createElement('div');
      wrap.className = 'wmblock';
      wrap.style.display = 'flex';
      wrap.style.flexDirection = 'column';
      wrap.style.alignItems = 'center';
      wrap.style.justifyContent = 'center';
      wrap.style.gap = '0.35em';
      wrap.style.transform = 'rotate(' + angle + 'deg)';
      if (maxW) wrap.style.maxWidth = maxW;
      if (maxH) wrap.style.maxHeight = maxH;
      layers.forEach(function (L) {
        var im = document.createElement('img');
        im.className = 'wmi' + (L.logo ? ' wmlogo' : '');
        im.alt = '';
        im.src = L.src;
        im.style.display = 'block';
        im.style.opacity = String(alpha);
        im.style.height = 'auto';
        im.style.width = L.logo ? '40%' : '100%';
        wrap.appendChild(im);
      });
      return wrap;
    }

    if (!tiled) {
      el.appendChild(tile(size + '%', null));
      return;
    }
    var g = document.createElement('div');
    g.className = 'wm-repeat';
    g.style.cssText = 'position:absolute;inset:2%;display:grid;gap:1%;align-items:center;justify-items:center;' +
      'grid-template-columns:repeat(' + cols + ',1fr);grid-template-rows:repeat(' + rows + ',1fr);';
    for (var i = 0; i < cols * rows; i++) {
      g.appendChild(tile('100%', '100%'));
    }
    el.appendChild(g);
  }

  function applyWatermark(root, opts) {
    var o = {
      text: opts.watermark || '',
      img: opts.wmImage || '',
      withText: opts.wmWithText !== false,
      angle: typeof opts.wmAngle === 'number' ? opts.wmAngle : DEFAULT_WM.angle,
      size: typeof opts.wmSize === 'number' ? opts.wmSize : DEFAULT_WM.size,
      pos: POS[opts.wmPos] ? opts.wmPos : DEFAULT_WM.pos,
      opacity: typeof opts.wmOpacity === 'number' ? opts.wmOpacity : DEFAULT_WM.opacity,
      style: opts.wmStyle || DEFAULT_WM.style,
      repeat: opts.wmRepeat === 'grid' ? 'grid' : 'once',
      cols: typeof opts.wmCols === 'number' ? opts.wmCols : DEFAULT_WM.cols,
      rows: typeof opts.wmRows === 'number' ? opts.wmRows : DEFAULT_WM.rows
    };
    root.querySelectorAll('.wm').forEach(function (el) {
      if (!o.text && !o.img) { el.remove(); return; }
      paintWatermark(el, o);
    });
  }

  /* بيبني صفحات الحزمة جوه container ويرجّع {pack, pages} */
  function build(container, packId, opts) {
    var o = opts || {};
    var base = 'content/packs/' + packId + '/';
    container.innerHTML = '';
    return fetch(base + 'pack.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('pack.json HTTP ' + r.status);
        return r.json();
      })
      .then(function (pack) {
        return addStylesheet(base + 'style.css').then(function () {
          return Promise.all(pack.files.map(function (f) {
            return fetch(base + f, { cache: 'no-cache' }).then(function (r) {
              if (!r.ok) throw new Error(f + ' HTTP ' + r.status);
              return r.text();
            });
          })).then(function (files) { return { pack: pack, files: files }; });
        });
      })
      .then(function (res) {
        var total = 0;
        res.files.forEach(function (raw, idx) {
          /* لو الطلب لقسم/فصل واحد، بنبني صفحات الملف بتاعه بس */
          if (o.chapter) {
            var want = (res.pack.chapters || []).filter(function (c) { return c.id === o.chapter; })[0];
            if (want && res.pack.files[idx] !== want.file) return;
          }
          var scope = '.doc-' + (idx + 1) + '-' + Math.random().toString(36).slice(2, 7);
          var parsed = new DOMParser().parseFromString(substitute(raw, o), 'text/html');
          var css = [].slice.call(parsed.querySelectorAll('style')).map(function (s) {
            return s.textContent;
          }).join('\n');
          if (css.trim()) {
            var st = document.createElement('style');
            st.textContent = scopeCss(css, scope);
            document.head.appendChild(st);
          }
          parsed.querySelectorAll('script').forEach(function (s) { s.remove(); });
          var doc = document.createElement('div');
          doc.className = 'doc ' + scope.slice(1);
          if (parsed.body) {
            [].slice.call(parsed.body.childNodes).forEach(function (node) {
              doc.appendChild(document.importNode(node, true));
            });
          }
          total += doc.querySelectorAll('.page').length;
          container.appendChild(doc);
        });
        applyWatermark(container, o);
        return waitForAssets(container).then(function () {
          return { pack: res.pack, pages: total };
        });
      });
  }

  window.Zaker = {
    paintWatermark: paintWatermark,
    build: build,
    waitForAssets: waitForAssets,
    esc: esc,
    DEFAULT_WM: DEFAULT_WM
  };
})();
