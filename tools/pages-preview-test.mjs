#!/usr/bin/env node
// محاكاة استضافة GitHub Pages: الموقع تحت مسار فرعي /zaker/ زي ما هيطلع بالظبط.
// الاستخدام: node tools/pages-preview-test.mjs [--pack sci-g4-t1]
// بيطبع عدد الصفحات اللي اتعملت + مسار سكرين شوت للغلاف، وبيرجع 1 لو حاجة ناقصة.
import { createServer } from 'node:http';
import { readFile, mkdtemp, cp, rm } from 'node:fs/promises';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = join(root, 'docs');
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.indexOf('--' + n) >= 0 ? argv[argv.indexOf('--' + n) + 1] : d);
const packId = opt('pack', 'sci-g4-t1');
const prefix = opt('prefix', '/zaker/');

const chrome =
  process.env.CHROME ||
  ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].find(
    (c) => spawnSync('which', [c]).status === 0
  );
if (!chrome) {
  console.error('Chrome/Chromium not found (set CHROME=...)');
  process.exit(2);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

// الخدمة تحت /zaker/ فقط، وبنسبة 404 لأي حاجة برة المسار ده — أقرب محاكاة للـPages.
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith(prefix)) {
    res.writeHead(404).end('outside prefix');
    return;
  }
  let rel = decodeURIComponent(url.pathname.slice(prefix.length));
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const file = join(docs, rel);
  if (!file.startsWith(docs) || !existsSync(file)) {
    res.writeHead(404).end('missing: ' + rel);
    return;
  }
  const body = await readFile(file);
  res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' });
  res.end(body);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}${prefix.replace(/\/$/, '')}`;
const out = mkdtempSync(join(tmpdir(), 'zk-pages-'));

function chromeRun(args) {
  return new Promise((resolve) => {
    const profile = mkdtempSync(join(tmpdir(), 'zk-prof-'));
    const child = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-sandbox', `--user-data-dir=${profile}`, ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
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

const qs = new URLSearchParams({ pack: packId, t: 'ذاكر', p: '01061742814', w: 'ذاكر' });
const printUrl = `${base}/print.html?${qs}`;

const dom = await chromeRun(['--virtual-time-budget=30000', '--dump-dom', printUrl]);
const pages = (dom.match(/class="[^"]*\bpage\b/g) || []).length;
const cover = join(out, 'pages-cover.png');
await chromeRun(['--window-size=900,1300', '--virtual-time-budget=15000', `--screenshot=${cover}`, printUrl]);

const formShot = join(out, 'pages-form.png');
await chromeRun(['--window-size=430,900', '--virtual-time-budget=10000', `--screenshot=${formShot}`, `${base}/`]);

server.close();

console.log(`base: ${base}`);
console.log(`pages rendered from subpath: ${pages}`);
console.log(`cover screenshot: ${cover}`);
console.log(`form screenshot:  ${formShot}`);
if (pages < 10) {
  console.error('result: FAIL (too few pages — resources likely not loading from the subpath)');
  process.exit(1);
}
console.log('result: PASS');
