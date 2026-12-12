#!/usr/bin/env python3
"""يبني docs/v2/data.js — بيانات موقع ذاكر الجديد.

المصادر:
  - docs/library/index.json  (عربي / علوم / دين) — بيتولّد من ملفات المكتبة
  - عينات الفيزياء في Drive (أجزاء ①–⑪) — الصفحات والأسعار مكتوبة هنا تحت

شغّله من جذر الريبو:  python3 tools/build-v2-data.py
"""
import json
import os

# نسخة الموقع: بتتغير لوحدها مع كل rebuild عشان المتصفح ما يفضلش على نسخة قديمة
import time as _time

BUILD_V = _time.strftime('%Y%m%d%H%M%S', _time.gmtime())


def with_v(path):
    if not path:
        return path
    sep = '&' if '?' in path else '?'
    return path + sep + 'v=' + BUILD_V


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "docs/library/index.json")
OUT = os.path.join(ROOT, "docs/v2/data.js")

WHATSAPP = "201063711693"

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
                ("rev", "مراجعة واختبارات"),
                ("pkg", "الباكدجات")]},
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
    "p4": "samples/din-p4.pdf",
    "p5": "samples/din-p5.pdf",
    "p6": "samples/din-p6.pdf",
    "s1": "samples/din-s1.pdf",
    "s2": "samples/din-s2.pdf",
    "s3": "samples/din-s3.pdf",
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


# تفاصيل الكارت: من فهرس الملفات الحقيقية نفسها (اتقرت صفحة الفهرس/الغلاف في كل سلسلة)
DETAILS = {
    ("ar", 1): {
        "inc": ["ملخص كل درس في صفحة واحدة", "خرائط ذهنية وملخصات بصرية",
                "قواعد النحو والإملاء والخط", "نصوص القراءة والاستماع بأفكارها",
                "قوالب التعبير الكتابي ونماذجه", "مراجعة «ليلة الامتحان» + مواصفة ورقة الامتحان"],
        "org": "المنهج مقسّم وحدات بالترتيب، وكل وحدة فيها نصوص قراءة واستماع ونحو وإملاء وخط وتعبير، وآخرها تقييم الوحدة. وفي آخر الملزمة مراجعة ليلة الامتحان."},
    ("ar", 2): {
        "inc": ["تمارين على كل درس", "تدريبات النحو والإملاء والخط",
                "أسئلة على نصوص القراءة والاستماع", "تدريبات التعبير الكتابي", "وبالإجابات"],
        "org": "التمارين مرتبة على دروس المنهج بالترتيب، درس ورا درس."},
    ("ar", 3): {
        "inc": ["٣٠ اختبارًا شاملًا على المنهج", "بمواصفات ورقة الوزارة (٦٠ درجة)", "مع الإجابات"],
        "org": "اختبار كامل ورا اختبار، وكل اختبار بدرجته ومواصفاته زي ورقة الوزارة."},
    ("sci", 1): {
        "inc": ["ملخص كل فصل", "خريطة ذهنية لكل فصل", "تعريفات ومصطلحات", "دليل استخدام الملزمة"],
        "org": "الفصول بالترتيب، وكل فصل: خريطة ذهنية، ثم تعريفات، ثم ملخص."},
    ("sci", 2): {
        "inc": ["اختبارات شاملة على المنهج", "بمواصفات الوزارة: درجة وزمن وعدد أسئلة",
                "أنواع أسئلة متنوعة: اختيار من متعدد، صح/خطأ، علل، مقالي"],
        "org": "اختبار كامل ورا اختبار، وكل اختبار أربع أنواع أسئلة بدرجاتها."},
    ("sci", 3): {
        "inc": ["نموذج إجابة لكل اختبار", "الإجابة الصح لكل سؤال", "مرجع الإجابة في كتاب الطالب"],
        "org": "نماذج الإجابة مرتبة بنفس ترتيب الاختبارات."},
    ("din", 1): {
        "inc": ["كل دروس المنهج بالترتيب", "تعريفات ومصطلحات كل درس",
                "نتائج وعلاقات وأسباب", "أسئلة وأجوبة على كل درس"],
        "org": "المنهج مقسّم وحدات، وكل وحدة فيها دروسها، وكل درس فيه تعريفات ثم نتائج وعلاقات ثم مصطلحات."},
    ("din", 2): {
        "inc": ["إجابات كل أسئلة الملزمة", "تعليل الإجابات وشرحها", "مرجع كل إجابة في كتاب الطالب"],
        "org": "الإجابات مرتبة على دروس الملزمة بالترتيب."},
}

PHY_DETAILS = {
    "phy-01": (["شرح الـ12 درسًا بالترتيب", "أمثلة محلولة جوه الشرح", "ملخص قوانين كل درس"], "دروس الميكانيكا درس ورا درس."),
    "phy-02": (["أسئلة على كل درس من الـ12", "من 18 لـ19 سؤال لكل درس", "مع الإجابات"], "مرتبة على دروس الميكانيكا بالترتيب."),
    "phy-05": (["كويز قصير على كل درس", "240 سؤالًا في المجموع", "مع الإجابات"], "كويز لكل درس من دروس الميكانيكا الـ12."),
    "phy-07": (["68 قانون الميكانيكا", "شرط كل قانون مكتوب معاه", "بطاقات مراجعة سريعة"], "قانون ورا قانون في بطاقات."),
    "phy-03": (["شرح دروس الموجات الـ11 بالترتيب", "أمثلة محلولة جوه الشرح", "ملخص قوانين كل درس"], "دروس الموجات درس ورا درس."),
    "phy-04": (["أسئلة على دروس الموجات الـ11", "مرتبة على الدروس", "مع الإجابات"], "مرتبة على دروس الموجات بالترتيب."),
    "phy-06": (["كويز قصير على كل درس من الـ11", "مع الإجابات"], "كويز لكل درس من دروس الموجات."),
    "phy-08": (["59 قانون الموجات", "شرط كل قانون مكتوب معاه"], "قانون ورا قانون في بطاقات."),
    "phy-09": (["أداءات وتقييمات على نمط الوزارة", "على كل درس", "مع الإجابات النموذجية"], "أداء ورا أداء على دروس الفصلين."),
    "phy-10": (["8 اختبارات كاملة على الترم الأول", "60 درجة لكل اختبار وزمنه ساعتان", "مع الإجابات"], "اختبار كامل ورا اختبار."),
    "phy-11": (["خطة مراجعة 10 أيام", "23 خلاصة درس في صفحة", "خريطتان ذهنيتان", "20 مسألة محلولة", "نموذجان وزاريان"], "مراجعة مرتبة يوم بيوم."),
}

BUNDLES = [
    {"id": "bundle-terms", "s": "phy", "type": "bundle", "name": "باكدج الفصلين", "price": 500,
     "order": "الفيزياء — الصف الثاني الثانوي (بكالوريا) — باكدج الفصلين"},
    {"id": "bundle-full", "s": "phy", "type": "bundle", "name": "الباكدج الكامل", "price": 550,
     "order": "الفيزياء — الصف الثاني الثانوي (بكالوريا) — الباكدج الكامل"},
]

PART_WORDS = {1: "الجزء الأول", 2: "الجزء الثاني", 3: "الجزء الثالث"}


# ---------- أسعار العربي والعلوم (مؤكدة من فارس) ----------
AR_PKG_PRICE = {"p4": 150, "p5": 165, "p6": 190, "s1": 200, "s2": 250, "s3": 300}
AR_T3_PRICE = {"p4": 100, "p5": 100, "p6": 100, "s1": 120, "s2": 120, "s3": 150}
# شكل تاب العربي الجديد (باكدج + منتج واحد للتمارين والاختبارات) — بيتفعّل لما فارس يأكد
AR_NEW_SHAPE = True
AR_PKG_IDS = {}
# سعر «تمارين على المقرر + ٣٠ اختبار» كمنتج واحد — مستني رقم فارس
AR_PAIR_PRICE = {"p4": 100, "p5": 100, "p6": 100, "s1": 120, "s2": 120, "s3": 150}
AR_P1_PRICE = {}
AR_P2_PRICE = {}
AR_PART_PRICE = {}
for _g, _v in AR_P1_PRICE.items():
    AR_PART_PRICE[(_g, 1)] = _v
for _g, _v in AR_P2_PRICE.items():
    AR_PART_PRICE[(_g, 2)] = _v
for _g, _v in AR_T3_PRICE.items():
    AR_PART_PRICE[(_g, 3)] = _v
SCI_PRICE = {"p4": (100, 140, 200), "p5": (100, 140, 200), "p6": (100, 140, 200),
             "s1": (120, 170, 250), "s2": (150, 210, 300), "s3": (150, 210, 300)}

# سطر «نظام الإجابات» في قسم «الملزمة بتشمل»
ANS_LINE = {
    "ar": "الإجابات في آخر الملزمة، مرتبة بنفس ترتيب الأسئلة، وكل سؤال له إجابة.",
    "sci": "الإجابات في آخر الملزمة مع توزيع الدرجات، وكل سؤال له إجابة.",
    "din": "إجابات كل الأسئلة في آخر الملزمة، مرتبة بنفس ترتيب الدروس.",
    "phy": "إجابات الأسئلة في آخر الملزمة.",
}
PHY_HAS_ANS = ("bank", "quiz", "assess", "tests", "review")


def _packed(parts, pid, kind, badge, desc, price, order, sample_from, org):
    base = sample_from or parts[0]
    inc = ["%s: %s (%d صفحة)" % (PART_WORDS.get(p["part"], p["part"]), p["kind"], p["pages"]) for p in parts]
    inc.append(ANS_LINE[base["s"]])
    return {
        "id": pid, "s": base["s"], "g": base["g"], "grp": base["grp"],
        "part": parts[0]["part"], "badge": badge, "kind": kind, "type": "bundle",
        "desc": desc, "pages": sum(p["pages"] for p in parts), "note": "",
        "price": price, "sample": base["sample"],
        "details": {"inc": inc, "org": org},
        "cover": base["cover"], "title": base["title"], "order": order,
    }


def restructure(items):
    out = []
    by = {}
    for it in items:
        if it["s"] in ("ar", "sci", "din"):
            by.setdefault((it["s"], it["g"]), {})[it["part"]] = it
    order_keys = []
    for it in items:
        k = (it["s"], it["g"])
        if k in by and k not in order_keys:
            order_keys.append(k)

    for key in order_keys:
        s, g = key
        parts = by[key]
        p1, p2, p3 = parts.get(1), parts.get(2), parts.get(3)
        gname = GRADES[g][0]
        if s == "din":
            # كارت واحد: «الملزمة الكاملة + ملف الإجابة»
            one = dict(p1)
            one["kind"] = "الملزمة الكاملة + ملف الإجابة"
            one["pages"] = p1["pages"] + (p2["pages"] if p2 else 0)
            one["price"] = PRICES.get(("din", g))
            inc = list(p1["details"]["inc"])
            if p2:
                inc.append("ملف إجابة كل الأسئلة معاه (ملف منفصل)")
            inc.append(ANS_LINE["din"])
            one["details"] = {"inc": inc, "org": p1["details"]["org"]}
            one["order"] = "التربية الدينية — %s — الملزمة الكاملة + ملف الإجابة" % gname
            out.append(one)
        elif s == "ar" and AR_NEW_SHAPE:
            # كارت ١: «الملخصات والخرائط» وعليه لافتة «الباكدج الكامل» وبسعر الباكدج
            pkg = dict(p1)
            pkg["tag"] = "الباكدج الكامل"
            pkg["type"] = "bundle"
            pkg["price"] = AR_PKG_PRICE[g]
            pkg["details"] = {"inc": list(p1["details"]["inc"]) + [ANS_LINE["ar"]],
                              "org": p1["details"]["org"]}
            pkg["order"] = "اللغة العربية — %s — الملخصات والخرائط (الباكدج الكامل)" % gname
            pkg["contains"] = ["ar-pair-" + g]
            AR_PKG_IDS[g] = pkg["id"]
            out.append(pkg)
            # كارت ٢: «تمارين على المقرر» + «٣٠ اختبار» كمنتج واحد
            pair = _packed([p2, p3], "ar-pair-" + g, "تمارين على المقرر + ٣٠ اختبار شامل + الإجابة", "ملزمة",
                          "تمارين على كل درس بنمط امتحان الوزارة، ومعاها ٣٠ اختبارًا شاملًا على المنهج، والإجابات في آخر الملزمة.",
                          AR_PAIR_PRICE.get(g), "اللغة العربية — %s — تمارين على المقرر + ٣٠ اختبار شامل + الإجابة" % gname,
                          p2, "التمارين مرتبة على دروس المنهج درس ورا درس، وبعدها ٣٠ اختبارًا كاملًا بدرجاته.")
            if pair["price"] is None:
                pair["priceSoon"] = True
            out.append(pair)
        elif s == "ar":
            for part in (1, 2, 3):
                it = dict(parts[part])
                pr = AR_PART_PRICE.get((g, part))
                it["price"] = pr
                if pr is None:
                    it["priceSoon"] = True
                if part == 3:
                    it["details"] = {"inc": list(it["details"]["inc"]) + [ANS_LINE["ar"]],
                                     "org": it["details"]["org"]}
                out.append(it)
        else:
            summ = dict(p1)
            summ["price"] = SCI_PRICE[g][0]
            out.append(summ)
            tests = _packed([p2, p3], "sci-%s-t" % g, "الاختبارات الشاملة + نماذج الإجابة", "اختبارات",
                            "الاختبارات الشاملة على المنهج كله، ومعاها نماذج الإجابة بتوزيع الدرجات.",
                            SCI_PRICE[g][1], "العلوم — %s — الاختبارات الشاملة + نماذج الإجابة" % gname, p2,
                            "الاختبارات الأول، وبعدها نماذج الإجابة مرتبة بنفس ترتيب الاختبارات.")
            out.append(tests)

    for it in items:
        if it["s"] in ("ar", "sci", "din"):
            continue
        det = it.get("details") or {}
        if it["s"] == "phy" and it.get("type") not in PHY_HAS_ANS:
            out.append(it)
            continue
        inc = list(det.get("inc") or [])
        if inc and ANS_LINE[it["s"]] not in inc:
            inc.append(ANS_LINE[it["s"]])
        it["details"] = {"inc": inc, "org": det.get("org", "")}
        out.append(it)
    return out


# ---------- العروض والخصومات (معتمدة من فارس) ----------
O1 = {"p4": 315, "p5": 330, "p6": 350, "s1": 405, "s2": 495, "s3": 540}
O2 = {"p4": 385, "p5": 400, "p6": 420, "s1": 480, "s2": 570, "s3": 610}
O3_AR, O3_SCI, O4 = 1050, 1220, 2250
OFFER_GRADES = ["p4", "p5", "p6", "s1", "s2", "s3"]


def build_offers():
    """عروض السلة بس (مش على الكروت)."""
    out = []
    O1 = {"p4": 315, "p5": 330, "p6": 350, "s1": 405, "s2": 495, "s3": 540}
    O2 = {"p4": 385, "p5": 400, "p6": 420, "s1": 480, "s2": 570, "s3": 610}
    for g in OFFER_GRADES:
        sh = GRADES[g][1]
        sci = ["sci-%s-1" % g, "sci-%s-t" % g]
        out.append({"id": "o1-" + g, "s": "ar", "label": "عرض عربي + علوم — " + sh,
                    "ids": [AR_PKG_IDS[g]] + sci, "price": O1[g]})
        out.append({"id": "o2-" + g, "s": "ar", "label": "عرض عربي + علوم + دين — " + sh,
                    "ids": [AR_PKG_IDS[g]] + sci + ["din-%s-1" % g], "price": O2[g]})
    out.append({"id": "o3-ar", "s": "ar", "label": "العربي كله (٦ صفوف)",
                "ids": [AR_PKG_IDS[g] for g in OFFER_GRADES], "price": 1050})
    sci_all = []
    for g in OFFER_GRADES:
        sci_all += ["sci-%s-1" % g, "sci-%s-t" % g]
    out.append({"id": "o3-sci", "s": "sci", "label": "العلوم كله (٦ صفوف)",
                "ids": sci_all, "price": 1220})
    out.append({"id": "o4-all", "s": "ar", "label": "كل حاجة مع بعض",
                "ids": [AR_PKG_IDS[g] for g in OFFER_GRADES] + sci_all, "price": 2250})
    return out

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
            "sample": with_v(("samples/%s.pdf" % b["id"]) if skey in ("ar", "sci")
                             else (SAMPLES.get(gkey) if skey == "din" else None)),
            "details": DETAILS.get((skey, part)),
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
            "sample": with_v(("samples/%s.pdf" % pid)) if has_sample else None,
            "details": {"inc": PHY_DETAILS.get(pid, ([], ""))[0], "org": PHY_DETAILS.get(pid, ([], ""))[1]},
            "cover": "covers/%s.webp" % pid,
            "title": "الفيزياء — " + GRADES["b2"][0],
            "order": "الفيزياء — %s — الجزء %d (%s)" % (GRADES["b2"][0], part, kind),
        })

    # باكدجات الفيزياء في آخر التاب (بعد ما الأجزاء اتضافت) — الأسعار المعتمدة: باكدج الفصلين 500، الباكدج الكامل 550
    PHY_BUNDLES = [
        ("phy-pkg-terms", "باكدج الفصلين", 500,
         ["phy-01", "phy-02", "phy-05", "phy-07", "phy-03", "phy-04", "phy-06", "phy-08"],
         "الميكانيكا والموجات مع بعض بسعر واحد."),
        ("phy-pkg-full", "الباكدج الكامل", 550,
         ["phy-01", "phy-02", "phy-05", "phy-07", "phy-03", "phy-04", "phy-06", "phy-08",
          "phy-09", "phy-10", "phy-11"],
         "كل أجزاء الترم — الميكانيكا والموجات والمراجعة والاختبارات."),
    ]
    by_id = {it["id"]: it for it in items}
    for bid, bname, bprice, parts_ids, bdesc in PHY_BUNDLES:
        base = by_id[parts_ids[0]]
        inc = ["%s (%d صفحة)" % (by_id[x]["kind"], by_id[x]["pages"]) for x in parts_ids]
        items.append({
            "id": bid, "s": "phy", "g": "b2", "grp": "pkg", "part": 0,
            "badge": "باكدج", "kind": bname, "type": "bundle", "desc": bdesc,
            "pages": sum(by_id[x]["pages"] for x in parts_ids), "note": "",
            "price": bprice, "sample": base["sample"],
            "details": {"inc": inc, "org": "الأجزاء اللي جوه الباكدج بترتيبها."},
            "cover": base["cover"], "title": base["title"],
            "order": "الفيزياء — %s — %s" % (GRADES["b2"][0], bname),
            "contains": list(parts_ids),
        })

    items = restructure(items)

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
        "bundles": [],
        "offers": build_offers(),
    }
    js = "window.ZAKER = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(OUT, "w", encoding="utf-8").write(js)
    # ملف النسخة: الصفحة بتقراه بـno-store وبتجيب كل الملفات بنسخة جديدة
    import os as _os
    _vpath = _os.path.join(_os.path.dirname(OUT), "version.json")
    with open(_vpath, "w", encoding="utf-8") as _f:
        json.dump({"v": BUILD_V, "built": _time.strftime("%Y-%m-%d %H:%M:%S", _time.gmtime()) + " UTC"}, _f)
    print("version", BUILD_V)
    print("wrote %s (%d booklets, %d bundles, %.1f KB)" % (OUT, len(items), len(BUNDLES), len(js.encode()) / 1024))


if __name__ == "__main__":
    main()
