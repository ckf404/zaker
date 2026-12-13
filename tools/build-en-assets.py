#!/usr/bin/env python3
"""أغلفة وعينات فيزياء الإنجليزي (الترم الأول) — من ملفات المكتبة الحقيقية.

    python3 tools/build-en-assets.py            # يبني الأغلفة + العينات
    python3 tools/build-en-assets.py --check    # جدول بس

المصدر: docs/library/phy-b2-en-N.pdf
الغلاف: صفحة 1 من الملف نفسه (نفس طريقة باقي المواد على الموقع)
العينة: صفحات مختارة بالمحتوى (غلاف + بداية الشرح/الأسئلة + صفحة من النص + الآخر)
        ومختومة «عينة مجانية» بنفس دالة build-samples.py
"""
import os
import sys

import pymupdf
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib.util

_spec = importlib.util.spec_from_file_location('bs', os.path.join(HERE, 'build-samples.py'))
bs = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bs)

ROOT = os.path.dirname(HERE)
LIB = os.path.join(ROOT, 'docs/library')
COVERS = os.path.join(ROOT, 'docs/v2/covers')
SAMPLES = os.path.join(ROOT, 'docs/v2/samples')
COVER_W = 560

# صفحات العينة (تبدأ من 1) — مختارة على تركيب كل ملزمة:
#  1 شرح الميكانيكا 25ص : غلاف + درس 1-1 (شرح/تدريب) + درس 1-2 + نص الفصل + الآخر
#  2 بنك أسئلة الميكانيكا 37ص : غلاف + أول درس (اختيار/تكملة/مقالي) + نص + الآخر
#  3 شرح الموجات 23ص : غلاف + درس 2-1 (شرح/تدريب) + نص + الآخر
#  4 بنك أسئلة الموجات 34ص : غلاف + أول درس + نص + الآخر
#  5/6 الكويزات : غلاف + كويز أول (صفحتين) + نص + مفتاح الإجابة في الآخر
#  7/8 ملخص القوانين 4ص : غلاف + أول صفحة قوانين
#  9 التقييمات 47ص : غلاف + تقييم + إجاباته + نص + الآخر
# 10 الاختبارات الشاملة 18ص : غلاف + ورقة أ (اختيار/مقالي) + ورقة ب + الآخر
# 11 المراجعة النهائية 14ص : غلاف + الخطة + ملخص القوانين + أسئلة متوقعة + الآخر
SAMPLE_PAGES = {
    1: [1, 2, 3, 4, 14, 25],
    2: [1, 2, 3, 4, 20, 37],
    3: [1, 2, 3, 12, 23],
    4: [1, 2, 3, 17, 34],
    5: [1, 2, 3, 15, 26],
    6: [1, 2, 3, 14, 24],
    7: [1, 2],
    8: [1, 2],
    9: [1, 2, 3, 20, 47],
    10: [1, 2, 4, 9, 18],
    11: [1, 2, 3, 10, 14],
}


# فيزياء الترم الثاني إنجليزي (phy-b2-t2-en-N.pdf)
#  1 شرح المحور الأول 25ص : غلاف + درس 1-1 (شرح/تدريب) + درس 1-2 + نص + الآخر
#  2 بنك أسئلة المحور الأول 37ص : غلاف + أول درس (اختيار/تكملة/مقالي) + نص + الآخر
#  3 شرح المحور الثاني 21ص : غلاف + درس 3-1 + نص + الآخر
#  4 بنك أسئلة المحور الثاني 31ص : غلاف + أول درس + نص + الآخر
#  5/6 الكويزات : غلاف + كويز أول + نص + مفتاح الإجابة
#  7/8 ملخص القوانين 5ص : غلاف + أول صفحتين قوانين
#  9 التقييمات 45ص : غلاف + تقييم + إجابته + نص + الآخر
# 10 الاختبارات الشاملة 18ص : غلاف + ورقة أ + ورقة ب + الآخر
# 11 المراجعة النهائية 18ص : غلاف + الخطة + القوانين + الأسئلة المتوقعة + الآخر
T2_SAMPLE_PAGES = {
    1: [1, 2, 3, 4, 14, 25],
    2: [1, 2, 3, 4, 20, 37],
    3: [1, 2, 3, 11, 21],
    4: [1, 2, 3, 16, 31],
    5: [1, 2, 3, 15, 26],
    6: [1, 2, 3, 13, 22],
    7: [1, 2, 3],
    8: [1, 2, 3],
    9: [1, 2, 3, 20, 45],
    10: [1, 2, 4, 9, 18],
    11: [1, 2, 3, 10, 18],
}


def build(prefix, pages_map, check):
    rows = []
    for n in sorted(pages_map):
        lib_name = '%s-%d' % (prefix, n)
        src = os.path.join(LIB, lib_name + '.pdf')
        if not os.path.exists(src):
            print('ناقص:', src)
            continue
        doc = pymupdf.open(src)
        cover = os.path.join(COVERS, lib_name + '.webp')
        if not check:
            pix = doc[0].get_pixmap(dpi=96)
            img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
            h = round(img.height * COVER_W / img.width)
            img = img.resize((COVER_W, h), Image.LANCZOS)
            img.save(cover, 'WEBP', quality=80, method=6)
        picks = [p - 1 for p in pages_map[n] if 1 <= p <= doc.page_count]
        picks = sorted(set(picks))
        sample = os.path.join(SAMPLES, lib_name + '.pdf')
        if not check:
            bs.write(doc, picks, sample)
        rows.append((lib_name, doc.page_count, len(picks),
                     ','.join(str(i + 1) for i in picks),
                     os.path.getsize(sample) // 1024 if os.path.exists(sample) else 0))
        doc.close()
    for r in rows:
        print('%-18s %3d صفحة · عينة %d صفحات (%s) · %d كيلو' % r)
    print('ملفات: %d' % len(rows))


def main():
    check = '--check' in sys.argv
    build('phy-b2-en', SAMPLE_PAGES, check)
    build('phy-b2-t2-en', T2_SAMPLE_PAGES, check)


if __name__ == '__main__':
    main()
