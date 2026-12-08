# ذاكر

برنامج ويب بيطلّع ملازم ومراجعات PDF جاهزة للطباعة، باسم المدرس ورقمه على كل صفحة.

- المدرس بيكتب اسمه ورقمه (والعلامة المائية لو عايز).
- بيختار الصف والمادة.
- البرنامج بيجمع صفحات الحزمة وبيطلع PDF كامل A4، والبيانات متطبقة على كل صفحة.

## إزاي بيطلع الـ PDF

مفيش سيرفر بيرسم الصفحات. الصفحات HTML/CSS عادية، والبرنامج بيبدّل
`{{TEACHER}}` / `{{PHONE}}` / `{{WATERMARK}}` في المتصفح نفسه وبعدين بينادي
`window.print()` على مقاس A4 (`@page { size: A4; margin: 0 }`).
يعني محرّك الطباعة هو متصفح المستخدم (Chrome/Edge/Safari) — مفيش Chrome على السيرفر،
ومفيش أي حاجة مدفوعة على الاستضافة. الخطوط جوه الحزمة وبتتحمّل مع الصفحة.

## الشكل

```
docs/
  index.html            فورم المدرس (اسم، رقم، علامة مائية، صف، مادة)
  print.html            بيجمّع صفحات الحزمة ويطبع
  assets/app.css|app.js
  content/
    index.json          فهرس الحزم (بيتولّد من pack.json)
    packs/<pack-id>/
      pack.json         بيانات الحزمة + ترتيب الصفحات
      style.css         ستايل الصفحات المشترك (A4 + @font-face)
      fonts/            Cairo + Noto Sans/Kufi Arabic
      pages/*.html      صفحات الملزمة (كل ملف ممكن يكون صفحة أو أكتر)
engine/                 محرّك Python الأصلي (بناء PDF من السيرفر دفعة واحدة)
tools/scan-packs.mjs    بيبني content/index.json من الحزم
```

## إضافة حزمة محتوى (صف/مادة/ترم جديد)

1. اعمل فولدر `docs/content/packs/<pack-id>/`.
2. حط جواه `pack.json` على نفس شكل الموجود، و`style.css` + `fonts/` (أو انسخهم من حزمة موجودة)، وصفحاتك في `pages/`.
3. شغّل `node tools/scan-packs.mjs` عشان يتحدّث الفهرس.
4. خلاص — الفورم هيقرا الحزمة من غير أي تعديل في الكود.

`pack.json`:

```json
{
  "id": "sci-g4-t1",
  "grade": "g4",
  "gradeName": "الصف الرابع الابتدائي",
  "subject": "sci",
  "subjectName": "العلوم",
  "term": 1,
  "title": "العلوم — رابعة ابتدائي — الترم الأول",
  "files": ["pages/summary.html", "pages/chapter1.html"]
}
```

## التشغيل محلي

```bash
cd public && python3 -m http.server 8080
# افتح http://localhost:8080
```

## الاستضافة (GitHub Pages)

الموقع كله ستاتيك وكل مساراته نسبية، فبيشتغل من جوه فولدر على Pages
(`https://<user>.github.io/zaker/`) زي ما بيشتغل من الجذر.

- الريبو بيتبني على Pages تلقائي: `.github/workflows/pages.yml` بيرفع `docs/` على Pages
  مع كل push على `main` (وبيشغّل `node tools/scan-packs.mjs` قبل الرفع عشان الفهرس يتحدّث).
- إعداد لمرة واحدة في الريبو: Settings → Pages → Source = **GitHub Actions**.
- مفيش سيرفر ومفيش خدمة مدفوعة؛ التصدير بيحصل في متصفح المدرس.

لو عايز تنشر يدوي من غير Actions: ارفع محتوى `docs/` نفسه كجذر للـPages
(فرع `gh-pages`)، أو فعّل Pages على فولدر `/docs` بعد نسخ `public` له.

## المحرّك الأصلي (engine/)

نسخة Python اللي بتطبع PDF من سيرفر فيه Chrome، مفيدة للتصدير الدفعي:

```bash
pip install -r engine/requirements.txt
python3 engine/build.py --teacher "أ/ اسم المدرس" --phone "010xxxxxxxx" \
  --pages engine/tpl/page_summary.html --out out/booklet.pdf
```

## ملاحظات على حزمة القوالب (نسخة 4d67bae0)

- الـ`@font-face` اتشال من `style.css` في النسخة الأخيرة، والخطوط لسه في `tpl/fonts/`.
  رجّعناه في `docs/content/packs/*/style.css` و`engine/tpl/style.css`، عشان الشكل مايتغيّرش
  على جهاز مش متسطّب عليه الخطوط.
- `style.css` بيستخدم `"Noto Naskh Arabic"` في ٩ أماكن (`.tile`, `.write`, `ol.qs .words`)،
  والخط ده مش موجود في `fonts/`، فبيرجع لخط تاني على الأجهزة اللي مش متسطّب عليها.
- `.steps` / `.step` / `.num` (بلوك الخطوات المرقّمة) كانت مستخدمة في ch1/ch2/ch3
  ومش معرّفة في `style.css` خالص، فالأرقام كانت بتنزل تحت النص والبلوك بيطول. ضفنا ليها
  تنسيق بسيط (دايرة خضرا + نص جانبها) في `style.css`.
- ٦ صفحات (3، 21، 36، 42، 45، 47) كان محتواها بينزل على الفوتر، فاتضافتلهم كلاسات
  `.tight` / `.tighter` في `style.css` (حشو جداول أقل + هوامش أقسام أقل، من غير حذف أي محتوى).
- الغلاف بقى بيحط `{{TEACHER}}` و`{{PHONE}}` مكان النقط.
