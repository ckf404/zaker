/* ذاكر — صفحة العملاء */
(function () {
  'use strict';

  var S = window.ZakerStore;
  var $ = function (id) { return document.getElementById(id); };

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
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  function fmtDate(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
    } catch (e) {
      return new Date(ts).toISOString().slice(0, 10);
    }
  }

  function render() {
    var q = ($('search').value || '').trim();
    var all = S.list();
    var rows = all.filter(function (c) {
      if (!q) return true;
      var hay = (c.name + ' ' + c.phone + ' ' + (c.note || '')).toLowerCase();
      return hay.indexOf(q.toLowerCase()) >= 0;
    });

    $('count').textContent = all.length;
    $('emptyList').hidden = rows.length > 0;

    $('list').innerHTML = rows
      .map(function (c) {
        var orders = c.orders || [];
        var done = orders.filter(function (o) { return o.generatedAt; }).length;
        var label = orders.length
          ? (orders.length === 1 ? 'طلب واحد' : orders.length + ' طلبات') + (done ? ' · ' + done + ' جاهز' : '')
          : 'مفيش طلبات';
        var wa = S.waLink(c.phone);
        return (
          '<div class="cust" data-go="' + esc(c.id) + '" tabindex="0" role="link">' +
          '<span class="who"><span class="nm">' + esc(c.name || 'بدون اسم') + '</span>' +
          (wa
            ? '<a class="ph wa" href="' + wa + '" target="_blank" rel="noopener" dir="ltr">' + esc(c.phone) + '</a>'
            : '<span class="ph">' + esc(c.phone || '') + '</span>') +
          '</span>' +
          '<span class="meta">' + esc(label) +
          (orders.length ? '<br>' + esc(fmtDate(c.updatedAt)) : '') +
          '</span></div>'
        );
      })
      .join('');

    [].forEach.call($('list').querySelectorAll('[data-go]'), function (el) {
      function go() { location.href = 'customer.html?id=' + encodeURIComponent(el.getAttribute('data-go')); }
      el.addEventListener('click', function (e) { if (e.target.closest('a')) return; go(); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
    });
  }

  $('addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('cName').value.trim();
    var phone = $('cPhone').value.trim();
    if (!name || !phone) {
      toast('الاسم والرقم مطلوبين');
      return;
    }
    var c = S.add({ name: name, phone: phone, note: $('cNote').value });
    $('cName').value = '';
    $('cPhone').value = '';
    $('cNote').value = '';
    toast('اتضاف ' + c.name);
    render();
    location.href = 'customer.html?id=' + encodeURIComponent(c.id);
  });

  $('search').addEventListener('input', render);

  $('exportBtn').addEventListener('click', function () {
    var blob = new Blob([S.exportJson()], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'zaker-customers-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 3000);
    $('backupMsg').textContent = 'اتنزلت النسخة في مجلد التنزيلات.';
  });

  $('importFile').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var n = S.importJson(String(r.result));
        $('backupMsg').textContent = 'تم الاستيراد — إجمالي العملاء: ' + n;
        render();
      } catch (err) {
        $('backupMsg').textContent = 'مشكلة في الملف: ' + err.message;
      }
    };
    r.readAsText(f);
  });

  S.onChange(function () { render(); });

  S.init().then(function (s) {
    render();
    if (s.needLogin) {
      S.showLogin(function () {
        render();
        toast('اتزامن');
      });
    }
  });
})();
