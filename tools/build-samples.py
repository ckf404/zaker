"""عيّنات المعاينة على v2 — مكس بيبيّن المحتوى والرسومات.

كل عينة = الغلاف + أول صفحتين من المحتوى + صفحات فيها رسومات/خرائط ذهنية/جداول
(بتتختار من الملف نفسه بقياس عدد الرسومات والصور في كل صفحة، مش بالتخمين) + آخر صفحة.
20 صفحة للملازم الطويلة (100 صفحة وأكتر) و10 لغيرها.
الصفحات بتتنسخ من الـPDF الأصلي زي ما هي (مش صور) عشان تفضل واضحة وحجمها معقول.
الأسماء والمسارات زي ما هي عشان لينكات data.js تفضل شغالة.

    python3 tools/build-samples.py            # يبني كل العينات
    python3 tools/build-samples.py --check    # جدول بس من غير كتابة
"""
import io
import math
import os
import sys

import pymupdf
from PIL import Image, ImageDraw, ImageFont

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
        if os.path.exists(src):          # الملف بيتولد في v2/samples لو مش موجود
            out.append((path, src))
    return out


def pages_for(total):
    """الملف الصغير عينته تفضل صغيرة: ربع صفحاته (بحد أدنى 3)، وبحد أقصى 10 أو 20 للطويل."""
    cap = LONG_PAGES if total >= LONG_MIN else SHORT_PAGES
    return min(cap, max(3, math.ceil(total * 0.25)))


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
STAMP = 'عينة مجانية'
BRAND = (15, 61, 62)
FONT_CANDIDATES = [
    '/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf',
    '/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
]


def font(size):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def stamped(pix, quality):
    """شريط «عينة مجانية» تحت + علامة مائلة خفيفة في نص الصفحة."""
    img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    d = ImageDraw.Draw(img, 'RGBA')
    w, h = img.size

    band = max(22, int(h * 0.034))
    d.rectangle([0, h - band, w, h], fill=BRAND + (255,))
    f1 = font(max(11, int(band * 0.55)))
    l, t, r, b = d.textbbox((0, 0), STAMP, font=f1)
    d.text(((w - (r - l)) / 2 - l, h - band + (band - (b - t)) / 2 - t), STAMP, font=f1,
           fill=(255, 255, 255, 255))

    f2 = font(max(20, int(w * 0.11)))
    tw2 = d.textlength(STAMP, font=f2)
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.text(((w - tw2) / 2, h / 2), STAMP, font=f2, fill=BRAND + (46,))
    layer = layer.rotate(28, resample=Image.BICUBIC, expand=False)
    img = Image.alpha_composite(img.convert('RGBA'), layer).convert('RGB')

    buf = io.BytesIO()
    img.save(buf, 'JPEG', quality=quality, optimize=True)
    return buf.getvalue()


def write(doc, picks, path):
    """الصفحات كصور JPEG وعليها ختم «عينة مجانية» — حجم معقول وجودة واضحة."""
    for dpi, q in ((DPI, QUALITY), (85, 55)):
        out = pymupdf.open()
        for i in picks:
            page = doc[i]
            pix = page.get_pixmap(dpi=dpi)
            p = out.new_page(width=page.rect.width, height=page.rect.height)
            p.insert_image(p.rect, stream=stamped(pix, q))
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
    only = None
    for a in sys.argv[1:]:
        if a.startswith('--only='):
            only = a.split('=', 1)[1]
    rows = []
    all_t = [t for t in targets() if (only is None or only in os.path.basename(t[0]))]
    all_t = all_t[offset:(offset + limit) if limit else None]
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


def bump_version():
    """بعد توليد العينات بنعيد بناء data.js عشان النسخة تتغير لوحدها وتلينكات العينات تتجدد."""
    import subprocess
    here = os.path.dirname(os.path.abspath(__file__))
    script = os.path.join(here, 'build-v2-data.py')
    if os.path.exists(script):
        subprocess.run([sys.executable, script], check=False)


if __name__ == '__main__':
    main()
    if '--check' not in sys.argv:
        bump_version()
