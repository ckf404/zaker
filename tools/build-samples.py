"""عيّنات المعاينة: ٣ صفحات محتوى من ملفات المكتبة الحقيقية (بدون الغلاف)"""
import json, os, pymupdf

SRC = 'docs/library/index.json'
OUT = 'docs/v2/samples'
PAGES = 3
DPI = 85
Q = 66

def main():
    lib = json.load(open(SRC, encoding='utf-8'))['booklets']
    total = 0
    for b in lib:
        if b['subject'] not in ('اللغة العربية', 'علوم'):
            continue
        src = pymupdf.open('docs/library/' + os.path.basename(b['file']))
        out = pymupdf.open()
        n = src.page_count
        for i in range(1, min(1 + PAGES, n)):
            pix = src[i].get_pixmap(dpi=DPI)
            page = out.new_page(width=src[i].rect.width, height=src[i].rect.height)
            page.insert_image(page.rect, stream=pix.tobytes('jpeg', jpg_quality=Q))
        path = os.path.join(OUT, b['id'] + '.pdf')
        out.save(path, deflate=True, garbage=3)
        kb = os.path.getsize(path) // 1024
        total += kb
        print(b['id'], b['subject'], kb, 'KB')
    print('total', total // 1024, 'MB')

main()
