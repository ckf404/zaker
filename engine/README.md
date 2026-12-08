# قوالب ذاكر — محرك تصدير الملازم

ملفات الملزمة **قوالب HTML**، والبيانات الشخصية بتتحط وقت التصدير. السكريبت بياخد
اسم المدرس ورقمه والعلامة المائية، بيحطهم في كل صفحة، وبيطلّع ملف PDF واحد.

## المتطلبات
1. **Python 3.8+**
2. **Google Chrome أو Chromium** (هو اللي بيطبع الـPDF). لو مش في PATH: `--chrome "المسار"`.
3. **pdfunite** من `poppler-utils` لضم الصفحات في ملف واحد (أو `pip install pypdf` كبديل).

Linux: `sudo apt install chromium poppler-utils`
macOS: Chrome + `brew install poppler`

## الاستخدام
```bash
python3 build.py --teacher "أ/ محمد عبد الرحمن" --phone "01012345678" \
    --pages page_summary.html page_test.html page_key.html --out out/booklet.pdf
```

تصدير بالجملة لمجموعة مدرسين:
```bash
python3 build.py --teachers-json teachers.example.json
```

## المتغيرات المدعومة في القوالب
| المتغير | بيتحط فين |
|---|---|
| `{{TEACHER}}` | فوتر كل صفحة — اسم المدرس |
| `{{PHONE}}` | فوتر كل صفحة — الرقم |
| `{{WATERMARK}}` | العلامة المائية الباهتة خلف المحتوى |

أي متغير تاني (عنوان الفصل، رقم الصفحة، الدرجة) ثابت جوه القالب، وبيتعدل في HTML.

## الملفات
```
build.py                  محرك التصدير
requirements.txt          (اختياري)
teachers.example.json     مثال تصدير بالجملة
tpl/
  style.css               التصميم كامل (A4، إطار، علامة مائية، جداول، فوتر)
  fonts/                  الخطوط المستخدمة (Noto Sans Arabic, Noto Kufi Arabic, Cairo)
  page_summary.html       صفحة ملخص + خريطة ذهنية (SVG)
  page_test.html          صفحة اختبار
  page_key.html           صفحة نموذج إجابة
  ch1_summary.html        مثال وحدة كاملة (٩ صفحات: فصل كامل بملخصه)
```

## إضافة صف أو مادة جديدة
انسخ `tpl/` لمجلد جديد، عدّل نصوص الصفحات (والمحتوى) بس، وبعدها:
```bash
python3 build.py --tpl tpl_sci5 --teacher "..." --phone "..." --pages ... --out out/x.pdf
```
`build.py` و`style.css` مش بيتغيروا. لو عايز تصميم تاني، عدّل `style.css` بس.

## ملاحظات مهمة
- الترقيم مكتوب جوه كل صفحة (`صفحة ٤ من ٥٠`) — لو عدد الصفحات اتغير لازم يتحدّث في القوالب.
- كل صفحة A4 بالظبط (`@page { size: A4; margin: 0 }`)، فأي محتوى زيادة بيتقص، فاختبر أي صفحة بعد التعديل.
- الخطوط مرفقة في `tpl/fonts/` ومربوطة بـ `@font-face`، فالشكل ثابت على أي جهاز.
