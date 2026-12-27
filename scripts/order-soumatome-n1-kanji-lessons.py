"""Order Sou Matome N1 glyphs using Windows Japanese OCR of the lesson tables.

Render at 2x PDF scale and OCR with scripts/ocr-soumatome-n1-kanji.ps1.
The JSONL input contains one {"page": n, "lines": [...]} object per page.
The original index inventory is retained. Additional glyphs require a matching
same-row example and an existing canonical record. Unassigned glyphs remain
available at the end of the set. Results are preliminary OCR.
"""
import argparse
import json
import re
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("ocr", type=Path)
parser.add_argument("--index-ocr", type=Path)
parser.add_argument("--index-hi-ocr", type=Path,
                    help="3x index OCR pages.jsonl; coordinates are scaled to 2x")
parser.add_argument("--write", action="store_true")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
path = root / "src/data/soumatome-n1-kanji-index.json"
index = json.loads(path.read_text(encoding="utf-8-sig"))
canonical = {k["character"] for k in json.loads(
    (root / "src/data/kanji-all.json").read_text(encoding="utf-8-sig"))["kanji"]}
inventory = {e["id"].removeprefix("kanji-"): {"id": e["id"], "page": e.get("page")}
             for e in index["entries"] if e.get("page") is not None}
pages = [json.loads(s) for s in args.ocr.read_text(encoding="utf-8-sig").splitlines() if s.strip()]
found = {}
for page in sorted(pages, key=lambda x: x["page"]):
    p = page["page"]
    week = (p - 12) // 16 + 1
    within = (p - 12) % 16
    day = within // 2 + 1
    if not 1 <= week <= 8 or day > 6:
        continue
    words = [w for line in page["lines"] for w in line["words"]]
    col = {1: 206, 2: 171, 3: 135, 5: 206, 6: 171, 7: 139, 8: 130}.get(week)
    if col is None and week != 4:
        continue
    low, high = (495, 1585) if p % 2 == 0 else (75, 430)
    if week == 8 and p % 2 == 0:
        low = 655
    if week == 4:
        # The grouped kanji column varies with the scan and spans several rows.
        in_column = lambda w: 135 <= w["x"] <= 164
    else:
        glyphs = [w for w in words if low <= w["y"] <= high and 18 <= w["height"] <= 28 and w["text"] in canonical and abs(w["x"] - col) <= 25]
        col = max(range(col - 25, col + 26), key=lambda x: sum(max(0, 1 - abs(w["x"] - x) / 5) for w in glyphs))
        in_column = lambda w: abs(w["x"] - col) <= 4
    candidates = sorted((w for w in words if in_column(w)
        and low <= w["y"] <= high and 18 <= w["height"] <= 28),
        key=lambda w: (w["y"], w["x"]))
    for w in candidates:
        ch = w["text"]
        if len(ch) != 1 or ch not in canonical or ch in found:
            continue
        # Require the glyph in a neighboring Japanese example, including
        # existing index entries. Week 4 uses two example columns.
        example = next((v for v in words
            if ((week == 4 and (240 <= v["x"] <= 370 or 665 <= v["x"] <= 850))
                or (week != 4 and 20 <= v["x"] - w["x"] <= (260 if week == 3 else 165)))
            and abs(v["y"] - w["y"]) <= (25 if week in (2, 6) else 6)
            and ch in v["text"]), None)
        if example is None or (week in (3, 4) and ch not in inventory):
            continue
        found[ch] = {"week": week, "day": day, "lessonPage": p,
                     "assignmentBasis": "lesson-column", "rowY": round(w["y"]),
                     "exampleOCR": example["text"]}
if args.index_ocr:
    candidates = json.loads((args.index_ocr / "candidates.json").read_text(encoding="utf-8"))
    def read_pages(file):
        return {p["page"]: [w for line in p["lines"] for w in line["words"]]
                for p in map(json.loads, file.read_text(encoding="utf-8-sig").splitlines())}
    index_pages = read_pages(args.index_ocr / "pages.jsonl")
    high_pages = read_pages(args.index_hi_ocr) if args.index_hi_ocr else {}
    lesson_pages = read_pages(args.ocr)
    for ch, candidate in candidates.items():
        if ch not in inventory:
            continue
        references = []
        for word in index_pages[candidate["page"]]:
            if not (abs(word["y"] - candidate["y"]) <= 7
                    and 105 <= word["x"] - candidate["x"] <= 170
                    and re.fullmatch(r"[0-9]{1,3}", word["text"])):
                continue
            n = int(word["text"])
            if not 12 <= n <= 137 or n not in lesson_pages:
                continue
            low, high = (495, 1585) if n % 2 == 0 else (75, 430)
            if any(ch in w["text"] and low <= w["y"] <= high for w in lesson_pages[n]):
                references.append(n)
        for word in high_pages.get(candidate["page"], []):
            if not (abs(word["y"] / 1.5 - candidate["y"]) <= 8
                    and 105 <= word["x"] / 1.5 - candidate["x"] <= 170):
                continue
            for value in re.findall(r"(?<![0-9])[0-9]{2,3}(?![0-9])", word["text"]):
                n = int(value)
                if not 12 <= n <= 137 or n not in lesson_pages:
                    continue
                low, high = (495, 1585) if n % 2 == 0 else (75, 430)
                if any(ch in w["text"] and low <= w["y"] <= high for w in lesson_pages[n]):
                    references.append(n)
        if not references:
            continue
        n = min(references)
        week, day = (n - 12) // 16 + 1, ((n - 12) % 16) // 2 + 1
        if ch not in found:
            found[ch] = {"referencePage": n, "referenceWeek": week, "referenceDay": day,
                         "assignmentBasis": "index-reference", "rowY": 0}
            if day <= 6:
                found[ch].update(week=week, day=day)
        else:
            found[ch]["referencePage"] = n
            found[ch]["referenceWeek"] = week
            found[ch]["referenceDay"] = day

    # Recover a source location when the index page number is unreadable.
    # An exact compound match proves an occurrence, not a target lesson.
    def row_strings(words, low, high):
        rows = {}
        for w in words:
            if low <= w["y"] <= high:
                rows.setdefault(round(w["y"] / 5) * 5, []).append(w)
        result = []
        for row in rows.values():
            text, end = "", -1000
            for w in sorted(row, key=lambda w: w["x"]):
                japanese = re.fullmatch(r"[\u3040-\u30ff\u4e00-\u9fff々]+", w["text"])
                if w["x"] - end > 14 or not japanese:
                    if text:
                        result.append(text)
                    text = ""
                if japanese:
                    text += w["text"]
                end = w["x"] + w["width"]
            if text:
                result.append(text)
        return result
    lesson_rows = {
        p: row_strings(words, 495 if p % 2 == 0 else 75, 1585 if p % 2 == 0 else 430)
        for p, words in lesson_pages.items()
    }
    for ch, candidate in candidates.items():
        if ch in found or ch not in inventory:
            continue
        words = index_pages[candidate["page"]]
        nearby = sorted((w for w in words
                         if 27 <= w["x"] - candidate["x"] <= 110
                         and abs(w["y"] - candidate["y"]) <= 5),
                        key=lambda w: w["x"])
        phrase = "".join(w["text"] for w in nearby)
        match = re.match(r"[\u4e00-\u9fff]{2,}", phrase)
        if not match or ch not in match.group():
            continue
        phrase = match.group()
        pages = sorted(p for p, rows in lesson_rows.items()
                       if any(phrase in row for row in rows))
        if pages:
            found[ch] = {"examplePage": pages[0], "exampleOCR": phrase,
                         "assignmentBasis": "example-occurrence", "rowY": 0}
entries = []
for ch in dict.fromkeys([*inventory, *found]):
    entries.append({**inventory.get(ch, {"id": "kanji-" + ch, "page": None}),
                    **found.get(ch, {})})
entries.sort(key=lambda e: (e.get("lessonPage", e.get("referencePage", e.get("examplePage", 999))), e.get("rowY", 0),
                             e.get("page") if e.get("page") is not None else 999))
for entry in entries:
    if entry.get("rowY") == 0:
        entry.pop("rowY")
print(f"Located {len(found)} glyphs in lesson columns, index references, or examples; {len(entries)} total")
if args.write:
    result = {"source": index["source"], "method": (
        "Partial OCR inventory. Lesson-column matches provide preliminary week/day values. "
        "Index-reference matches use printed page numbers corroborated by OCR on the referenced page. "
        "These describe indexed occurrences, which may include review material. "
        "Example-occurrence matches locate an exact compound from the index without assigning a lesson. "
        "Unmatched glyphs have no assigned lesson. "
        "Canonical records supply readings and meanings, which may differ from the book. PDF pages are zero-based. "
        "OCR has not been fully visually verified."
    ), "entries": entries}
    path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")



    # Apply printed-source corrections after generating the OCR inventory.
    import runpy
    runpy.run_path(str(root / "scripts/reconcile-soumatome-n1-kanji.py"))
