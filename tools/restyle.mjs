#!/usr/bin/env node
// بيحوّل صفحات الحزمة لتصميم ذاكر المتفق عليه:
//  - فوتر شريط: اسم المدرس يمين، رقم الصفحة نص، الموبايل شمال
//  - اسم الملزمة في الزاوية فوق بخط صغير (بدل ما كان تحت)
//  - سطر المصدر يتحوّل لختم باهت صغير فيه أرقام الصفحات بس
//  - شيل أي ذكر لكتاب الوزارة من نص الصفحات
// الاستخدام: node tools/restyle.mjs [--pack sci-g4-t1]
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const packIdx = argv.indexOf('--pack');
const packId = packIdx >= 0 ? argv[packIdx + 1] : 'sci-g4-t1';

const packDir = join(root, 'docs/content/packs', packId);
const pack = JSON.parse(await readFile(join(packDir, 'pack.json'), 'utf8'));
const terms = ['الأول', 'الثاني'];
const brandLine = pack.brandLine ||
  `ذاكر — ${pack.subjectName} — ${pack.gradeShort || pack.gradeName} — الترم ${terms[pack.term - 1] || pack.term}`;

const total = { foot: 0, meta: 0, stamp: 0, ministry: 0, cover: 0, plate: 0 };

for (const rel of pack.files) {
  const path = join(packDir, rel);
  let html = await readFile(path, 'utf8');
  const before = html;

  html = html.replace(
    /<div class="foot">(?!<div class="f-name")[\s\S]*?<div class="pgnum">([^<]*)<\/div><\/div>/g,
    (_, pageLabel) =>
      `<div class="foot"><div class="f-name">{{TEACHER}}</div><div class="f-page">${pageLabel.trim()}</div><div class="f-phone">{{PHONE}}</div></div>`
  );
  total.foot += (before.match(/<div class="foot">(?!<div class="f-name")/g) || []).length;

  html = html.replace(
    /<div class="meta">(?!<div class="brandline")<div>[\s\S]*?<\/div><div>([^<]*)<\/div><\/div>/g,
    (_, rightLabel) =>
      `<div class="meta"><div class="brandline">${brandLine}</div><div class="filetag">${rightLabel.split('•')[0].trim()}</div></div>`
  );
  total.meta += (before.match(/<div class="meta">(?!<div class="brandline")/g) || []).length;

  html = html.replace(/<div class="brandline">[^<]*<\/div>/g, `<div class="brandline">${brandLine}</div>`);

  // اسم المدرس ورقمه في بلوك «إعداد» على الغلاف: الحزم الجديدة بتحط نقط بدل المتغيّرين
  const beforeCover = html;
  html = html
    .replace(/(أ\/)\s*[.…·]{2,}/g, '$1 {{TEACHER}}')
    .replace(/(واتساب\s*:)\s*[.…·]{2,}/g, '$1 {{PHONE}}');
  if (html !== beforeCover) total.cover = (total.cover || 0) + 1;

  // بلوك «إعداد / واتساب» بيتشال من الغلاف، وبيتحوّل لعَلامة فيها اسم الملزمة واسم المدرس
  if (rel === pack.files[0]) {
    const plate =
      '<div style="margin-top:20mm;text-align:center">' +
      '<div class="nameplate">' +
      `<div class="np-book">${pack.brandName || 'ذاكر'}</div>` +
      '<div class="np-teacher">أ/ {{TEACHER}}</div>' +
      '</div></div>';
    const block = /<div style="[^"]*text-align:center">\s*<div class="small"[^>]*>إعداد<\/div>[\s\S]*?<\/div>\s*<\/div>/;
    if (block.test(html)) {
      html = html.replace(block, plate);
      total.plate = (total.plate || 0) + 1;
    } else if (!html.includes('class="nameplate"')) {
      const at = html.indexOf('<div class="foot">');
      if (at > 0) {
        html = html.slice(0, at) + plate + '\n  ' + html.slice(at);
        total.plate = (total.plate || 0) + 1;
      }
    }
  }

  const srcCount = (html.match(/<div class="src">/g) || []).length;
  html = html.replace(/<div class="src">([\s\S]*?)<\/div>/g, (m, inner) => {
    const text = inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const pages = text.match(/ص\s*[٠-٩0-9]+\s*[–\-]\s*[٠-٩0-9]+/);
    return `<div class="stamp">${pages ? pages[0] : ''}</div>`;
  });
  total.stamp += srcCount;

  if (/كتاب الوزارة/.test(html)) {
    html = html
      .replace(/المحتوى من كتاب الوزارة\s*—\s*/g, '')
      .replace(/كتاب الوزارة\s*/g, '');
    total.ministry++;
  }

  if (html !== before) await writeFile(path, html, 'utf8');
}

console.log(`restyled pack ${packId}`);
console.log(`  footers: ${total.foot} | top bars: ${total.meta} | source stamps: ${total.stamp} | files cleaned: ${total.ministry} | cover: ${total.cover} | nameplate: ${total.plate}`);
console.log(`  brand line: ${brandLine}`);
