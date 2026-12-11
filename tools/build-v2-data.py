#!/usr/bin/env python3
"""يبني docs/v2/data.js — بيانات موقع ذاكر الجديد.

المصادر:
  - docs/library/index.json  (عربي / علوم / دين) — بيتولّد من ملفات المكتبة
  - عينات الفيزياء في Drive (أجزاء ①–⑪) — الصفحات والأسعار مكتوبة هنا تحت

شغّله من جذر الريبو:  python3 tools/build-v2-data.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "docs/library/index.json")
OUT = os.path.join(ROOT, "docs/v2/data.js")

WHATSAPP = "201061742814"

GRADES = {
    "p4": ("الصف الرابع الابتدائي", "رابعة ابتدائي"),
    "p5": ("الصف الخامس الابتدائي", "خامسة ابتدائي"),
    "p6": ("الصف السادس الابتدائي", "سادسة ابتدائي"),
    "s1": ("الصف الأول الإعدادي", "أولى إعدادي"),
    "s2": ("الصف الثاني الإعدادي", "ثانية إعدادي"),
    "s3": ("الصف الثالث الإعدادي", "ثالثة إعدادي"),
    "b2": ("الصف الثاني الثانوي (بكالوريا)", "تانية بكالوريا"),
}

SUBJECTS = [
    {"key": "ar", "name": "اللغة العربية", "short": "عربي",
     "grades": ["p4", "p5", "p6", "s1", "s2", "s3"]},
    {"key": "sci", "name": "العلوم", "short": "علوم",
     "grades": ["p4", "p5", "p6", "s1", "s2", "s3"]},
    {"key": "din", "name": "التربية الدينية", "short": "دين",
     "grades": ["p4", "p5", "p6", "s1", "s2", "s3"]},
    {"key": "phy", "name": "الفيزياء", "short": "فيزياء",
     "grades": ["b2"],
     "groups": [("mech", "الفصل الأول — الميكانيكا"),
                ("waves", "الفصل الثاني — الموجات"),
                ("rev", "مراجعة واختبارات")]},
]

SUBJECT_BY_SRC = {
    "اللغة العربية": "ar",
    "علوم": "sci",
    "التربية الدينية الإسلامية": "din",
}

# اسم الجزء + وصف سطرين
TYPES = {
    ("ar", 1): "summary", ("ar", 2): "bank", ("ar", 3): "tests",
    ("sci", 1): "summary", ("sci", 2): "tests", ("sci", 3): "answers",
    ("din", 1): "book", ("din", 2): "answers",
}

PARTS = {
    ("ar", 1): ("الملخصات والخرائط",
                "ملخص كل درس في صفحات قليلة، وخرائط ذهنية بتربط أفكار الدرس في شكل واحد."),
    ("ar", 2): ("تمارين على المقرر",
                "تمارين على كل درس بنمط امتحان الوزارة، وإجاباتها في آخر الجزء."),
    ("ar", 3): ("٣٠ اختبارًا شاملًا",
                "٣٠ اختبار على مواصفات الوزارة بـ٦٠ درجة، مع الإجابات وتوزيع الدرجات."),
    ("sci", 1): ("ملخص المنهج والخرائط الذهنية",
                 "ملخص المنهج كله وخرائط ذهنية لكل درس، والرسومات مشروحة خطوة بخطوة."),
    ("sci", 2): ("الاختبارات الشاملة",
                 "اختبارات شاملة على المنهج كله بمواصفات الوزارة، أسئلة متنوعة على كل درس."),
    ("sci", 3): ("نماذج الإجابة",
                 "إجابة كل اختبار بتوزيع الدرجات، عشان تصحح لنفسك وتعرف غلطك فين."),
    ("din", 1): ("الملزمة الكاملة",
                 "شرح وملخص لكل درس، وأسئلة على كل درس، في ملزمة واحدة مرتبة."),
    ("din", 2): ("ملف الإجابات",
                 "إجابات كل أسئلة الملزمة، مرتبة بنفس ترتيب الدروس."),
}

# الأسعار المؤكدة بس (الباقي None = «اسأل عن السعر»)
PRICES = {
    ("din", "p4"): 90, ("din", "p5"): 90, ("din", "p6"): 90,
    ("din", "s1"): 100, ("din", "s2"): 100, ("din", "s3"): 100,
}

# العينات الموجودة على الموقع (دين: عينة واحدة لكل صف)
SAMPLES = {
    "p4": "../samples/din-p4.pdf",
    "p5": "../samples/din-p5.pdf",
    "p6": "../samples/din-p6.pdf",
    "s1": "../samples/din-s1.pdf",
    "s2": "../samples/din-s2.pdf",
    "s3": "../samples/din-s3.pdf",
}

# فيزياء تانية بكالوريا — 11 جزء + باكدجين.
# الصفحات من فوتر كل عينة في Drive («النسخة الكاملة N صفحة»).
# العينات: docs/v2/samples/phys-NN.pdf — الجزءان 4 و6 مستبعدين لأن العينة فيها
# «اسم البيدج» ورقم 01000000000 كبيانات مؤقتة.
# مصدر الأغلفة وعدد الصفحات = ملفات المكتبة الحقيقية docs/library/phy-b2-*.pdf
# phy-01=phy-b2-1  phy-02=phy-b2-2  phy-03=phy-b2-3  phy-04=phy-b2-4  phy-07=phy-b2-5
# phy-08=phy-b2-6  phy-09=phy-b2-7  phy-10=phy-b2-8  phy-11=phy-b2-9
# phy-05 و phy-06 (الكويزات) مفيش ليهم ملفات في المكتبة — الغلاف والصفحات من عينة الـDrive
PHYS = [
    ("phy-01", 1, "mech", "شرح الميكانيكا", 26, 150, "12 درسًا", True,
     "شرح الفصل الأول (الميكانيكا) بالترتيب درس ورا درس، من متجهات السرعة لحد كمية التحرك."),
    ("phy-02", 2, "mech", "بنك أسئلة الميكانيكا", 14, 150, "12 درسًا", True,
     "أسئلة على كل درس من دروس الميكانيكا الـ12، من 18 لـ19 سؤال لكل درس."),
    ("phy-05", 3, "mech", "كويزات الميكانيكا", 37, 75, "240 سؤالًا", True,
     "كويز قصير على كل درس: 12 درس، و240 سؤال في المجموع."),
    ("phy-07", 4, "mech", "ملخص قوانين الميكانيكا", 3, 50, "68 قانونًا", True,
     "68 قانون الميكانيكا في بطاقات، وكل قانون مكتوب معاه شرطه."),
    ("phy-03", 5, "waves", "شرح الموجات", 24, 150, "11 درسًا", True,
     "شرح الفصل الثاني (الحركة الاهتزازية والموجات) درس ورا درس، من البندول لحد تداخل الصوت."),
    ("phy-04", 6, "waves", "بنك أسئلة الموجات", 13, 150, "11 درسًا", True,
     "أسئلة على دروس الموجات الـ11، مرتبة على الدروس."),
    ("phy-06", 7, "waves", "كويزات الموجات", 35, 75, "11 درسًا", True,
     "كويز قصير على كل درس من دروس الموجات الـ11."),
    ("phy-08", 8, "waves", "ملخص قوانين الموجات", 3, 50, "59 قانونًا", True,
     "59 قانون الموجات في بطاقات، وكل قانون معاه شرطه."),
    ("phy-09", 9, "rev", "التقييمات والأداءات الوزارية", 130, 150, "بالإجابات", True,
     "أداءات وتقييمات على نمط الوزارة على كل درس، مع الإجابات النموذجية."),
    ("phy-10", 10, "rev", "الاختبارات الشاملة", 44, 125, "8 اختبارات", True,
     "8 اختبارات كاملة على الترم الأول، 60 درجة لكل اختبار وزمنه ساعتان، بالإجابات."),
    ("phy-11", 11, "rev", "باكدج المراجعة النهائية", 40, 200, "23 خلاصة درس", True,
     "خطة مراجعة 10 أيام + 23 خلاصة درس في صفحة + خريطتان ذهنيتان + 20 مسألة محلولة + نموذجان وزاريان."),
]

BUNDLES = [
    {"id": "bundle-terms", "s": "phy", "type": "bundle", "name": "باكدج الفصلين", "price": 500,
     "order": "الفيزياء — الصف الثاني الثانوي (بكالوريا) — باكدج الفصلين"},
    {"id": "bundle-full", "s": "phy", "type": "bundle", "name": "الباكدج الكامل", "price": 550,
     "order": "الفيزياء — الصف الثاني الثانوي (بكالوريا) — الباكدج الكامل"},
]

PART_WORDS = {1: "الجزء الأول", 2: "الجزء الثاني", 3: "الجزء الثالث"}


SKIPPED = []


def main():
    lib = json.load(open(SRC, encoding="utf-8"))["booklets"]
    items = []

    for b in lib:
        if b["subject"] not in SUBJECT_BY_SRC:
            continue  # الفيزياء بتتبني من قايمة PHYS تحت (ملفاته phy-b2-*)
        skey = SUBJECT_BY_SRC[b["subject"]]
        gkey = b["gradeKey"]
        if gkey not in GRADES:
            SKIPPED.append(b["id"])
            continue  # صف مش موجود في الموقع (مثال: دين أولى-تالتة ابتدائي) — محتاج قرار فارس
        part = int(b["part"])
        kname, desc = PARTS[(skey, part)]
        gname = GRADES[gkey][0]
        sname = [s["name"] for s in SUBJECTS if s["key"] == skey][0]
        items.append({
            "id": b["id"],
            "s": skey,
            "g": gkey,
            "grp": gkey,
            "part": part,
            "badge": PART_WORDS.get(part, "الجزء %d" % part),
            "kind": kname,
            "type": TYPES[(skey, part)],
            "desc": desc,
            "pages": b.get("pages") or 0,
            "note": "",
            "price": PRICES.get((skey, gkey)),
            "sample": ("samples/%s.pdf" % b["id"]) if skey in ("ar", "sci")
                      else (SAMPLES.get(gkey) if skey == "din" else None),
            "cover": "covers/%s.webp" % b["id"],
            "title": "%s — %s" % (sname, gname),
            "order": "%s — %s — %s (%s)" % (sname, gname, PART_WORDS.get(part, part), kname),
        })

    PHY_TYPES = {"phy-01": "explain", "phy-02": "bank", "phy-05": "quiz", "phy-07": "laws",
                 "phy-03": "explain", "phy-04": "bank", "phy-06": "quiz", "phy-08": "laws",
                 "phy-09": "assess", "phy-10": "tests", "phy-11": "review"}
    for pid, part, sec, kind, pages, price, note, has_sample, desc in PHYS:
        items.append({
            "id": pid,
            "s": "phy",
            "g": "b2",
            "grp": sec,
            "part": part,
            "badge": "الجزء %d" % part,
            "kind": kind,
            "type": PHY_TYPES[pid],
            "desc": desc,
            "pages": pages,
            "note": note,
            "price": price,
            "sample": ("samples/%s.pdf" % pid) if has_sample else None,
            "cover": "covers/%s.webp" % pid,
            "title": "الفيزياء — " + GRADES["b2"][0],
            "order": "الفيزياء — %s — الجزء %d (%s)" % (GRADES["b2"][0], part, kind),
        })

    if SKIPPED:
        print("skipped (grade not on site):", SKIPPED)

    subjects = []
    for s in SUBJECTS:
        grades = s["grades"]
        groups = [{"key": k, "label": lab} for k, lab in s["groups"]] if "groups" in s else \
                 [{"key": g, "label": GRADES[g][0]} for g in grades]
        subjects.append({"key": s["key"], "name": s["name"], "short": s["short"],
                         "grades": grades, "groups": groups})

    data = {
        "whatsapp": WHATSAPP,
        "subjects": subjects,
        "grades": [{"key": k, "name": n, "short": sh} for k, (n, sh) in GRADES.items()],
        "booklets": items,
        "bundles": BUNDLES,
    }
    js = "window.ZAKER = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(OUT, "w", encoding="utf-8").write(js)
    print("wrote %s (%d booklets, %d bundles, %.1f KB)" % (OUT, len(items), len(BUNDLES), len(js.encode()) / 1024))


if __name__ == "__main__":
    main()
