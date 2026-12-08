#!/usr/bin/env node
// نشر «ذاكر» على GitHub Pages (ريبو عام، Pages من main /docs).
//
// التوكن بيتقري من ملف ومش بيطبع ولا بيتحفظ في git config:
//   GH_TOKEN_FILE=/home/sandbox/.vault/xxx/password node tools/publish-pages.mjs
//
// الخطوات: تأكيد الحساب → إنشاء الريبو (لو مش موجود) → push → تشغيل Pages →
// استنى البيلد → تأكيد إن اللينك بيفتح فعلاً وبيطلع الملزمة.
//
// خيارات: --owner ckf404  --repo zaker  --no-verify  --timeout 420
import { readFile, writeFile, chmod, unlink } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.indexOf('--' + n) >= 0 ? argv[argv.indexOf('--' + n) + 1] : d);
const has = (n) => argv.includes('--' + n);

const owner = opt('owner', 'ckf404');
const repo = opt('repo', 'zaker');
const waitSec = Number(opt('timeout', '420'));
const verify = !has('no-verify');

const tokenFile = process.env.GH_TOKEN_FILE;
if (!tokenFile) {
  console.error('لازم GH_TOKEN_FILE يشاور على ملف فيه التوكن');
  process.exit(2);
}
const token = (await readFile(tokenFile, 'utf8')).trim();
if (!token) {
  console.error('ملف التوكن فاضي');
  process.exit(2);
}

const API = 'https://api.github.com';
async function api(path, init = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'zaker-publish',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* ignore */
  }
  return { status: res.status, ok: res.ok, json, text };
}

// 1) مين صاحب التوكن
const me = await api('/user');
if (!me.ok) {
  console.error(`فشل التحقق من التوكن: ${me.status} ${me.json?.message || ''}`);
  process.exit(1);
}
const login = me.json.login;
const scopes = me.json.scopes || [];
console.log(`token owner: ${login}`);
if (login.toLowerCase() !== owner.toLowerCase()) {
  console.error(`التوكن بتاع ${login} مش ${owner} — وقفت.`);
  process.exit(1);
}
if (Array.isArray(me.json.scopes) && me.json.scopes.length) {
  console.log(`scopes: ${me.json.scopes.join(',')}`);
}

// 2) الريبو
let r = await api(`/repos/${owner}/${repo}`);
if (r.status === 404) {
  const made = await api('/user/repos', {
    method: 'POST',
    body: JSON.stringify({
      name: repo,
      private: false,
      description: 'ذاكر — ملازم مراجعة للمدرسين (تصدير PDF من المتصفح)',
      has_issues: false,
      has_wiki: false,
      has_projects: false,
      auto_init: false,
    }),
  });
  if (!made.ok) {
    console.error(`فشل إنشاء الريبو: ${made.status} ${made.json?.message || ''}`);
    console.error((made.json?.errors || []).map((e) => JSON.stringify(e)).join('\n'));
    process.exit(1);
  }
  console.log(`created: ${made.json.full_name} (public)`);
} else if (r.ok) {
  console.log(`repo exists: ${r.json.full_name} private=${r.json.private}`);
  if (r.json.private) {
    console.error('الريبو خاص — القرار كان ريبو عام. وقفت.');
    process.exit(1);
  }
} else {
  console.error(`مشكلة في قراءة الريبو: ${r.status} ${r.json?.message || ''}`);
  process.exit(1);
}

// 3) push
const tmp = mkdtempSync(join(tmpdir(), 'zk-push-'));
const askpass = join(tmp, 'askpass.sh');
await writeFile(askpass, `#!/bin/sh\ncase "$1" in\n  Username*) echo "x-access-token" ;;\n  *) cat "$GH_TOKEN_FILE" ;;\nesac\n`);
await chmod(askpass, 0o700);

function git(args, extraEnv = {}) {
  return new Promise((resolve) => {
    const child = spawn('git', args, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_ASKPASS: askpass, GIT_TERMINAL_PROMPT: '0', ...extraEnv },
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('close', (code) => resolve({ code, out, err }));
  });
}

const remote = `https://github.com/${owner}/${repo}.git`;
const existing = await git(['remote', 'get-url', 'origin']);
if (existing.code === 0) {
  await git(['remote', 'set-url', 'origin', remote]);
} else {
  await git(['remote', 'add', 'origin', remote]);
}
const branch = (await git(['rev-parse', '--abbrev-ref', 'HEAD'])).out.trim() || 'main';
const push = await git(['push', '-u', 'origin', `${branch}:main`, '--force-with-lease']);
if (push.code !== 0) {
  // أول push على ريبو فاضي: --force-with-lease مش بيلاقي مرجع، فبنجرب push عادي
  const push2 = await git(['push', '-u', 'origin', `${branch}:main`]);
  if (push2.code !== 0) {
    console.error('فشل الـpush:');
    console.error((push2.err || push.err).replaceAll(token, '***'));
    rmSync(tmp, { recursive: true, force: true });
    process.exit(1);
  }
  console.log('pushed (initial)');
} else {
  console.log('pushed');
}
rmSync(tmp, { recursive: true, force: true });

// 4) تشغيل Pages من main /docs
const pagesBody = JSON.stringify({ source: { branch: 'main', path: '/docs' } });
let p = await api(`/repos/${owner}/${repo}/pages`, { method: 'POST', body: pagesBody });
if (p.status === 409 || p.status === 422) {
  p = await api(`/repos/${owner}/${repo}/pages`, { method: 'PUT', body: pagesBody });
}
if (!p.ok) {
  console.error(`فشل تشغيل Pages: ${p.status} ${p.json?.message || ''}`);
  if (p.json?.message) console.error(JSON.stringify(p.json.errors || p.json));
  process.exit(1);
}
const siteUrl = p.json.html_url || `https://${owner.toLowerCase()}.github.io/${repo}/`;
console.log(`pages: ${siteUrl}`);

// 5) استنى البيلد
const started = Date.now();
let built = false;
let last = '';
while ((Date.now() - started) / 1000 < waitSec) {
  const b = await api(`/repos/${owner}/${repo}/pages/builds/latest`);
  if (b.ok) {
    last = `${b.json.status}${b.json.error?.message ? ' — ' + b.json.error.message : ''}`;
    if (b.json.status === 'built') {
      built = true;
      break;
    }
    if (b.json.status === 'errored') break;
  }
  await new Promise((r) => setTimeout(r, 10000));
}
console.log(`build: ${built ? 'built' : last || 'timeout'}`);
if (!built) process.exit(1);

// 6) تأكيد إن اللينك بيفتح فعلاً
if (!verify) {
  console.log(`done: ${siteUrl}`);
  process.exit(0);
}

const chrome =
  process.env.CHROME ||
  ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].find(
    (c) => spawnSync('which', [c]).status === 0
  );
if (!chrome) {
  console.log('Chrome مش موجود — مش هقدر أتأكد من اللينك بنفسي');
  process.exit(1);
}

const qs = new URLSearchParams({ pack: 'sci-g4-t1', t: 'ذاكر', p: '01061742814', w: 'ذاكر' });
const livePrint = `${siteUrl}print.html?${qs}`;
function chromeRun(args) {
  return new Promise((resolve) => {
    const profile = mkdtempSync(join(tmpdir(), 'zk-live-'));
    const child = spawn(
      chrome,
      ['--headless=new', '--disable-gpu', '--no-sandbox', `--user-data-dir=${profile}`, ...args],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );
    let stdout = '';
    child.stdout.on('data', (d) => (stdout += d));
    const timer = setTimeout(() => child.kill('SIGKILL'), 120000);
    child.on('close', () => {
      clearTimeout(timer);
      rmSync(profile, { recursive: true, force: true });
      resolve(stdout);
    });
  });
}

const dom = await chromeRun(['--virtual-time-budget=40000', '--dump-dom', livePrint]);
const pages = (dom.match(/class="[^"]*\bpage\b/g) || []).length;
const shot = join(process.env.SHOT_DIR || tmpdir(), `zaker-live-cover.png`);
await chromeRun(['--window-size=900,1300', '--virtual-time-budget=20000', `--screenshot=${shot}`, livePrint]);

console.log(`live: ${livePrint}`);
console.log(`pages from live site: ${pages}`);
console.log(`screenshot: ${shot}`);
if (pages < 10) {
  console.error('result: FAIL — الموقع فتح بس الملزمة مش بتترسم');
  process.exit(1);
}
console.log(`result: PASS — ${siteUrl}`);
