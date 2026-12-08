// يبني public/content/index.json من ملفات pack.json الموجودة في public/content/packs
// الاستخدام: node tools/scan-packs.mjs
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packsDir = join(root, 'public/content/packs');

const dirs = (await readdir(packsDir, { withFileTypes: true }))
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const packs = [];
const grades = new Map();

for (const dir of dirs) {
  const pack = JSON.parse(await readFile(join(packsDir, dir, 'pack.json'), 'utf8'));
  let pages = 0;
  for (const f of pack.files) {
    const html = await readFile(join(packsDir, dir, f), 'utf8');
    pages += (html.match(/class="page"/g) || []).length;
  }
  packs.push({
    id: pack.id,
    grade: pack.grade,
    gradeName: pack.gradeName,
    subject: pack.subject,
    subjectName: pack.subjectName,
    term: pack.term,
    title: pack.title,
    pages,
  });
  grades.set(pack.grade, pack.gradeName);
}

packs.sort((a, b) => a.grade.localeCompare(b.grade) || a.term - b.term || a.subjectName.localeCompare(b.subjectName, 'ar'));

const out = {
  generated: new Date().toISOString().slice(0, 10),
  grades: [...grades].map(([id, name]) => ({ id, name })).sort((a, b) => a.id.localeCompare(b.id)),
  packs,
};

await writeFile(join(root, 'public/content/index.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(`wrote index.json — ${packs.length} pack(s), ${out.grades.length} grade(s)`);
