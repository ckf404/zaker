#!/usr/bin/env node
// تركيب حزمة قوالب جديدة كـcontent pack.
// الاستخدام: node tools/pack-install.mjs <zip|folder> [--pack sci-g4-t1]
//
// بياخد حزمة القوالب (اللي فيها tpl/)، ينقل الصفحات بأسماء مرتبة،
// يحط style.css + إضافاتنا (tools/pack-additions.css)، ينسخ الخطوط،
// ويكتب pack.json، وبعدها يبني الفهرس.
import { readFile, writeFile, copyFile, mkdir, rm, readdir, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const src = args.find((a) => !a.startsWith('--'));
const packFlag = args.indexOf('--pack');
const packId = packFlag >= 0 ? args[packFlag + 1] : 'sci-g4-t1';

if (!src) {
  console.error('usage: node tools/pack-install.mjs <zip|folder> [--pack <id>]');
  process.exit(1);
}

let work = src;
let tmp = null;
if (!existsSync(src)) {
  console.error('not found:', src);
  process.exit(1);
}
if (src.endsWith('.zip')) {
  tmp = join('/tmp', 'pack-install-' + Date.now());
  await mkdir(tmp, { recursive: true });
  execFileSync('unzip', ['-q', src, '-d', tmp]);
  work = tmp;
}

async function findTpl(dir) {
  if (existsSync(join(dir, 'style.css'))) return dir;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const found = await findTpl(join(dir, e.name));
    if (found) return found;
  }
  return null;
}

const tpl = await findTpl(work);
if (!tpl) {
  console.error('no tpl/ (style.css) found in', src);
  process.exit(1);
}

const packDir = join(root, 'docs/content/packs', packId);
await mkdir(join(packDir, 'pages'), { recursive: true });

// 1) الصفحات: front_summary -> front، chN_summary -> chN، glossary -> glossary
const files = await readdir(tpl);
const pages = [];
for (const f of files) {
  let out = null;
  let order = 0;
  if (f === 'front_summary.html') { out = 'front.html'; order = 0; }
  else if (f === 'glossary.html') { out = 'glossary.html'; order = 999; }
  else {
    const m = f.match(/^ch(\d+)_summary\.html$/);
    if (m) { out = `ch${m[1]}.html`; order = Number(m[1]); }
  }
  if (!out) continue;
  await copyFile(join(tpl, f), join(packDir, 'pages', out));
  pages.push({ file: `pages/${out}`, order });
}
pages.sort((a, b) => a.order - b.order);

// 2) الستايل + إضافاتنا + الخطوط
const upstreamCss = await readFile(join(tpl, 'style.css'), 'utf8');
const additions = await readFile(join(root, 'tools/pack-additions.css'), 'utf8');
const MARKER = '/* ===== zaker-additions (من tools/pack-additions.css) ===== */';
await writeFile(join(packDir, 'style.css'), upstreamCss.trimEnd() + '\n\n' + MARKER + '\n' + additions, 'utf8');

const fontSrc = join(tpl, 'fonts');
if (existsSync(fontSrc)) {
  await mkdir(join(packDir, 'fonts'), { recursive: true });
  for (const f of await readdir(fontSrc)) {
    await copyFile(join(fontSrc, f), join(packDir, 'fonts', f));
  }
}

// 3) pack.json (بنحافظ على بيانات الحزمة لو موجودة)
const packJsonPath = join(packDir, 'pack.json');
let meta = {
  id: packId,
  grade: 'g4',
  gradeName: 'الصف الرابع الابتدائي',
  subject: 'sci',
  subjectName: 'العلوم',
  term: 1,
  title: 'العلوم — رابعة ابتدائي — الترم الأول',
  notes: '',
};
if (existsSync(packJsonPath)) {
  const old = JSON.parse(await readFile(packJsonPath, 'utf8'));
  meta = { ...meta, ...old };
}
meta.files = pages.map((p) => p.file);
await writeFile(packJsonPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');

// 4) نفس الحزمة للمحرّك الأصلي (engine/tpl) — للتصدير الدفعي
const engineTpl = join(root, 'engine/tpl');
await mkdir(join(engineTpl, 'fonts'), { recursive: true });
await writeFile(join(engineTpl, 'style.css'), upstreamCss.trimEnd() + '\n\n' + additions, 'utf8');
for (const f of files) {
  if (/^(front_summary|glossary|ch\d+_summary|page_\w+)\.html$/.test(f)) {
    await copyFile(join(tpl, f), join(engineTpl, f));
  }
}
if (existsSync(fontSrc)) {
  for (const f of await readdir(fontSrc)) {
    await copyFile(join(fontSrc, f), join(engineTpl, 'fonts', f));
  }
}

if (tmp) await rm(tmp, { recursive: true, force: true });

console.log(`installed ${pages.length} page file(s) into docs/content/packs/${packId}`);
for (const p of pages) console.log('  ', p.file);

execFileSync(process.execPath, [join(root, 'tools/scan-packs.mjs')], { stdio: 'inherit' });
