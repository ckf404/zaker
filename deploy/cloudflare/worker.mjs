// بوابة حماية بسيطة (HTTP Basic Auth) قدام الموقع الستاتيك.
// الاستخدام: يتنشر Worker على Cloudflare، والمحتوى بييجي من الأصول (docs/).
// الأسرار: ZAKER_USER و ZAKER_PASS (wrangler secret put ZAKER_PASS).
// لو ZAKER_PASS مش متظبّط، الـWorker بيرفض كل الطلبات (fail closed) — مش بيفتح الموقع.
//
// ملاحظة: لو هتستخدم Cloudflare Access (تسجيل دخول بإيميل) خلي البوابة دي متشالة
// أو سيبها كطبقة تانية؛ Access بيتظبّط من الداشبورد مش من الكود.

function unauthorized() {
  return new Response('محتاج تسجيل دخول', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Zaker", charset="UTF-8"',
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const pass = env.ZAKER_PASS;
    if (!pass) {
      return new Response('الموقع مش متظبّط: مفتاح الدخول مش موجود.', {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const header = request.headers.get('Authorization') || '';
    if (!header.startsWith('Basic ')) return unauthorized();

    let decoded = '';
    try {
      decoded = atob(header.slice(6).trim());
    } catch {
      return unauthorized();
    }

    const cut = decoded.indexOf(':');
    if (cut < 0) return unauthorized();

    const user = decoded.slice(0, cut);
    const given = decoded.slice(cut + 1);
    const expectedUser = env.ZAKER_USER || 'zaker';

    if (safeEqual(user, expectedUser) && safeEqual(given, pass)) {
      return env.ASSETS.fetch(request);
    }
    return unauthorized();
  },
};
