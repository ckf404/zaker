#!/usr/bin/env python3
"""ينقل ملفات فيزياء الترم الثاني (عربي) من /downloads للمكتبة، ويطلّع الأغلفة والعينات.

    python3 tools/build-t2-assets.py            # الأغلفة + العينات + نسخ الملفات
    python3 tools/build-t2-assets.py --check    # جدول بس

المصدر: /downloads/phy-b2-t2-N-<hash>.pdf  ->  docs/library/phy-b2-t2-N.pdf
"""
import glob
import os
import re
import shutil
import sys

import pymupdf
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util

_spec = importlib.util.spec_from_file_location(
    'bs', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build-samples.py'))
bs = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bs)

_t2s_spec = importlib.util.spec_from_file_location(
    't2s', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build-t2-samples.py'))
t2s = importlib.util.module_from_spec(_t2s_spec)
_t2s_spec.loader.exec_module(t2s)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = '/downloads'
LIB = os.path.join(ROOT, 'docs/library')
COVERS = os.path.join(ROOT, 'docs/v2/covers')
SAMPLES = os.path.join(ROOT, 'docs/v2/samples')
COVER_W = 560
MAX_SAMPLE = 8


def sources():
    out = {}
    for p in glob.glob(os.path.join(SRC, 'phy-b2-t2-*.pdf')):
        m = re.match(r'phy-b2-t2-(\d+)-', os.path.basename(p))
        if m:
            out[int(m.group(1))] = p
    return out


def main():
    check = '--check' in sys.argv
    srcs = sources()
    rows = []
    for n in sorted(srcs):
        lib_name = 'phy-b2-t2-%d' % n
        dst = os.path.join(LIB, lib_name + '.pdf')
        if not check and not os.path.exists(dst):
            shutil.copy2(srcs[n], dst)
        doc = pymupdf.open(dst if os.path.exists(dst) else srcs[n])
        # الغلاف
        cover = os.path.join(COVERS, lib_name + '.webp')
        if not check:
            pix = doc[0].get_pixmap(dpi=96)
            img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
            h = round(img.height * COVER_W / img.width)
            img = img.resize((COVER_W, h), Image.LANCZOS)
            img.save(cover, 'WEBP', quality=80, method=6)
        # العينة — الصفحات المختارة في tools/build-t2-samples.py (اختيار بالمحتوى)
        picks = [p - 1 for p in t2s.SAMPLE_PAGES.get(n, []) if 1 <= p <= doc.page_count]
        picks = sorted(set(picks))
        if not picks:                      # احتياطي لو الملف مش في الخريطة
            n_pages = min(MAX_SAMPLE, bs.pages_for(doc.page_count))
            picks = bs.pick_pages(doc, n_pages)
        sample = os.path.join(SAMPLES, 'phy-t2-%02d.pdf' % n)
        if not check:
            bs.write(doc, picks, sample)
        rows.append((lib_name, doc.page_count, len(picks),
                     ','.join(str(i + 1) for i in picks),
                     os.path.getsize(sample) // 1024 if os.path.exists(sample) else 0))
        doc.close()
    for r in rows:
        print('%-14s %3d صفحة · عينة %d صفحات (%s) · %d كيلو' % r)
    print('ملفات: %d' % len(rows))


if __name__ == '__main__':
    main()
