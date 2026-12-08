# zaker-api — مزامنة عملاء «ذاكر» بين الأجهزة

الموقع (`docs/`) ستاتيك على GitHub Pages ومفيش فيه سيرفر. الـWorker ده بيخلي بيانات
العملاء مشتركة بين الموبايل واللاب: الصفحة بتقرأ وتكتب عليه، و`localStorage` بيبقى كاش بس.

## إيه اللي بيتخزن
ملف JSON واحد في KV تحت المفتاح `store`:

```
{ "rev": 3, "updatedAt": 1765..., "customers": [ { id, name, phone, note,
   createdAt, updatedAt, deletedAt?, deleted?, orders: [ { id, packId, grade,
   subject, term, note, addedAt, generatedAt } ] } ] }
```

مفيش أي حاجة تانية بتتخزن: مفيش صور ولا ملفات ولا أكواد. حجم الملف عشرات الكيلوبايتات.

## المسارات
| المسار | إيه بيعمل |
|---|---|
| `GET /api/health` | فحص إن الـWorker شغال |
| `POST /api/login` `{password}` | بيرجع توكن ثابت مشتق من الباسورد (HMAC) |
| `GET /api/store` | بيرجع كل العملاء |
| `PUT /api/store` `{customers}` | بيدمج ويحفظ ويرجع النسخة المدموجة |

كل المسارات ما عدا `/` و`/api/health` و`/api/login` محتاجة `Authorization: Bearer <token>`.

## الدمج (إزاي مفيش حاجة بتضيع)
- لكل عميل، النسخة اللي `updatedAt` بتاعها أحدث هي اللي بتكسب (الاسم/الرقم/الملاحظة).
- الطلبات بتتحد (union) بالـ`id`، فلو الموبايل ضاف مادة واللاب عدّل الاسم، الاتنين بيتحفظوا.
- الحذف بيتسجل كعلامة (`deletedAt`) ويفضل ٩٠ يوم، وبيقفل الرجوع إلا لو فيه تعديل أحدث منه بثانية.

## الأمان
- باسورد واحد بيتحفظ كـsecret في الـWorker (`ZAKER_PASS`)، والتوكن مشتق منه بـHMAC،
  فمفيش قراءة KV لكل طلب. تغيير الباسورد بيلغي كل الأجهزة القديمة.
- CORS مقفول على `https://ckf404.github.io` و`localhost` بس.
- حد أقصى لحجم الطلب ٢ ميجا، وأي محاولة دخول غلط بتستنى ٣٥٠ مللي.
- البيانات مش مشفرة جوه KV، ومحدش بيوصلها غير بالباسورد. الموقع نفسه عام، البيانات لأ.

## النشر
```bash
CF_TOKEN=... ZAKER_PASS=... ./deploy/api/deploy.sh
```
السكربت بيعمل: KV namespace باسم `ZAKER_KV` → رفع `worker.mjs` → ضبط السر → تفعيل
`zaker-api.farsmstfyfars056.workers.dev` → فحص `/api/health`.

## تغيير الباسورد بعدين
```bash
curl -X PUT "$API/workers/scripts/zaker-api/secrets" -H "Authorization: Bearer $CF_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{"name":"ZAKER_PASS","text":"<الباسورد الجديد>","type":"secret_text"}'
```
بعدها كل الأجهزة هتطلب الدخول من جديد.

## الاختبارات
```bash
node deploy/api/worker.test.mjs     # ١٥ اختبار على منطق الـAPI والدمج
```

## حدود لازم تفضل في الحسبان
- KV على حساب Cloudflare كله مشترك (حصل قطع ٥ ديسمبر من كتر القراءات). عشان كده
  الصفحة بتقرأ مرة واحدة عند الفتح، ومفيش أي polling، والكتابة متجمعة (debounce ١.٢ ثانية).
- KV بيحفظ نسخة واحدة (last write wins على مستوى الملف) — عشان كده الدمج بيحصل في السيرفر
  على النسخة الموجودة قبل الحفظ.
- D1 بديل بحدود أعلى، لكن التوكن الحالي مالوش صلاحية D1.
