/* ذاكر — ختم الملازم الجاهزة ببيانات العميل: اسمه وتليفونه في الفوتر + علامة مائية.
   بنستخدم pdf-lib: بنرسم النصوص العربية على canvas كصور (عشان التشكيل)،
   وبعدين نحطها على صفحات الـPDF من غير ما نعيد بناء الصفحات. */
(function () {
  'use strict';

  var V = (function () {
    var s = document.querySelector('script[src*="stamp.js"]');
    var m = s && s.getAttribute('src').match(/[?&]v=([^&]+)/);
    return m ? m[1] : '';
  })();

  var libPromise = null;
  function ensure() {
    if (window.PDFLib) return Promise.resolve();
    if (libPromise) return libPromise;
    libPromise = new Promise(function (res, rej) {
      var el = document.createElement('script');
      el.src = 'assets/vendor/pdf-lib.min.js' + (V ? '?v=' + V : '');
      el.onload = function () { window.PDFLib ? res() : rej(new Error('pdf-lib مش محمّلة')); };
      el.onerror = function () { libPromise = null; rej(new Error('مش قادر أحمّل pdf-lib')); };
      document.head.appendChild(el);
    });
    return libPromise;
  }

  /* نص عربي → صورة PNG (data URL) */
  function textPng(text, o) {
    var opts = o || {};
    var FS = opts.size || 96;
    var PAD = Math.round(FS * 0.35);
    var c = document.createElement('canvas');
    var g = c.getContext('2d');
    var font = (opts.weight || '700') + ' ' + FS + 'px "Cairo", "Noto Kufi Arabic", "Segoe UI", Tahoma, sans-serif';
    g.font = font;
    var w = Math.ceil(g.measureText(text).width) + PAD * 2;
    var h = Math.ceil(FS * 1.6);
    c.width = Math.max(20, w);
    c.height = h;
    g = c.getContext('2d');
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    try { g.direction = 'rtl'; } catch (e) {}
    g.fillStyle = opts.color || '#14213d';
    g.fillText(text, c.width / 2, h / 2);
    return c.toDataURL('image/png');
  }

  /* نجمة صغيرة زي نجمة الفوتر — عشان الاسم والرقم يبانوا جزء من التصميم */
  function starPng(px) {
    var S = px || 128;
    var c = document.createElement('canvas');
    c.width = S; c.height = S;
    var g = c.getContext('2d');
    var cx = S / 2, cy = S / 2, R = S * 0.47, r = R * 0.42;
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 ? r : R;
      var x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad;
      if (i) { g.lineTo(x, y); } else { g.moveTo(x, y); }
    }
    g.closePath();
    g.fillStyle = '#f7b52c';
    g.fill();
    g.lineWidth = S * 0.06;
    g.strokeStyle = '#dd8f00';
    g.lineJoin = 'round';
    g.stroke();
    return c.toDataURL('image/png');
  }

  /* خط الملزمة نفسه (Cairo): لو متحمّلش قبل الرسم، النص بيتطلع بخط تاني */
  var FONT_P = null;
  function ensureFont() {
    if (FONT_P) return FONT_P;
    if (!window.FontFace || !document.fonts) return Promise.resolve();
    try {
      FONT_P = new FontFace('Cairo', 'url(content/packs/sci-g4-t1/fonts/Cairo.ttf)', { weight: '100 1000' })
        .load()
        .then(function (f) { document.fonts.add(f); return document.fonts.ready; })
        .catch(function () { FONT_P = null; });
    } catch (e) { FONT_P = Promise.resolve(); }
    return FONT_P;
  }

  /* إحداثيات الختم لكل تصميم فوتر. العربي الجاهز فيه خانتين فاضيين (يمين وشمال)،
     وفوتر العلوم شريط واحد فيه رقم الصفحة في النص، فبنسيب مساحة يمين ومساحة شمال. */
  var LAYOUTS = {
    'sci-p4': {
      footer: [
        { key: 'phone', x0: 0.0420, x1: 0.2520, y: 0.0395, cap: 0.0128, align: 'left' },
        { key: 'name', x0: 0.7480, x1: 0.9540, y: 0.0395, cap: 0.0145, align: 'right' }
      ],
      cover: false
    },
    'sci-p5': {
      footer: [
        { key: 'phone', x0: 0.0460, x1: 0.4500, y: 0.0355, cap: 0.0128, align: 'left' },
        { key: 'name', x0: 0.5490, x1: 0.9500, y: 0.0355, cap: 0.0145, align: 'right' }
      ],
      cover: false
    },
    'sci-p6': {
      footer: [
        { key: 'phone', x0: 0.0350, x1: 0.4400, y: 0.0535, cap: 0.0128, align: 'left' },
        { key: 'name', x0: 0.5600, x1: 0.9650, y: 0.0535, cap: 0.0145, align: 'right' }
      ],
      cover: false
    },
    'sci-s1': {
      footer: [
        { key: 'phone', x0: 0.0710, x1: 0.2350, y: 0.0308, cap: 0.0128, align: 'left' },
        { key: 'name', x0: 0.7650, x1: 0.9280, y: 0.0308, cap: 0.0145, align: 'right' }
      ],
      cover: false
    },
    'sci-s2': {
      footer: [
        { key: 'phone', x0: 0.1120, x1: 0.4000, y: 0.0414, cap: 0.0128, align: 'left' },
        { key: 'name', x0: 0.6000, x1: 0.8880, y: 0.0414, cap: 0.0145, align: 'right' }
      ],
      cover: false
    },
    'sci-s3': {
      footer: [
        { key: 'phone', x0: 0.0400, x1: 0.4200, y: 0.0339, cap: 0.0128, align: 'left' },
        { key: 'name', x0: 0.5800, x1: 0.9600, y: 0.0339, cap: 0.0145, align: 'right' }
      ],
      cover: false
    },
    /* ملازم اللغة العربية في المكتبة: خانات الفوتر الافتراضية (شمال الرقم، يمين
       الاسم) من غير نجمة. اسم الغلاف في نفس مكان ختم الملازم التانية (٢٤.٣٥٪)،
       والرقم تحت بيل «العام الدراسي» في مساحة فاضية قبل الفوتر. */
    'ar-lib': {
      footer: [
        { key: 'phone', x0: 0.0384, x1: 0.2843, y: 0.0393, cap: 0.0128, mark: false },
        { key: 'name', x0: 0.5620, x1: 0.9594, y: 0.0393, cap: 0.0145, mark: false }
      ],
      cover: false
    }
  };

  /* غلاف فيزياء: فوق يمين فيه علامة «ذاكر» القديمة، وتحت سطر «ذاكر للإصدارات التعليمية».
     بنطمس الاتنين بلون الغلاف وبنكتب مكانهم اسم العميل (فوق يمين) وتليفونه (تحت). */
  var COVERS = {
    'phy': {
      bg: '#0e1f37',
      brandBox: { x0: 0.760, y0: 0.052, x1: 0.945, y1: 0.150 },
      nameRight: 0.915, nameCy: 0.112, nameCap: 0.030,
      pubBox: { x0: 0.520, y0: 0.905, x1: 0.930, y1: 0.978 },
      phoneCx: 0.725, phoneCy: 0.938, phoneCap: 0.020,
      footerName: { x1: 0.880, cy: 0.9465, cap: 0.0130 },
      footerPhone: { x0: 0.205, cy: 0.9465, cap: 0.0120 }
    }
  };

  function hexRgb(hex) {
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) { h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    return {
      r: parseInt(h.slice(0, 2), 16) / 255,
      g: parseInt(h.slice(2, 4), 16) / 255,
      b: parseInt(h.slice(4, 6), 16) / 255
    };
  }

  /* bytes: ArrayBuffer/Uint8Array للـPDF، opts: {name, phone, wmText, wmImage, wmAngle, wmSize, wmOpacity} */
  function stampPdf(bytes, opts) {
    var o = opts || {};
    var lay = o.layout && LAYOUTS[o.layout] ? LAYOUTS[o.layout] : null;
    var skipPage1 = !!(o.cover && o.cover.isCover === false);
    var cov = o.cover || COVERS[o.layout || 'phy'] || null;
    if (o.cover) {
      if (o.cover.isCover === false) cov = null;
      else cov = {
        chip: o.cover.bg || '#0e1f37',
        pubChip: o.cover.pubBg || o.cover.bg || '#0e1f37',
        brandBox: o.cover.brandBox ? { x0: o.cover.brandBox[0], y0: o.cover.brandBox[1], x1: o.cover.brandBox[2], y1: o.cover.brandBox[3] } : null,
        nameRight: o.cover.nameRight, nameCy: o.cover.nameCy, nameCap: o.cover.nameCap,
        pubBox: o.cover.pubBox ? { x0: o.cover.pubBox[0], y0: o.cover.pubBox[1], x1: o.cover.pubBox[2], y1: o.cover.pubBox[3] } : null,
        phoneCx: o.cover.phoneCx, phoneCy: o.cover.phoneCy, phoneCap: o.cover.phoneCap,
        footerName: COVERS['phy'].footerName, footerPhone: COVERS['phy'].footerPhone
      };
    }
    return ensureFont().then(ensure).then(function () {
      var PDFLib = window.PDFLib;
      return PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }).then(function (doc) {
        var jobs = [];
        jobs.push(o.name ? doc.embedPng(textPng(o.name, { size: 90, color: '#14213d' })) : Promise.resolve(null));
        jobs.push(o.phone ? doc.embedPng(textPng(o.phone, { size: 86, color: '#14213d' })) : Promise.resolve(null));
        var wmImgSrc = o.wmImage || '';
        var wmTxtSrc = (o.wmText && (o.withText !== false || !wmImgSrc)) ? textPng(o.wmText, { size: 200, color: '#14213d' }) : '';
        jobs.push(o.name ? doc.embedPng(textPng(o.name, { size: 90, color: '#ffffff' })) : Promise.resolve(null));
        jobs.push(o.phone ? doc.embedPng(textPng(o.phone, { size: 86, color: '#ffffff' })) : Promise.resolve(null));
        jobs.push(wmImgSrc ? doc.embedPng(wmImgSrc) : Promise.resolve(null));
        jobs.push(wmTxtSrc ? doc.embedPng(wmTxtSrc) : Promise.resolve(null));
        jobs.push(doc.embedPng(starPng(160)));
        return Promise.all(jobs).then(function (imgs) {
          var namePng = imgs[0], phonePng = imgs[1], coverNamePng = imgs[2], coverPhonePng = imgs[3], wmImgPng = imgs[4], wmTxtPng = imgs[5], starImg = imgs[6];
          var angle = typeof o.wmAngle === 'number' ? o.wmAngle : -18;
          var sizePct = typeof o.wmSize === 'number' ? o.wmSize : 70;
          var alpha = Math.max(0.02, Math.min(1, (typeof o.wmOpacity === 'number' ? o.wmOpacity : 8) / 100));
          var rad = angle * Math.PI / 180;
          doc.getPages().forEach(function (page, pageIdx) {
            var w = page.getWidth();
            var h = page.getHeight();
            /* الخانتين في الفوتر فاضيين في الملفات النضيفة، فبنكتب فيهم على طول
               من غير أي طمس: شمال الرقم ويمين الاسم، نفس المكان اللي كان فيه القديم. */
            var pills;
            if (!lay && cov && cov.footerName) {
              pills = [
                { x0: cov.footerPhone.x0, x1: cov.footerPhone.x0 + 0.26, cy: 1 - cov.footerPhone.cy,
                  cap: cov.footerPhone.cap, align: 'left', mark: false, png: coverPhonePng },
                { x0: cov.footerName.x1 - 0.34, x1: cov.footerName.x1, cy: 1 - cov.footerName.cy,
                  cap: cov.footerName.cap, align: 'right', mark: false, png: coverNamePng }
              ];
            } else if (lay) {
              pills = lay.footer.map(function (sl) {
                return {
                  x0: sl.x0, x1: sl.x1, cy: sl.y, cap: sl.cap, align: sl.align || '', mark: sl.mark !== false,
                  png: sl.key === 'phone' ? phonePng : namePng
                };
              });
            } else {
              pills = [
                { x0: 0.0384, x1: 0.2843, cy: 0.0393, png: phonePng, cap: 0.0128 },
                { x0: 0.5620, x1: 0.9594, cy: 0.0393, png: namePng, cap: 0.0145 }
              ];
            }
            if (pageIdx === 0 && (cov || skipPage1)) { pills = []; }
            pills.forEach(function (pl) {
              if (!pl.png) return;
              var px0 = w * pl.x0, px1 = w * pl.x1;
              var ih = h * pl.cap * 2.22;
              var iw = ih * (pl.png.width / pl.png.height);
              var narrow = (px1 - px0) < w * 0.20;
              var markW = pl.mark && starImg ? ih * (narrow ? 0.68 : 0.86) : 0;
              var gap = markW ? ih * 0.34 : 0;
              var maxW = (px1 - px0) - 14 - (markW ? markW + gap : 0);
              if (iw > maxW) { ih = ih * (maxW / iw); iw = maxW; }
              var blockW = iw + (markW ? markW + gap : 0);
              var edge = ih * (narrow ? 0.22 : 0.10);
              var bx = pl.align === 'left' ? px0 + edge
                : pl.align === 'right' ? px1 - blockW - edge
                : (px0 + px1) / 2 - blockW / 2;
              var cy = h * pl.cy;
              var textX = bx, markX = bx;
              if (markW) {
                if (pl.align === 'right') { markX = bx + blockW - markW; textX = bx; }
                else { markX = bx; textX = bx + markW + gap; }
              }
              if (markW) {
                page.drawImage(starImg, { x: markX, y: cy - markW / 2, width: markW, height: markW });
              }
              page.drawImage(pl.png, {
                x: textX,
                y: cy - ih / 2,
                width: iw, height: ih
              });
            });
            /* الغلاف: بنطمس العلامة القديمة فوق يمين ونكتب اسم العميل مكانها،
               وبنطمس سطر «ذاكر للإصدارات التعليمية» تحت ونكتب التليفون مكانه. */
            if (pageIdx === 0 && cov) {
              var bgc = hexRgb(cov.chip || cov.bg || '#0e1f37');
              var bgColor = PDFLib.rgb(bgc.r, bgc.g, bgc.b);
              if (cov.brandBox) {
                page.drawRectangle({
                  x: w * cov.brandBox.x0, y: h * (1 - cov.brandBox.y1),
                  width: w * (cov.brandBox.x1 - cov.brandBox.x0),
                  height: h * (cov.brandBox.y1 - cov.brandBox.y0),
                  color: bgColor
                });
              }
              if (cov.pubBox) {
                bgColor = PDFLib.rgb.apply(null, (function(h){var c=hexRgb(cov.pubChip||cov.chip);return [c.r,c.g,c.b];})(cov.pubChip));
                page.drawRectangle({
                  x: w * cov.pubBox.x0, y: h * (1 - cov.pubBox.y1),
                  width: w * (cov.pubBox.x1 - cov.pubBox.x0),
                  height: h * (cov.pubBox.y1 - cov.pubBox.y0),
                  color: bgColor
                });
              }
              if (coverNamePng) {
                var cvh = h * cov.nameCap * 1.35;
                var cvw = cvh * (coverNamePng.width / coverNamePng.height);
                var cvMax = w * 0.33;
                if (cvw > cvMax) { cvh = cvh * (cvMax / cvw); cvw = cvMax; }
                page.drawImage(coverNamePng, {
                  x: w * cov.nameRight - cvw, y: h * (1 - cov.nameCy) - cvh / 2,
                  width: cvw, height: cvh
                });
              }
              if (coverPhonePng) {
                var phh = h * cov.phoneCap * 1.35;
                var phw = phh * (coverPhonePng.width / coverPhonePng.height);
                var phMax = w * 0.30;
                if (phw > phMax) { phh = phh * (phMax / phw); phw = phMax; }
                page.drawImage(coverPhonePng, {
                  x: w * cov.phoneCx - phw / 2, y: h * (1 - cov.phoneCy) - phh / 2,
                  width: phw, height: phh
                });
              }
            }
            /* العلامة المائية: الاسم والصورة مع بعض لو الاتنين موجودين */
            var marks = [];
            if (wmTxtPng) marks.push({ png: wmTxtPng, scale: 1 });
            if (wmImgPng) marks.push({ png: wmImgPng, scale: wmTxtPng ? 0.34 : 1 });
            if (marks.length) {
              var base = w * (sizePct / 100) * 0.9;
              var heights = marks.map(function (m) {
                var ww = base * m.scale;
                var hh = ww * (m.png.height / m.png.width);
                if (hh > h * 0.8) { hh = h * 0.8; ww = hh * (m.png.width / m.png.height); }
                return { w: ww, h: hh };
              });
              var gap = h * 0.008;
              var total = heights.reduce(function (a, b) { return a + b.h; }, 0) + gap * (marks.length - 1);
              var top = h / 2 + total / 2;
              marks.forEach(function (m, i) {
                var hh = heights[i].h, ww = heights[i].w;
                var cy = top - hh / 2;
                top -= hh + gap;
                var ax = w / 2 - (ww / 2) * Math.cos(rad) + (hh / 2) * Math.sin(rad);
                var ay = cy - (ww / 2) * Math.sin(rad) - (hh / 2) * Math.cos(rad);
                page.drawImage(m.png, {
                  x: ax, y: ay, width: ww, height: hh,
                  opacity: alpha,
                  rotate: PDFLib.degrees(angle)
                });
              });
            }
          });
          return doc.save();
        });
      });
    });
  }

  window.ZakerStamp = { stampPdf: stampPdf, ensure: ensure, textPng: textPng };
})();
