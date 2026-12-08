# نشر «ذاكر» — تلات مسارات

الموقع كله ستاتيك (ملفات في `docs/`)، والتصدير بيحصل في متصفح المدرس. يعني مفيش سيرفر
ولا قاعدة بيانات في أي مسار من دول.

---

## المسار أ — ريبو GitHub خاص + Pages

**المطلوب:** باقة مدفوعة على GitHub (Pro)، لأن Pages على ريبو خاص مش متاح في الخطة المجانية.

**خطوات:**
1. ريبو خاص اسمه `zaker`.
2. push للكود على `main`.
3. Settings → Pages → Source = *Deploy from a branch* → `main` / `/docs`.

**تحذير مهم (متأكد منه من توثيق GitHub):** حتى لو الريبو خاص، **الموقع نفسه بيبقى متاح
على النت لأي حد عنده اللينك**. الخصوصية الكاملة للصفحة نفسها متاحة بس في GitHub
Enterprise Cloud. يعني المسار ده بيحمي الكود مش الملازم.

---

## المسار ب — Cloudflare Worker + بوابة حماية (بدون باقة مدفوعة)

ده المسار الوحيد اللي بيمنع أي حد من غير تصريح من إنه يفتح الملازم.

**ملفات الإعداد جاهزة في الريبو:** `wrangler.jsonc` + `deploy/cloudflare/worker.mjs`.

### ب-1: Cloudflare Access (تسجيل دخول بإيميل) — الأنضف

1. `npx wrangler deploy` من جذر الريبو → بيطلع Worker باسم `zaker` على
   `zaker.<الحساب>.workers.dev`.
2. من داشبورد Cloudflare: Zero Trust → Access → Applications → Add an application →
   *Self-hosted* → الدومين `zaker.<الحساب>.workers.dev`.
3. سياسة: Allow → Emails → إيميل فارس (وكمان أي مدرس هنضيفه بعدين).
4. كده أي حد مش في القايمة بيشوف صفحة تسجيل دخول ومش بيوصل للملفات خالص.

> توثيق Cloudflare بيقول صريح إن الـhostname المحمي ممكن يكون `workers.dev` نفسه،
> فمش محتاجين دومين مدفوع. Zero Trust مجاني لحد ٥٠ مستخدم.

### ب-2: باسورد واحد للكل (لو مش عايزين Access)

البوابة اللي في `deploy/cloudflare/worker.mjs` بتشتغل بـHTTP Basic Auth:

```bash
npx wrangler deploy
npx wrangler secret put ZAKER_PASS     # الباسورد
npx wrangler secret put ZAKER_USER     # اختياري، الافتراضي zaker
```

- الباسورد بيتولد ويتحفظ في الـvault، ومش بيتبعت في الشات.
- لو `ZAKER_PASS` مش متظبّط، الـWorker بيرفض كل الطلبات (مش بيفتح الموقع).
- منطق البوابة متجرّب محليًا: `node deploy/cloudflare/worker.test.mjs`.

**الفرق:** Access بيدّي كل واحد دخول بإيميله ويقدر يتشال لوحده؛ الباسورد الواحد
بيتشارك بين الكل ولو خرج برة لازم يتغير للكل.

---

## المسار ج — من غير استضافة

مفيش موقع خالص: الملفات بتتصدّر محليًا والـPDF هو اللي بيتبعت للمدرسين.
مفيد لو الحماية أهم من الراحة، بس كل تعديل في المحتوى معناه تصدير وتبعت من جديد.

---

## في كل المسارات

- التصدير: افتح `docs/print.html?pack=sci-g4-t1&t=<الاسم>&p=<الرقم>&w=<العلامة>` →
  «حفظ كـ PDF» (مع قفل «الرؤوس والتذييلات»).
- الفحص الآلي قبل أي نشر: `node tools/audit-overflow.mjs` (لازم PASS).
- `docs/` بيتحدّث بأدوات: `pack-install` → `restyle` → `mark-tight` → `scan-packs`.

---

## الحالة الحالية (منشور)

- **الموقع شغّال:** https://ckf404.github.io/zaker/
- الريبو: https://github.com/ckf404/zaker (عام)
- Pages: من `main` / مجلد `docs` — أي push على `main` بينشر أوتوماتيك في دقيقة تقريبًا.
- التوكن محفوظ في الخزنة باسم «GitHub token (zaker)» (صلاحية repo، ينتهي ٧ يناير ٢٠٢٧).

**طريقة تحديث الموقع:** عدّل → `git add -A && git commit -m "..."` → `git push origin main`.
