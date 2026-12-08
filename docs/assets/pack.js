/* ذاكر — تحميل حزمة المحتوى وبناء صفحاتها.
   مشترك بين صفحة الطباعة (print.html) وتوليد الـPDF (assets/pdf.js). */
(function () {
  'use strict';

  var DEFAULT_WM = { angle: -18, size: 90, pos: 'center' };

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

  function cleanName(v) {
    return String(v || '')
      .replace(/^\s*(أ|ا|الأستاذ|الاستاذ|أستاذ|استاذ)\s*[\/.٫]\s*/i, '')
      .replace(/^\s*(الأستاذ|الاستاذ|أستاذ|استاذ)\s+/i, '')
      .trim();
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

  function watermarkSvg(text) {
    return (
      '<svg viewBox="0 0 1000 220" preserveAspectRatio="xMidYMid meet">' +
      '<text x="500" y="158" text-anchor="middle" textLength="900" lengthAdjust="spacingAndGlyphs"' +
      ' font-family="Noto Kufi Arabic, sans-serif" font-weight="900" font-size="168"' +
      ' fill="#14213d" opacity="0.062">' + esc(text) + '</text>' +
      '</svg>'
    );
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

  function applyWatermark(root, opts) {
    var wm = opts.watermark || '';
    var img = opts.wmImage || '';
    var o = {
      angle: typeof opts.wmAngle === 'number' ? opts.wmAngle : DEFAULT_WM.angle,
      size: typeof opts.wmSize === 'number' ? opts.wmSize : DEFAULT_WM.size,
      pos: POS[opts.wmPos] ? opts.wmPos : DEFAULT_WM.pos
    };
    var pair = POS[o.pos];

    root.querySelectorAll('.wm').forEach(function (el) {
      if (!wm && !img) { el.remove(); return; }
      el.style.transform = 'none';
      el.style.alignItems = pair[0];
      el.style.justifyContent = pair[1];
      el.innerHTML = '';
      if (img) {
        var im = document.createElement('img');
        im.className = 'wmi';
        im.alt = '';
        im.src = img;
        im.style.maxWidth = o.size + '%';
        im.style.maxHeight = 'none';
        im.style.transform = 'rotate(' + o.angle + 'deg)';
        el.appendChild(im);
      } else {
        var box = document.createElement('div');
        box.style.width = o.size + '%';
        box.style.transform = 'rotate(' + o.angle + 'deg)';
        box.style.transformOrigin = 'center center';
        box.innerHTML = watermarkSvg(wm);
        var svg = box.querySelector('svg');
        if (svg) { svg.setAttribute('width', '100%'); svg.setAttribute('height', 'auto'); }
        el.appendChild(box);
      }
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
    build: build,
    waitForAssets: waitForAssets,
    esc: esc,
    DEFAULT_WM: DEFAULT_WM
  };
})();
