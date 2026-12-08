// اختبار محلي لمنطق بوابة الحماية (من غير Cloudflare).
// الاستخدام: node deploy/cloudflare/worker.test.mjs
import worker from './worker.mjs';

const assets = {
  async fetch(req) {
    return new Response('ASSET OK: ' + new URL(req.url).pathname, { status: 200 });
  },
};

const env = { ASSETS: assets, ZAKER_USER: 'zaker', ZAKER_PASS: 'test-pass-123' };

function basic(user, pass) {
  return 'Basic ' + Buffer.from(user + ':' + pass, 'utf8').toString('base64');
}

const cases = [
  { name: 'no auth header', headers: {}, expect: 401 },
  { name: 'wrong password', headers: { Authorization: basic('zaker', 'nope') }, expect: 401 },
  { name: 'wrong user', headers: { Authorization: basic('someone', 'test-pass-123') }, expect: 401 },
  { name: 'malformed header', headers: { Authorization: 'Basic not-base64!!' }, expect: 401 },
  { name: 'correct credentials', headers: { Authorization: basic('zaker', 'test-pass-123') }, expect: 200 },
  { name: 'missing secret (fail closed)', env: { ASSETS: assets }, headers: { Authorization: basic('zaker', '') }, expect: 503 },
];

let failed = 0;
for (const c of cases) {
  const req = new Request('https://zaker.example.workers.dev/', { headers: c.headers });
  const res = await worker.fetch(req, c.env || env);
  const ok = res.status === c.expect;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name} -> ${res.status} (expected ${c.expect})`);
}

console.log(failed ? `${failed} case(s) failed` : 'all cases passed');
process.exit(failed ? 1 : 0);
