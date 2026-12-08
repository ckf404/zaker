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
    var font = (opts.weight || '700') + ' ' + FS + 'px "Noto Kufi Arabic", "Segoe UI", Tahoma, sans-serif';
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

  /* bytes: ArrayBuffer/Uint8Array للـPDF، opts: {name, phone, wmText, wmImage, wmAngle, wmSize, wmOpacity} */
  function stampPdf(bytes, opts) {
    var o = opts || {};
    return ensure().then(function () {
      var PDFLib = window.PDFLib;
      return PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }).then(function (doc) {
        var jobs = [];
        jobs.push(o.name ? doc.embedPng(textPng(o.name, { size: 90, color: '#1f4e8c' })) : Promise.resolve(null));
        jobs.push(o.phone ? doc.embedPng(textPng(o.phone, { size: 86, color: '#1f4e8c' })) : Promise.resolve(null));
        var wmImgSrc = o.wmImage || '';
        var wmTxtSrc = (o.wmText && (o.withText !== false || !wmImgSrc)) ? textPng(o.wmText, { size: 200, color: '#14213d' }) : '';
        jobs.push(wmImgSrc ? doc.embedPng(wmImgSrc) : Promise.resolve(null));
        jobs.push(wmTxtSrc ? doc.embedPng(wmTxtSrc) : Promise.resolve(null));
        return Promise.all(jobs).then(function (imgs) {
          var namePng = imgs[0], phonePng = imgs[1], wmImgPng = imgs[2], wmTxtPng = imgs[3];
          var angle = typeof o.wmAngle === 'number' ? o.wmAngle : -18;
          var sizePct = typeof o.wmSize === 'number' ? o.wmSize : 70;
          var alpha = Math.max(0.02, Math.min(1, (typeof o.wmOpacity === 'number' ? o.wmOpacity : 8) / 100));
          var rad = angle * Math.PI / 180;
          doc.getPages().forEach(function (page) {
            var w = page.getWidth();
            var h = page.getHeight();
            /* الفوتر فيه خانتين مرسومتين: شمال للرقم ويمين للاسم.
               بنفضّي اللي جوّاهم من غير ما نلمس الإطار، وبعدين بنحط بيانات العميل
               في نفس الخانة بنفس اللون والستايل — مش فوق النص القديم. */
            var pills = [
              { x0: 0.0384, x1: 0.2843, png: phonePng, cap: 0.0142 },
              { x0: 0.5620, x1: 0.9594, png: namePng, cap: 0.0145, dy: 0.0004 }
            ];
            pills.forEach(function (pl) {
              var px0 = w * pl.x0, px1 = w * pl.x1;
              var py0 = h * 0.0186, py1 = h * 0.0606;
              var insetX = ((py1 - py0) / 2) * 1.02;   /* نسيب أقواس الخانة المستديرة سليمة */
              page.drawRectangle({
                x: px0 + insetX, y: py0 + 2,
                width: (px1 - px0) - insetX * 2, height: (py1 - py0) - 4,
                color: PDFLib.rgb(1, 1, 1)
              });
              if (!pl.png) return;
              var ih = h * pl.cap * 2.22;
              var iw = ih * (pl.png.width / pl.png.height);
              var maxW = (px1 - px0) - insetX * 2 - 12;
              if (iw > maxW) { ih = ih * (maxW / iw); iw = maxW; }
              page.drawImage(pl.png, {
                x: (px0 + px1) / 2 - iw / 2,
                y: h * (0.0396 + (pl.dy || 0)) - ih / 2,
                width: iw, height: ih
              });
            });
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
