#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ذاكر — محرك تصدير الملازم.

بياخد بيانات المدرس (اسم / رقم / علامة مائية) ويستبدلها في قوالب HTML،
بيطبع كل قالب PDF بـ Chrome، وبعدين بيجمعهم في ملف PDF واحد بالترتيب.

أمثلة:
  python3 build.py --teacher "أ/ محمد عبد الرحمن" --phone "01012345678" \
      --pages page_summary.html page_test.html page_key.html --out out/booklet.pdf

  python3 build.py --teachers-json teachers.json      # تصدير بالجملة
"""
import argparse
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

CHROME_CANDIDATES = [
    "google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]


def find_chrome(explicit=None):
    if explicit:
        return explicit
    for c in CHROME_CANDIDATES:
        found = shutil.which(c)
        if found:
            return found
        if pathlib.Path(c).exists():
            return c
    sys.exit("مش لاقي Chrome/Chromium. حدّد المسار بـ --chrome \"/path/to/chrome\"")


def render(chrome, html_path, out_pdf):
    subprocess.run(
        [chrome, "--headless=new", "--no-sandbox", "--disable-gpu",
         "--no-pdf-header-footer", "--print-to-pdf=" + str(out_pdf),
         pathlib.Path(html_path).as_uri()],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def merge(pdfs, out):
    if shutil.which("pdfunite"):
        subprocess.run(["pdfunite"] + [str(p) for p in pdfs] + [str(out)], check=True)
        return
    try:
        from pypdf import PdfWriter
    except ImportError:
        sys.exit("محتاج pdfunite (poppler-utils) أو pypdf:  pip install pypdf")
    w = PdfWriter()
    for p in pdfs:
        w.append(str(p))
    w.write(str(out))


def build(args, teacher, phone, watermark, out):
    tpl = pathlib.Path(args.tpl).resolve()
    out = pathlib.Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = pathlib.Path(tempfile.mkdtemp(prefix="zaker-"))
    try:
        work = tmp / "work"
        # ننسخ مجلد القوالب كامل (فيه fonts/) عشان المسارات النسبية تشتغل
        shutil.copytree(tpl, work)
        pdfs = []
        for i, page in enumerate(args.pages, 1):
            src = work / page
            if not src.exists():
                sys.exit("القالب مش موجود: %s" % src)
            html = src.read_text(encoding="utf-8")
            html = (html.replace("{{TEACHER}}", teacher)
                        .replace("{{PHONE}}", phone)
                        .replace("{{WATERMARK}}", watermark))
            out_html = work / ("__build_%03d.html" % i)
            out_html.write_text(html, encoding="utf-8")
            pdf = tmp / ("p%03d.pdf" % i)
            render(args.chrome_path, out_html, pdf)
            pdfs.append(pdf)
        merge(pdfs, out)
        print("OK  %s  (%d pages)" % (out, len(pdfs)))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser(description="ذاكر — تصدير ملزمة PDF من قوالب HTML")
    ap.add_argument("--teacher", help="اسم المدرس زي ما هيظهر في الفوتر")
    ap.add_argument("--phone", help="رقم الموبايل / واتساب")
    ap.add_argument("--watermark", default="ذاكر", help="العلامة المائية (افتراضي: ذاكر)")
    ap.add_argument("--pages", nargs="+", help="ملفات القوالب بالترتيب")
    ap.add_argument("--out", help="مسار PDF الناتج")
    ap.add_argument("--teachers-json", help="ملف JSON بقائمة مدرسين للتصدير بالجملة")
    ap.add_argument("--tpl", default=str(pathlib.Path(__file__).resolve().parent / "tpl"),
                    help="مجلد القوالب (افتراضي: ./tpl)")
    ap.add_argument("--chrome", dest="chrome_path", help="مسار Chrome لو مش في PATH")
    a = ap.parse_args()
    a.chrome_path = find_chrome(a.chrome_path)

    if a.teachers_json:
        jobs = json.loads(pathlib.Path(a.teachers_json).read_text(encoding="utf-8"))
        for j in jobs:
            out = j.get("out") or ("out/%s.pdf" % j["teacher"].replace(" ", "-"))
            build(a, j["teacher"], j["phone"], j.get("watermark", a.watermark), out)
        return

    missing = [k for k in ("teacher", "phone", "pages", "out") if not getattr(a, k)]
    if missing:
        ap.error("ناقص: " + ", ".join("--" + m for m in missing) + "  (أو استخدم --teachers-json)")
    build(a, a.teacher, a.phone, a.watermark, a.out)


if __name__ == "__main__":
    main()
