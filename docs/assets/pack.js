/* ذاكر — تحميل حزمة المحتوى وبناء صفحاتها.
   مشترك بين صفحة الطباعة (print.html) وتوليد الـPDF (assets/pdf.js). */
(function () {
  'use strict';

  var DEFAULT_WM = { angle: -18, size: 90, pos: 'center', opacity: 7 };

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

  /* بنرسم نص العلامة المائية مرة واحدة على canvas وبنحطه كصورة:
     الرسم على canvas بيشكّل الحروف العربية صح، والصورة بتطلع في الـPDF
     زي ما هي. أما نص DOM كبير أو SVG فكان بيتقطّع وقت التصدير. */
  function wmTextImage(text) {
    var FS = 200, PAD = 28;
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
    g.fillStyle = '#14213d';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    try { g.direction = 'rtl'; } catch (e) {}
    g.fillText(text, c.width / 2, h / 2);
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

  /* بيرسم العلامة المائية جوه أي عنصر (صفحة الملزمة أو بانل المعاينة) */
  function paintWatermark(el, o) {
    if (!el) return;
    var pos = POS[o.pos] ? o.pos : DEFAULT_WM.pos;
    var pair = POS[pos];
    var angle = typeof o.angle === 'number' ? o.angle : DEFAULT_WM.angle;
    var size = typeof o.size === 'number' ? o.size : DEFAULT_WM.size;
    var pct = typeof o.opacity === 'number' ? o.opacity : DEFAULT_WM.opacity;
    var alpha = Math.max(0.01, Math.min(1, pct / 100));

    el.style.transform = 'none';
    el.style.alignItems = pair[0];
    el.style.justifyContent = pair[1];
    el.innerHTML = '';
    if (o.img) {
      var im = document.createElement('img');
      im.className = 'wmi';
      im.alt = '';
      im.src = o.img;
      im.style.maxWidth = size + '%';
      im.style.maxHeight = 'none';
      im.style.transform = 'rotate(' + angle + 'deg)';
      im.style.opacity = String(alpha);
      el.appendChild(im);
    } else if (o.text) {
      var ti = document.createElement('img');
      ti.className = 'wmi';
      ti.alt = '';
      ti.src = wmTextImage(o.text);
      ti.style.maxWidth = size + '%';
      ti.style.maxHeight = 'none';
      ti.style.transform = 'rotate(' + angle + 'deg)';
      ti.style.opacity = String(alpha);
      el.appendChild(ti);
    }
  }

  function applyWatermark(root, opts) {
    var o = {
      text: opts.watermark || '',
      img: opts.wmImage || '',
      angle: typeof opts.wmAngle === 'number' ? opts.wmAngle : DEFAULT_WM.angle,
      size: typeof opts.wmSize === 'number' ? opts.wmSize : DEFAULT_WM.size,
      pos: POS[opts.wmPos] ? opts.wmPos : DEFAULT_WM.pos,
      opacity: typeof opts.wmOpacity === 'number' ? opts.wmOpacity : DEFAULT_WM.opacity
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
