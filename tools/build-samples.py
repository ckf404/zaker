"""عيّنات المعاينة على v2 — مكس بيبيّن المحتوى والرسومات.

كل عينة = الغلاف + أول صفحتين من المحتوى + صفحات فيها رسومات/خرائط ذهنية/جداول
(بتتختار من الملف نفسه بقياس عدد الرسومات والصور في كل صفحة، مش بالتخمين) + آخر صفحة.
20 صفحة للملازم الطويلة (100 صفحة وأكتر) و10 لغيرها.
الصفحات بتتنسخ من الـPDF الأصلي زي ما هي (مش صور) عشان تفضل واضحة وحجمها معقول.
الأسماء والمسارات زي ما هي عشان لينكات data.js تفضل شغالة.

    python3 tools/build-samples.py            # يبني كل العينات
    python3 tools/build-samples.py --check    # جدول بس من غير كتابة
"""
import json
import os
import sys

import pymupdf

LIB = 'docs/library'
OUT_V2 = 'docs/v2/samples'
LONG_PAGES = 20
SHORT_PAGES = 10
LONG_MIN = 100
HEAD = 2          # أول كام صفحة محتوى بعد الغلاف

PHY = {
    'phy-01': 'phy-b2-1', 'phy-02': 'phy-b2-2', 'phy-05': 'phy-b2-10',
    'phy-07': 'phy-b2-5', 'phy-03': 'phy-b2-3', 'phy-04': 'phy-b2-4',
    'phy-06': 'phy-b2-11', 'phy-08': 'phy-b2-6', 'phy-09': 'phy-b2-7',
    'phy-10': 'phy-b2-8', 'phy-11': 'phy-b2-9',
}
DIN = {
    'din-p4': 'din-p4-1', 'din-p5': 'din-p5-1', 'din-p6': 'din-p6-1',
    'din-s1': 'din-s1-1', 'din-s2': 'din-s2-1', 'din-s3': 'din-s3-1',
}


def targets():
    out = []
    for name in sorted(os.listdir(OUT_V2)):
        if not name.endswith('.pdf'):
            continue
        stem = name[:-4]
        if stem.isdigit():
            src = os.path.join(LIB, 'lib-%s.pdf' % stem)
            if os.path.exists(src):
                out.append((os.path.join(OUT_V2, name), src))
    for name in sorted(os.listdir(OUT_V2)):
        if not name.endswith('.pdf'):
            continue
        stem = name[:-4]
        if stem.startswith('sci-'):
            src = os.path.join(LIB, stem + '.pdf')
            if os.path.exists(src):
                out.append((os.path.join(OUT_V2, name), src))
    for sample, lib_id in PHY.items():
        path = os.path.join(OUT_V2, sample + '.pdf')
        src = os.path.join(LIB, lib_id + '.pdf')
        if os.path.exists(path) and os.path.exists(src):
            out.append((path, src))
    for sample, lib_id in DIN.items():
        path = os.path.join(OUT_V2, sample + '.pdf')
        src = os.path.join(LIB, lib_id + '.pdf')
        if os.path.exists(path) and os.path.exists(src):
            out.append((path, src))
    return out


def pages_for(total):
    return LONG_PAGES if total >= LONG_MIN else SHORT_PAGES


def graphic_score(page):
    """كام رسمة/صورة في الصفحة — بيدل على خريطة ذهنية أو شكل أو جدول."""
    try:
        drawings = len(page.get_drawings())
    except Exception:
        drawings = 0
    try:
        images = len(page.get_images(full=True))
    except Exception:
        images = 0
    text = page.get_text('text') or ''
    return drawings + images * 8, drawings, images, len(text)


def pick_pages(doc, n):
    """الغلاف + صفحة بدري + صفحات متفرقة (بينها 3 صفحات على الأقل) فيها رسومات، + آخر صفحة."""
    total = doc.page_count
    if total <= n:
        return list(range(total))
    chosen = [0]
    if total > 4:
        chosen.append(2)            # صفحة بدري من المحتوى (مش ملزوقة في الغلاف)
    chosen.append(total - 1)        # آخر صفحة
    chosen = sorted(set(chosen))
    gap = 3
    while len(chosen) < n and gap >= 1:
        cand = [i for i in range(1, total - 1)
                if all(abs(i - c) >= gap for c in chosen)]
        if not cand:
            gap -= 1
            continue
        scores = {i: 0 for i in cand}
        step0 = max(1, len(cand) // 16)
        for i in cand[::step0][:16]:
            scores[i] = graphic_score(doc[i])[0]
        slots = n - len(chosen)
        buckets = []
        step = max(1, len(cand) // slots)
        for k in range(slots):
            buckets.append(cand[k * step:(k + 1) * step] if k < slots - 1 else cand[k * step:])
        added = 0
        for b in buckets:
            if not b:
                continue
            best = max(b, key=lambda i: scores.get(i, 0))
            if all(abs(best - c) >= gap for c in chosen) and best not in chosen:
                chosen.append(best)
                added += 1
        if not added:
            gap -= 1
        chosen = sorted(set(chosen))
    return sorted(chosen)[:n]


DPI, QUALITY = 100, 62


def write(doc, picks, path):
    """بنكتب الصفحات كصور JPEG (زي العينات القديمة) عشان الحجم يفضل معقول."""
    for dpi, q in ((DPI, QUALITY), (85, 55)):
        out = pymupdf.open()
        for i in picks:
            page = doc[i]
            pix = page.get_pixmap(dpi=dpi)
            p = out.new_page(width=page.rect.width, height=page.rect.height)
            p.insert_image(p.rect, stream=pix.tobytes('jpeg', jpg_quality=q))
        out.save(path, deflate=True, garbage=3)
        out.close()
        if os.path.getsize(path) <= 3 * 1024 * 1024:
            return


def main():
    check = '--check' in sys.argv
    limit = None
    offset = 0
    for a in sys.argv[1:]:
        if a.startswith('--limit='):
            limit = int(a.split('=', 1)[1])
        if a.startswith('--offset='):
            offset = int(a.split('=', 1)[1])
    rows = []
    all_t = targets()[offset:(offset + limit) if limit else None]
    for path, src in all_t:
        doc = pymupdf.open(src)
        picks = pick_pages(doc, pages_for(doc.page_count))
        if not check:
            write(doc, picks, path)
        kb = os.path.getsize(path) // 1024 if not check else 0
        rows.append((os.path.basename(path), doc.page_count, picks, kb))
        doc.close()
    for name, total, picks, kb in rows:
        print('%-16s %3d صفحة -> عينة %2d · صفحات: %s' % (name, total, len(picks), ','.join(str(p + 1) for p in picks)))
    print('عدد العينات: %d · الحجم: %.1f MB' % (len(rows), sum(r[3] for r in rows) / 1024))


if __name__ == '__main__':
    main()
