"""Apply source-checked corrections to the Sou Matome N1 kanji index.

The glyphs below were checked in the printed lesson table, using zero-based
PDF pages. Weekly supplements follow each week's day-seven exercises and have
no printed day number. Their indexed occurrences are identified separately.
Run after order-soumatome-n1-kanji-lessons.py --write.
"""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
path = root / "src/data/soumatome-n1-kanji-index.json"
data = json.loads(path.read_text(encoding="utf-8-sig"))
entries = data["entries"]
by_char = {e["id"].removeprefix("kanji-"): e for e in entries}
# Source-checked glyph column, PDF page and 2x OCR row coordinate.
checked = {
    "響": (13, 125), "朱": (13, 245), "表": (17, 95),
    "愉": (17, 215), "酬": (19, 287), "捜": (77, 162),
    "探": (77, 202), "折": (109, 212), "技": (109, 252),
    "享": (111, 130), "宜": (111, 169), "累": (111, 290),
}
for ch, (page, row) in checked.items():
    e = by_char[ch]
    if e.get("week"):
        continue
    for key in ("examplePage", "exampleOCR", "referencePage", "referenceWeek", "referenceDay"):
        e.pop(key, None)
    e.update(week=(page - 12) // 16 + 1, day=(page - 12) % 16 // 2 + 1,
             lessonPage=page, rowY=row, assignmentBasis="lesson-column",
             verifiedHeadGlyph=True)

for e in entries:
    page = e.get("referencePage")
    if page is None or not 12 <= page <= 138:
        continue
    offset = (page - 12) % 16
    week = (page - 12) // 16 + 1
    if offset not in (12, 13, 14) or not 1 <= week <= 8:
        continue
    # Retain the index reference, but remove the arithmetic pseudo-day.
    e.pop("referenceDay", None)
    e["referenceWeek"] = week
    e["referenceSection"] = "review" if offset in (12, 13) else "weekly-supplement"
    if not e.get("week"):
        e["week"] = week
        e["assignmentBasis"] = ("review-reference" if offset in (12, 13)
                                else "weekly-supplement-reference")
        e["section"] = e["referenceSection"]
        e.pop("day", None)


# Printed page references were read from the index image. These establish
# occurrences of the indexed examples, not necessarily a target lesson.
printed_refs = {
    'kanji-王': 122,
    'kanji-匹': 18,
    'kanji-刊': 15,
    'kanji-主': 18,
    'kanji-丘': 138,
    'kanji-玄': 66,
    'kanji-左': 122,
    'kanji-氷': 109,
    'kanji-布': 62,
    'kanji-礼': 18,
    'kanji-衣': 68,
    'kanji-会': 114,
    'kanji-耳': 112,
    'kanji-旬': 63,
    'kanji-米': 32,
    'kanji-吐': 131,
    'kanji-朴': 109,
    'kanji-沖': 138,
    'kanji-我': 20,
    'kanji-肝': 15,
    'kanji-汽': 86,
    'kanji-体': 16,
    'kanji-協': 18,
    'kanji-岳': 138,
    'kanji-邸': 16,
    'kanji-枠': 21,
    'kanji-的': 98,
    'kanji-奉': 111,
    'kanji-免': 119,
    'kanji-卸': 51,
    'kanji-看': 114,
    'kanji-室': 114,
    'kanji-点': 16,
    'kanji-律': 68,
    'kanji-華': 49,
    'kanji-座': 34,
    'kanji-除': 114,
    'kanji-般': 18,
    'kanji-容': 133,
    'kanji-通': 18,
    'kanji-馬': 69,
    'kanji-病': 32,
    'kanji-浜': 64,
    'kanji-峰': 138,
    'kanji-勘': 62,
    'kanji-採': 15,
    'kanji-啓': 99,
    'kanji-現': 77,
    'kanji-祭': 103,
    'kanji-釈': 133,
    'kanji-商': 114,
    'kanji-酔': 20,
    'kanji-据': 21,
    'kanji-接': 98,
    'kanji-船': 114,
    'kanji-添': 38,
    'kanji-盗': 98,
    'kanji-動': 133,
    'kanji-軟': 114,
    'kanji-猟': 100,
    'kanji-紫': 90,
    'kanji-暑': 101,
    'kanji-晶': 76,
    'kanji-貯': 22,
    'kanji-棟': 19,
    'kanji-鈍': 32,
    'kanji-嫁': 100,
    'kanji-頑': 100,
    'kanji-傑': 100,
    'kanji-搬': 100,
    'kanji-電': 18,
    'kanji-催': 90,
    'kanji-飼': 118,
    'kanji-辞': 17,
    'kanji-節': 108,
    'kanji-腹': 131,
    'kanji-儀': 18,
    'kanji-酸': 101,
    'kanji-読': 112,
    'kanji-膜': 36,
    'kanji-綿': 66,
    'kanji-積': 19,
    'kanji-線': 22,
    'kanji-誕': 34,
    'kanji-範': 112,
    'kanji-賢': 100,
    'kanji-親': 108,
    'kanji-濁': 101,
    'kanji-濃': 100,
    'kanji-隣': 119,
    'kanji-擬': 63,
    'kanji-霞': 12,
    'kanji-擦': 20,
    'kanji-題': 112,
    'kanji-臓': 15,
}

for ident, page in printed_refs.items():
    e = by_char[ident.removeprefix("kanji-")]
    if not e.get("week"):
        e["indexReferencePages"] = [] if page is None else ([20, 21] if ident == "kanji-酔" else [page])
        e["assignmentNote"] = ("No page number printed for the index example."
                               if page is None else
                               "Index example page verified in print; target lesson unconfirmed.")

# Source-checked head glyphs or main vocabulary headwords at the referenced page.
headwords = {
    "刊": 15, "協": 18, "邸": 16, "奉": 111, "般": 18, "儀": 18,
    "嫁": 100, "飼": 118, "酸": 101, "隣": 119, "吐": 131, "卸": 51,
}
for ch, page in headwords.items():
    e = by_char[ch]
    if e.get("week"):
        continue
    e.pop("indexReferencePages", None)
    e.pop("assignmentNote", None)
    e.update(week=(page - 12) // 16 + 1, day=(page - 12) % 16 // 2 + 1,
             lessonPage=page, assignmentBasis="lesson-headword",
             verifiedHeadGlyph=True)

# The geography supplement lists Okinawa as a place name.
e = by_char["沖"]
if not e.get("week"):
    e.pop("indexReferencePages", None)
    e.pop("assignmentNote", None)
    e.update(week=8, section="weekly-supplement", referencePage=138,
             referenceWeek=8, referenceSection="weekly-supplement",
             assignmentBasis="weekly-supplement-reference")

# Apply the second source review. A compound occurrence alone is insufficient
# to assign a lesson. Keep the original printed-index references in the
# evidence files, where they can be checked without affecting lesson filters.
review_files = ["soumatome-n1-example-review.json", "soumatome-n1-index-review.json",
                "soumatome-n1-additional-review.json"]
reviewed_ids = set()
for filename in review_files:
    review = json.loads((root / "scripts" / filename).read_text(encoding="utf-8-sig"))
    for item in review["entries"]:
        ident = item["id"]
        assert ident not in reviewed_ids or filename == "soumatome-n1-additional-review.json", f"Repeated review ID: {ident}"
        reviewed_ids.add(ident)
        e = by_char[ident.removeprefix("kanji-")]
        for field in ("week", "day", "section", "lessonPage", "rowY", "assignmentBasis",
                      "referencePage", "referenceWeek", "referenceDay", "referenceSection",
                      "examplePage", "exampleOCR", "indexReferencePages", "assignmentNote",
                      "occurrenceWeeks", "verifiedHeadGlyph"):
            e.pop(field, None)
        kind = item.get("evidenceType", item.get("status"))
        page = item.get("sourcePage")
        is_target = kind in ("verified-head-glyph", "lesson-column", "lesson-headword",
                             "weekly-supplement-column")
        e["reviewEvidence"] = {"file": filename, "type": kind}
        for field in ("sourcePage", "rowText", "reason"):
            if item.get(field) is not None:
                e["reviewEvidence"][field] = item[field]
        if is_target:
            assert page is not None and 12 <= page <= 138, ident
            week = (page - 12) // 16 + 1
            day = (page - 12) % 16 // 2 + 1
            assert item["targetWeek"] == week, ident
            if kind == "weekly-supplement-column":
                e.update(week=week, section="weekly-supplement", referencePage=page,
                         referenceWeek=week, referenceSection="weekly-supplement",
                         assignmentBasis="weekly-supplement-reference")
            else:
                e.update(week=week, lessonPage=page,
                         assignmentBasis=("verified-lesson-headword" if kind == "lesson-headword"
                                          else "verified-head-glyph"))
            if item.get("targetDay") is not None:
                assert item["targetDay"] == day and day <= 6, ident
                e["day"] = day
        else:
            if page is not None and 12 <= page <= 138:
                e["examplePage"] = page
                e["assignmentBasis"] = "example-occurrence"
                if item.get("rowText") or item.get("exampleOCR"):
                    e["exampleOCR"] = item.get("rowText") or item["exampleOCR"]
            else:
                e["assignmentNote"] = "No confirmed lesson or example page."

# Examples can be browsed by the week in which they appear without claiming
# that the glyph is a teaching target for that week.
for e in entries:
    if "week" in e:
        continue
    pages = ([e["examplePage"]] if "examplePage" in e else e.get("indexReferencePages", []))
    weeks = sorted({(p - 12) // 16 + 1 for p in pages if 12 <= p <= 138})
    if weeks:
        e["occurrenceWeeks"] = weeks

entries.sort(key=lambda e: (e.get("lessonPage", e.get("referencePage",
             e.get("examplePage", 999))), e.get("rowY", 0), e.get("page") or 999))
data["method"] = (
    "Preliminary OCR inventory with source-checked lesson-column corrections. "
    "Lesson-column matches identify table glyphs. Index-reference assignments "
    "describe indexed occurrences corroborated on the referenced page and may "
    "include examples. Review and weekly supplements have a week and section "
    "without a regular lesson day. Example-occurrence matches locate compounds "
    "without assigning a lesson. Unmatched glyphs remain unassigned. Canonical "
    "records supply readings and meanings. PDF pages are zero-based."
)
assert len(entries) == len(by_char) == 1347
path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
