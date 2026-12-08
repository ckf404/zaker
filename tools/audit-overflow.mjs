#!/usr/bin/env node
// فحص آلي: هل محتوى أي صفحة بينزل على الفوتر أو برة الإطار؟
// الاستخدام: node tools/audit-overflow.mjs [--pack sci-g4-t1] [--teacher "أ/ ..."] [--phone 010...]
// محتاج Chrome/Chromium على الجهاز. بيطبع تقرير وبيرجع exit code 1 لو فيه صفحة بايظة.
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = join(root, 'docs');

const argv = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : dflt;
};
const packId = opt('pack', 'sci-g4-t1');
const teacher = opt('teacher', 'أ/ محمد عبد الله');
const phone = opt('phone', '01012345678');
const watermark = opt('watermark', teacher);

const chrome =
  process.env.CHROME ||
  ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].find((c) =>
    spawnSync('which', [c]).status === 0
  );
if (!chrome) {
  console.error('Chrome/Chromium not found (set CHROME=/path/to/chrome)');
  process.exit(2);
}

const AUDIT = `
<script>
(function(){
  var tries=0;
  function go(){
    var pages=document.querySelectorAll('#stage .page');
    if(!pages.length && tries++<120){ setTimeout(go,150); return; }
    var res=[];
    pages.forEach(function(pg,i){
      var frame=pg.querySelector('.frame')||pg;
      var fr=frame.getBoundingClientRect();
      var foot=pg.querySelector('.foot');
      var footTop=foot?foot.getBoundingClientRect().top:fr.bottom;
      var limit=Math.min(fr.bottom,footTop)-1.5;
      var maxBottom=-9999, el='';
      [].slice.call(frame.children).forEach(function(ch){
        if(ch.classList.contains('foot')||ch.classList.contains('wm')) return;
        var r=ch.getBoundingClientRect();
        if(r.bottom>maxBottom){maxBottom=r.bottom;el=(ch.className||ch.tagName).toString().slice(0,24);}
      });
      res.push({page:i+1,gapPx:Math.round((limit-maxBottom)*10)/10,el:el,cls:pg.className});
    });
    var pre=document.createElement('pre');
    pre.textContent='AUDIT_JSON:'+JSON.stringify(res);
    document.body.appendChild(pre);
  }
  go();
})();
</script>`;

const auditName = '__audit.html';
const auditPath = join(docs, auditName);
const printHtml = await readFile(join(docs, 'print.html'), 'utf8');
await writeFile(auditPath, printHtml.replace('</body>', AUDIT + '</body>'), 'utf8');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const file = join(docs, rel || 'index.html');
    if (!file.startsWith(docs)) throw new Error('bad path');
    const body = await readFile(file);
    const ext = file.slice(file.lastIndexOf('.'));
    res.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const qs = new URLSearchParams({ pack: packId, t: teacher, p: phone, w: watermark, np: '1' });
const target = `http://127.0.0.1:${port}/${auditName}?${qs}`;

const profile = mkdtempSync(join(tmpdir(), 'zk-audit-'));
const run = await new Promise((resolve) => {
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--user-data-dir=${profile}`,
      '--window-size=900,1200',
      '--virtual-time-budget=30000',
      '--dump-dom',
      target,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => (stdout += d));
  child.stderr.on('data', (d) => (stderr += d));
  const timer = setTimeout(() => child.kill('SIGKILL'), 90000);
  child.on('close', () => {
    clearTimeout(timer);
    resolve({ stdout, stderr });
  });
});

server.close();
rmSync(profile, { recursive: true, force: true });
await unlink(auditPath).catch(() => {});

const dom = run.stdout || '';
const m = dom.match(/AUDIT_JSON:(\[.*?\])<\/pre>/s);
if (!m) {
  console.error('audit failed: could not read page measurements');
  console.error((run.stderr || '').split('\n').slice(-5).join('\n'));
  process.exit(2);
}

const rows = JSON.parse(m[1]);
const bad = rows.filter((r) => r.gapPx < 0);
const tight = rows.filter((r) => r.gapPx >= 0 && r.gapPx < 6);

console.log(`pack: ${packId} | pages: ${rows.length}`);
if (bad.length) {
  console.log(`\nFAIL — ${bad.length} page(s) content reaches the footer:`);
  for (const r of bad.sort((a, b) => a.gapPx - b.gapPx)) {
    console.log(`  page ${r.page}: ${r.gapPx}px  (${r.el})  class="${r.cls}"`);
  }
}
if (tight.length) {
  console.log(`\nOK but tight (<6px): ${tight.map((r) => r.page + '(' + r.gapPx + 'px)').join(', ')}`);
}
const worst = rows.slice().sort((a, b) => a.gapPx - b.gapPx)[0];
console.log(`\nsmallest gap: page ${worst.page} = ${worst.gapPx}px`);
console.log(bad.length ? 'result: FAIL' : 'result: PASS');
process.exit(bad.length ? 1 : 0);
