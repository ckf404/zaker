#!/usr/bin/env python3
"""عينات فيزياء الترم الثاني (عربي) — اختيار صفحات بالمحتوى، مش بعدد.

كل عينة بتغطي: الغلاف + صفحة الفهرس (المصادر ودليل الصفحات) + درس كامل من
أول المحور (خريطة ذهنية + تعريفات + أشكال ومسائل) + درس من نص المحور +
آخر درس + صفحة إجابة/مفتاح لو الملف فيه.

    python3 tools/build-t2-samples.py            # يبني العينات + نسخة المكتبة + data.js
    python3 tools/build-t2-samples.py --check    # جدول قبل/بعد بس
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys

import pymupdf

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LIB = os.path.join(ROOT, 'docs/library')
V2_SAMPLES = os.path.join(ROOT, 'docs/v2/samples')
LIB_SAMPLES = os.path.join(ROOT, 'docs/library/samples')

_spec = importlib.util.spec_from_file_location('bs', os.path.join(HERE, 'build-samples.py'))
bs = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bs)

# أرقام الصفحات (تبدأ من 1) لكل ملف — مبنية على تركيب كل ملزمة:
#  1 شرح المحور الأول    : غلاف + فهرس + 12 درس × (خريطة/تعريفات/أشكال)
#  2 بنك أسئلة المحور الأول: غلاف + فهرس + 12 درس × (اختيار من متعدد/مسائل)
#  3 شرح المحور الثاني    : غلاف + فهرس + 10 دروس × 3
#  4 بنك أسئلة المحور الثاني: غلاف + فهرس + 10 دروس × 2
#  5/6 ملخص قوانين        : 3 صفحات (غلاف + صفحتين قوانين)
#  7 التقييمات            : 4 تقييمات + صفحة مفتاح الإجابة
#  8 الاختبارات الشاملة    : اختبار أ + إجاباته + اختبار ب + إجاباته
#  9 المراجعة النهائية     : جدول القانون + أخطاء شائعة + خطة 3 أيام
# 10/11 الكويزات          : غلاف + كويز لكل درس
SAMPLE_PAGES = {
    1:  [1, 2, 3, 4, 5, 21, 22, 23, 36, 37, 38],
    2:  [1, 2, 3, 4, 5, 6, 15, 16, 25, 26],
    3:  [1, 2, 3, 4, 5, 15, 16, 17, 30, 31, 32],
    4:  [1, 2, 3, 4, 5, 6, 11, 12, 21, 22],
    5:  [1, 2, 3],
    6:  [1, 2, 3],
    7:  [1, 2, 4, 5],
    8:  [1, 2, 4, 5],
    9:  [1, 3, 5],
    10: [1, 2, 3, 4, 7, 13],
    11: [1, 2, 3, 6, 9, 11],
}


def main():
    check = '--check' in sys.argv
    rows = []
    manifest = {}
    for n in sorted(SAMPLE_PAGES):
        src = os.path.join(LIB, 'phy-b2-t2-%d.pdf' % n)
        if not os.path.exists(src):
            print('!! مش موجود: %s' % src)
            continue
        doc = pymupdf.open(src)
        picks = [p - 1 for p in SAMPLE_PAGES[n] if 1 <= p <= doc.page_count]
        picks = sorted(set(picks))
        out_v2 = os.path.join(V2_SAMPLES, 'phy-t2-%02d.pdf' % n)
        out_lib = os.path.join(LIB_SAMPLES, 'phy-b2-t2-%d.pdf' % n)
        before = 0
        if os.path.exists(out_v2):
            d0 = pymupdf.open(out_v2)
            before = d0.page_count
            d0.close()
        if not check:
            os.makedirs(LIB_SAMPLES, exist_ok=True)
            bs.write(doc, picks, out_v2)
            shutil.copyfile(out_v2, out_lib)
            manifest['phy-b2-t2-%d' % n] = 'library/samples/phy-b2-t2-%d.pdf' % n
        rows.append((n, doc.page_count, before, len(picks),
                     ','.join(str(p + 1) for p in picks),
                     (os.path.getsize(out_v2) // 1024) if os.path.exists(out_v2) else 0))
        doc.close()

    print('%-4s %-9s %-9s %-9s %-6s %s' % ('ملف', 'الملف', 'قبل', 'بعد', 'حجم', 'الصفحات'))
    for n, total, before, after, picks, kb in rows:
        print('%-4d %-9s %-9s %-9s %-6s %s' % (
            n, '%d صفحة' % total, '%d' % before, '%d صفحة' % after, '%dك' % kb, picks))
    print('عينات: %d · متوسط %d صفحة' % (len(rows), round(sum(r[3] for r in rows) / len(rows), 1)))

    if check:
        return
    with open(os.path.join(LIB, 'samples.json'), 'w', encoding='utf-8') as f:
        json.dump({'updated': '2026-12-13', 'samples': manifest}, f,
                  ensure_ascii=False, indent=1)
        f.write('\n')
    # نسخة الكاش في data.js
    script = os.path.join(HERE, 'build-v2-data.py')
    if os.path.exists(script):
        subprocess.run([sys.executable, script], check=False)


if __name__ == '__main__':
    main()
