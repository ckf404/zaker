/* ذاكر — توليد PDF جوه المتصفح (بدون سيرفر) عبر html2canvas + jsPDF.
   بيرجّع Blob جاهز للتنزيل، مش بيفتح أي تاب. */
(function () {
  'use strict';

  /* المكتبات التقيلة (html2canvas + jsPDF) بتتحمّل أول مرة تجهّز ملزمة بس،
     مش مع فتح الصفحة — عشان الصفحة تفتح خفيف على الموبايل. */
  var V = (function () {
    var s = document.querySelector('script[src*="pdf.js"]');
    var m = s && s.getAttribute('src').match(/[?&]v=([^&]+)/);
    return m ? m[1] : '';
  })();
  var libsPromise = null;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement('script');
      el.src = src;
      el.onload = function () { resolve(); };
      el.onerror = function () { reject(new Error('مش قادر أحمّل ' + src)); };
      document.head.appendChild(el);
    });
  }

  function ensureLibs() {
    if (window.jspdf && window.jspdf.jsPDF && window.html2canvas) return Promise.resolve();
    if (libsPromise) return libsPromise;
    var q = V ? '?v=' + V : '';
    libsPromise = loadScript('assets/vendor/html2canvas.min.js' + q)
      .then(function () { return loadScript('assets/vendor/jspdf.umd.min.js' + q); })
      .then(function () {
        if (!window.jspdf || !window.html2canvas) throw new Error('مكتبات الـPDF مش محمّلة');
      })
      .catch(function (e) { libsPromise = null; throw e; });
    return libsPromise;
  }

  function libs() {
    var jsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if (!jsPDFCtor) throw new Error('مكتبة jsPDF مش محمّلة');
    if (!window.html2canvas) throw new Error('مكتبة html2canvas مش محمّلة');
    return jsPDFCtor;
  }

  /* اسم ملف يعدّي على ويندوز: ممنوع \ / : * ? " < > | والتحكم،
     وممنوع ينتهي بنقطة أو مسافة، وممنوع أسماء زي CON و LPT1. */
  function sanitize(name) {
    var s = String(name || '')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/[\u0000-\u001f\u007f]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    /* لو الاسم طويل بنقطع عند آخر كلمة بدل ما نقطع نص كلمة */
    if (s.length > 80) {
      var cut = s.slice(0, 80);
      var sp = cut.lastIndexOf(' ');
      s = (sp > 40 ? cut.slice(0, sp) : cut).replace(/[. \-]+$/, '');
    }
    s = s.replace(/[. ]+$/, '');
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(s)) s = 'ملزمة ' + s;
    return s || 'ملزمة';
  }

  /* opts: teacher, phone, watermark, wmImage, wmAngle, wmSize, wmPos, scale, quality */
  function build(packId, opts, onProgress) {
    return ensureLibs().then(function () { return buildNow(packId, opts, onProgress); });
  }

  function buildNow(packId, opts, onProgress) {
    var o = opts || {};
    var jsPDF = libs();
    var host = document.createElement('div');
    host.setAttribute('data-zaker-pdf-host', '1');
    host.style.cssText =
      'position:fixed;left:-20000px;top:0;width:210mm;background:#fff;z-index:-1;';
    document.body.appendChild(host);

    return window.Zaker.build(host, packId, o)
      .then(function (res) {
        var pages = [].slice.call(host.querySelectorAll('.page'));
        if (o.maxPages) pages = pages.slice(0, o.maxPages);
        if (!pages.length) throw new Error('مفيش صفحات في الحزمة');
        var pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
        var scale = o.scale || 1.3;
        var quality = o.quality || 0.8;
        var i = 0;

        function step() {
          if (i >= pages.length) return Promise.resolve();
          var el = pages[i];
          if (onProgress) onProgress(i + 1, pages.length);
          return window
            .html2canvas(el, {
              scale: scale,
              backgroundColor: '#ffffff',
              useCORS: true,
              logging: false,
              scrollX: 0,
              scrollY: 0
            })
            .then(function (canvas) {
              var data = canvas.toDataURL('image/jpeg', quality);
              if (i > 0) pdf.addPage('a4', 'portrait');
              pdf.addImage(data, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
              canvas.width = 0;
              canvas.height = 0;
              i++;
              return step();
            });
        }

        return step().then(function () {
          host.remove();
          return { blob: pdf.output('blob'), pages: pages.length, pack: res.pack };
        });
      })
      .catch(function (e) {
        host.remove();
        throw e;
      });
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = sanitize(filename) + (/\.pdf$/i.test(filename) ? '' : '.pdf');
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
      URL.revokeObjectURL(url);
    }, 4000);
  }

  function fileName(opts) {
    /* ascii: أسماء لاتينية بسيطة (اسم الباك + تليفون العميل) للمتصفحات اللي بترمي الحروف العربية */
    if (opts && opts.ascii) {
      return sanitize(['zaker', opts.packId || '', opts.phone || ''].filter(Boolean).join(' '));
    }
    var parts = [opts.teacher || '', opts.subject || '', opts.grade || '', opts.term || ''];
    if (opts.chapter) parts.push(opts.chapter);
    return sanitize(parts.filter(Boolean).join(' - '));
  }

  window.ZakerPDF = { build: build, ensureLibs: ensureLibs, download: download, fileName: fileName, sanitize: sanitize };
})();
