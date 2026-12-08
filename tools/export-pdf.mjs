#!/usr/bin/env node
// تصدير الملزمة PDF من غير ما نفتح متصفح بإيدنا (نفس مسار window.print).
// الاستخدام:
//   node tools/export-pdf.mjs [--pack sci-g4-t1] [--teacher "ذاكر"] [--phone 01061742814]
//                             [--watermark "..."] [--out /downloads/zaker.pdf]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = join(root, 'docs');
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.indexOf('--' + n) >= 0 ? argv[argv.indexOf('--' + n) + 1] : d);
const packId = opt('pack', 'sci-g4-t1');
const teacher = opt('teacher', 'ذاكر');
const phone = opt('phone', '01061742814');
const watermark = opt('watermark', teacher);
const out = opt('out', '/downloads/zaker-export.pdf');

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

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let rel = decodeURIComponent(url.pathname.slice(1));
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

const qs = new URLSearchParams({ pack: packId, t: teacher, p: phone, w: watermark, np: '1' });
const target = `http://127.0.0.1:${server.address().port}/print.html?${qs}`;

const profile = mkdtempSync(join(tmpdir(), 'zk-pdf-'));
await new Promise((resolve) => {
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--user-data-dir=${profile}`,
      '--virtual-time-budget=60000',
      '--no-pdf-header-footer',
      '--print-to-pdf-no-header',
      `--print-to-pdf=${out}`,
      target,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const timer = setTimeout(() => child.kill('SIGKILL'), 180000);
  child.on('close', () => {
    clearTimeout(timer);
    resolve();
  });
});
server.close();
rmSync(profile, { recursive: true, force: true });

if (!existsSync(out)) {
  console.error('مفيش PDF اتطلع');
  process.exit(1);
}
const size = statSync(out).size;
const info = spawnSync('pdfinfo', [out], { encoding: 'utf8' });
const pages = (info.stdout || '').match(/^Pages:\s+(\d+)/m)?.[1] || '?';
console.log(`out: ${out}`);
console.log(`size: ${(size / 1024 / 1024).toFixed(2)} MB`);
console.log(`pages: ${pages}`);
