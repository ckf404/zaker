#!/usr/bin/env node
// بيحط كلاس ضغط (.tight أو .tighter) على صفحات معيّنة برقمها في الملزمة.
// الاستخدام: node tools/mark-tight.mjs 3 45 [--class tighter] [--pack sci-g4-t1]
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const clsIdx = args.indexOf('--class');
const cls = clsIdx >= 0 ? args[clsIdx + 1] : 'tight';
const packIdx = args.indexOf('--pack');
const packId = packIdx >= 0 ? args[packIdx + 1] : 'sci-g4-t1';
const skip = new Set();
if (clsIdx >= 0) skip.add(clsIdx + 1);
if (packIdx >= 0) skip.add(packIdx + 1);
const targets = args
  .filter((a, i) => !a.startsWith('--') && !skip.has(i))
  .map(Number)
  .filter((n) => Number.isFinite(n));

if (!targets.length) {
  console.error('usage: node tools/mark-tight.mjs <page...> [--class tight|tighter] [--pack <id>]');
  process.exit(1);
}

const packDir = join(root, 'docs/content/packs', packId);
const pack = JSON.parse(await readFile(join(packDir, 'pack.json'), 'utf8'));

let pageNo = 0;
const touched = [];
for (const rel of pack.files) {
  const path = join(packDir, rel);
  let html = await readFile(path, 'utf8');
  const starts = [...html.matchAll(/<div class="page[^"]*">/g)];
  let changed = false;
  // من الآخر للأول عشان ما نغيّرش مواضع اللي بعده
  for (let i = starts.length - 1; i >= 0; i--) {
    pageNo++;
  }
  pageNo -= starts.length; // نرجّع العدّاد لأول الملف
  const edits = [];
  for (let i = 0; i < starts.length; i++) {
    const n = pageNo + i + 1;
    if (!targets.includes(n)) continue;
    const tag = starts[i][0];
    const classes = tag.match(/class="([^"]*)"/)[1].split(/\s+/).filter(Boolean);
    if (!classes.includes('tight')) classes.push('tight');
    if (cls === 'tighter' && !classes.includes('tighter')) classes.push('tighter');
    edits.push({ index: starts[i].index, length: tag.length, replacement: `<div class="${classes.join(' ')}">` });
    touched.push(n);
  }
  for (const e of edits.reverse()) {
    html = html.slice(0, e.index) + e.replacement + html.slice(e.index + e.length);
  }
  pageNo += starts.length;
  if (edits.length) {
    await writeFile(path, html, 'utf8');
    console.log(`${rel}: ${edits.length} page(s) marked`);
  }
}

if (!touched.length) console.log('no matching pages');
else console.log('marked pages:', touched.sort((a, b) => a - b).join(', '));
