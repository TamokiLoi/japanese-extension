"""Validate N1 source mappings and optionally write a standalone review report."""
import argparse
import collections
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8-sig"))


def esc(value):
    return html.escape(str(value if value is not None else ""))


def table(headers, rows):
    head = "".join(f"<th>{esc(h)}</th>" for h in headers)
    body = "".join("<tr>" + "".join(f"<td>{esc(v)}</td>" for v in row) + "</tr>" for row in rows)
    return f'<div class="scroll"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    words = read("src/data/vocab-tettei-n1.json")["words"]
    review = read("scripts/tettei-n1-review.json")["rows"]
    entries = read("src/data/soumatome-n1-kanji-index.json")["entries"]
    canonical = {"kanji-" + k["character"] for k in read("src/data/kanji-all.json")["kanji"]}
    assert len({w["id"] for w in words}) == len(words), "Duplicate Tettei ID"
    assert len({(w["lesson"], w["sourceNumber"]) for w in words}) == len(words), "Duplicate Tettei lesson/number"
    assert all(w.get("word") and w.get("reading") and w.get("meaningVi") for w in words), "Incomplete Tettei entry"
    assert len({e["id"] for e in entries}) == len(entries), "Duplicate Sou Matome ID"
    assert all(e["id"] in canonical for e in entries), "Unknown canonical kanji"
    assert all(1 <= e["week"] <= 8 and ("day" not in e or 1 <= e["day"] <= 6) for e in entries if "week" in e), "Invalid lesson"
    assert all(1 <= week <= 8 for e in entries for week in e.get("occurrenceWeeks", [])), "Invalid example week"
    unassigned = [e for e in entries if "week" not in e]
    reviewed = [e for e in entries if e.get("reviewEvidence")]
    evidence_types = collections.Counter(e["reviewEvidence"]["type"] for e in reviewed)
    assert len(reviewed) == 181, "Incomplete Sou Matome second review"
    for e in reviewed:
        evidence = e["reviewEvidence"]
        if "week" in e:
            page = evidence["sourcePage"]
            assert e["week"] == (page - 12) // 16 + 1, e["id"]
            if "day" in e:
                assert e["day"] == (page - 12) % 16 // 2 + 1, e["id"]
        else:
            assert "day" not in e, e["id"]
    basis = collections.Counter(e.get("assignmentBasis", "index-only") for e in entries)
    reasons = collections.Counter(r["reason"] for r in review)
    print(f"Tettei: {len(words)} entries, {len(review)} review rows {dict(reasons)}")
    print(f"Sou Matome: {len(entries)} entries, {len(unassigned)} without lesson; evidence {dict(basis)}")
    if not args.report:
        return
    ttable = table(["Trang", "Dòng", "Lý do", "Văn bản nguồn"], (
        [r.get("page"), r.get("line"), r.get("reason"), r.get("text")] for r in review
    ))
    stable = table(["Kanji", "Trang chỉ mục", "Trang tham chiếu (PDF, từ 0)", "Tuần xuất hiện", "Căn cứ", "Ví dụ OCR"], (
        [e["id"].removeprefix("kanji-"), e.get("page"),
         e.get("examplePage", ", ".join(map(str, e.get("indexReferencePages", [])))),
         ", ".join(map(str, e.get("occurrenceWeeks", []))),
         e.get("assignmentBasis", e.get("assignmentNote", "index-only")),
         e.get("exampleOCR")] for e in unassigned
    ))
    labels = {
        "verified-head-glyph": "Chữ ở cột Kanji",
        "lesson-column": "Chữ ở cột Kanji",
        "lesson-headword": "Từ chính của bài",
        "weekly-supplement-column": "Phần bổ sung tuần",
        "expression-or-compound": "Chỉ thấy trong cụm từ",
        "unconfirmed": "Chưa xác nhận chữ trọng tâm",
    }
    review_table = table(["Kanji", "Kết quả", "Tuần / ngày", "Trang PDF (từ 0)", "Dòng nguồn / ví dụ"], (
        [e["id"].removeprefix("kanji-"),
         labels.get(e["reviewEvidence"]["type"], e["reviewEvidence"]["type"]),
         (f'Tuần {e["week"]}' + (f' · Ngày {e["day"]}' if "day" in e else " · Bổ sung")) if "week" in e else "Chưa gán",
         e["reviewEvidence"].get("sourcePage"),
         e["reviewEvidence"].get("rowText", e.get("exampleOCR", ""))]
        for e in sorted(reviewed, key=lambda e: e["id"])
    ))
    target_count = sum("week" in e for e in reviewed)
    page = f"""<!doctype html><html lang="vi"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Đối chiếu N1</title><style>
body{{font:15px/1.5 system-ui,sans-serif;background:#f4f6fa;color:#19263a;max-width:1100px;margin:auto;padding:20px}}
section,article{{background:white;border:1px solid #d9e0ea;border-radius:14px;padding:16px;margin:12px 0}}
.cards{{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}}
.cards article{{margin:0}}b{{color:#075b86}}.scroll{{overflow:auto}}table{{border-collapse:collapse;width:100%;font-size:13px}}
td,th{{text-align:left;padding:8px;border-bottom:1px solid #d9e0ea;vertical-align:top}}th{{background:#edf3fa}}
input{{padding:10px;border:1px solid #aab8c8;border-radius:8px;width:min(95%,400px)}}
</style><h1>Đối chiếu tài liệu N1</h1>
<div class="cards"><article><b>Tettei</b><br>{len(words):,} mục · {len(review)} dòng cần xem lại</article>
<article><b>Sou Matome</b><br>{len(entries):,} chữ · {len(unassigned)} chưa phân tuần</article></div>
<section><h2>Sou Matome · Đối chiếu lại 181 chữ</h2>
<p><b>{target_count} chữ</b> có căn cứ ở cột Kanji, từ chính hoặc phần bổ sung tuần.
<b>{len(reviewed) - target_count} chữ</b> chưa xác nhận là chữ trọng tâm. Trang PDF tính từ 0.
Các mục chỉ có tham chiếu trong chỉ mục cần phân biệt với chữ đã xác nhận ở bài học.</p>
<div class="cards">{''.join(f'<article><b>{esc(labels.get(k, k))}</b><br>{v} chữ</article>' for k, v in evidence_types.items())}</div></section>
<p>Phân tuần dựa trên nguồn và OCR. Có {sum(bool(e.get("occurrenceWeeks")) for e in unassigned)} chữ có tuần xuất hiện trong ví dụ, chưa xác định là chữ trọng tâm của bài. Nhóm ví dụ có thể học riêng trong Flashcard.</p>
<input id="filter" aria-label="Lọc bảng" placeholder="Lọc theo chữ, trang hoặc lý do">
<section><h2>Tettei · Cần đối chiếu</h2>{ttable}</section>
<section><h2>Sou Matome · Chưa phân tuần</h2>{stable}</section>
<section><h2>Chi tiết 181 chữ đã rà</h2>{review_table}</section>
<script>document.querySelector('#filter').addEventListener('input',e=>{{let q=e.target.value.toLocaleLowerCase();document.querySelectorAll('tbody tr').forEach(r=>r.hidden=!r.textContent.toLocaleLowerCase().includes(q))}})</script></html>"""
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(page, encoding="utf-8")


if __name__ == "__main__":
    main()
