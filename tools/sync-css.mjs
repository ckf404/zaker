#!/usr/bin/env node
// إعادة دمج tools/pack-additions.css في style.css الحزمة من غير ما نعيد تركيب الحزمة.
// بيدور على العلامة MARKER ويقص عندها، فالإضافات القديمة بتتشال والجديدة بتتحط.
// الاستخدام: node tools/sync-css.mjs [--pack sci-g4-t1]
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MARKER = '/* ===== zaker-additions (من tools/pack-additions.css) ===== */';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const i = argv.indexOf('--pack');
const packId = i >= 0 ? argv[i + 1] : 'sci-g4-t1';

const cssPath = join(root, 'docs/content/packs', packId, 'style.css');
const additions = await readFile(join(root, 'tools/pack-additions.css'), 'utf8');

let css = await readFile(cssPath, 'utf8');
const at = css.indexOf(MARKER);
if (at >= 0) {
  css = css.slice(0, at);
} else {
  // مفيش علامة (ملف من نسخة قديمة): بنشيل آخر بلوك إضافات لو موجود
  const firstAddition = additions.split('\n').find((l) => l.startsWith('/* =====') && !l.includes('zaker-additions'));
  if (firstAddition) {
    const j = css.indexOf(firstAddition);
    if (j >= 0) css = css.slice(0, j);
  }
}

await writeFile(cssPath, css.trimEnd() + '\n\n' + MARKER + '\n' + additions, 'utf8');
console.log(`synced additions into ${cssPath}`);
