"""Build lesson indexes from the study data already bundled in the app."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/data"
books = []


def add(file, field, title, level, screen, group=None, select=None, target=None, labels=None):
    rows = json.loads((DATA / (file + ".json")).read_text(encoding="utf8"))[field]
    if select:
        rows = [row for row in rows if select(row)]
    groups = {}
    for index, row in enumerate(rows):
        if labels and row["id"] in labels:
            label = labels[row["id"]]
        elif group:
            label = group(row, index)
        else:
            label = "Nhóm " + str(index // 25 + 1)
        groups.setdefault(label, []).append({
            "id": row["id"],
            "title": row.get("word") or row.get("pattern") or row.get("title") or row.get("question") or row.get("scenario") or row.get("character") or row["id"],
            "detail": row.get("meaningVi") or row.get("reading") or row.get("scenarioVi") or "",
            **({"reading": row["reading"]} if row.get("word") and row.get("reading") else {}),
        })
    books.append({"id": (target or file).replace("~", "-"), "title": title, "level": level,
                  "screen": screen, "target": target,
                  "sections": [{"label": label, "items": items} for label, items in groups.items()]})


for n in range(5, 0, -1):
    add(f"vocab-tango-n{n}", "words", f"Tango N{n}", f"N{n}", "vocab",
        target=f"lib~vocab~tango-n{n}~N{n}")
add("vocab-tanoshii-mimikara-n3", "words", "Mimi Kara N3", "N3", "vocab",
    lambda r, i: "Bài " + str(r["bai"]), target="lib~vocab~mimikara-n3~N3")
kanji_by_char = {k["character"]: k for k in json.loads((DATA / "kanji-all.json").read_text(encoding="utf8"))["kanji"]}
kll = json.loads((DATA / "kanji-look-and-learn-catalog.json").read_text(encoding="utf8"))["entries"]
shiken = json.loads((DATA / "shiken-n2-kanji-index.json").read_text(encoding="utf8"))
for source, title, level, rows in [
    ("KLL-N5N4", "Kanji Look and Learn N5–N4", "N5", [e for e in kll if e["book"] == "b1"]),
    ("KLL-N3N2", "Kanji Look and Learn N3–N2", "N3", [e for e in kll if e["book"] == "b3"]),
    ("KLL-N2N1", "Kanji Look and Learn N2–N1", "N2", [e for e in kll if e["book"] == "b2"]),
    ("Shiken-N2", "Shiken ni Deru Kanji N2", "N2", shiken),
]:
    groups = {}
    for row in rows:
        char = row.get("kanji") or row.get("character")
        card = kanji_by_char.get(char)
        label = "Bài " + str(row["lesson"]) if "lesson" in row else "Nhóm " + str((row["entry"] - 1) // 25 + 1)
        groups.setdefault(label, []).append(
            {"id": card["id"], "title": char, "detail": ", ".join(card.get("hanViet", []))}
            if card else {"id": row["id"], "title": char, "detail": "Chưa có thẻ Kanji tương ứng trong app.", "unavailable": True}
        )
    target = f"lib~kanji~{source}~{level}"
    books.append({"id": source, "title": title, "level": level, "screen": "kanji", "target": target,
                  "levels": {"KLL-N5N4": ["N5", "N4"], "KLL-N3N2": ["N3", "N2"], "KLL-N2N1": ["N2", "N1"], "Shiken-N2": ["N2"]}[source],
                  "sections": [{"label": label, "items": items} for label, items in groups.items()]})
chapters = json.loads((DATA / "try-n3-chapters.json").read_text(encoding="utf8"))["chapters"]
try_labels = {ref["grammarId"]: f'Bài {c["chapter"]} · {c["titleVi"]}'
              for c in chapters for ref in c.get("grammarRefs", [])}
for file, title in [("bunpo-shinkanzen", "Shin Kanzen Master"), ("bunpo-try-n3", "TRY!")]:
    add(file, "grammarPoints", title + " · Ngữ pháp N3", "N3", "bunpo",
        labels=try_labels if file == "bunpo-try-n3" else None,
        target="lib~bunpo~" + ("shinkanzen" if file == "bunpo-shinkanzen" else "try-n3") + "~N3")
for name, title in [("shinkanzen", "Shin Kanzen Master"), ("speedmaster", "Speed Master")]:
    add("reading-n3-" + name, "passages", title + " · Đọc N3", "N3", "reading",
        lambda r, i: "Bài " + str(i + 1),
        target=f"lib~reading~{name}~N3")
for name, title in [("shinkanzen", "Shin Kanzen Master"), ("speedmaster", "Speed Master"), ("soumatome", "Sou Matome")]:
    add("listening-" + name + "-n3", "questions", title + " · Nghe N3", "N3", "listening",
        lambda r, i: "Câu " + str(i + 1), target=f"lib~listening~{name}~N3")
for n in range(1, 5):
    add(f"quizbook-n{n}-500mon", "questions", f"新にほんご500問 N{n}", f"N{n}", "quizBook",
        target=f"lib~quiz~{('500mon' if n == 3 else '500mon-n' + str(n))}~N{n}")
for file, title, source in [
    ("quizbook-n3-tuvung-20de", "20 đề từ vựng N3", "n3-tuvung-20de"),
    ("quizbook-n3-20days", "20 ngày N3", "20days-n3"),
    ("quizbook-n2-kanji-drill", "Kanji N2 Test", "kanji-drill-n2"),
    ("quizbook-n1-kanji-drill", "Kanji N1 Test", "kanji-drill-n1"),
    ("quizbook-n3-kanji-drill", "Kanji N3 Test", "kanji-drill-n3"),
    ("quizbook-n3-shinkanzen-bunpou", "Shin Kanzen · Bài tập ngữ pháp N3", "shinkanzen-n3-bunpou"),
    ("quizbook-n3-try-bunpou", "TRY! · Bài tập N3", "try-n3-bunpou"),
    ("quizbook-n3-doriru-bunpou", "Doriru & Doriru N3", "doriru-n3-bunpou"),
]:
    level = "N2" if "-n2-" in file else "N1" if "-n1-" in file else "N3"
    add(file, "questions", title, level, "quizBook",
        group=(lambda r, i: "Ngày " + str(int(re.search(r"-d(\d+)", r["id"]).group(1)))
               if re.search(r"-d(\d+)", r["id"]) else "Nhóm " + str(i // 25 + 1))
        if file == "quizbook-n3-20days" else None,
        target=f"lib~quiz~{source}~{level}")

(DATA / "textbook-catalog.json").write_text(json.dumps(books, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
links = {book["target"]: "extra-book~" + book["id"] for book in books}
links.update({
    "lib~vocab~mimikara-n2-goi~N2": "extra-book~mimikara-n2-goi",
    "lib~bunpo~mimi-kara-n2~N2": "extra-book~mimi-kara-n2",
    "lib~bunpo~shin-kanzen-n2~N2": "extra-book~shin-kanzen-n2",
    "lib~vocab~tettei-n1~N1": "tettei",
    "lib~kanji~Soumatome-N1-index~N1": "soumatome",
    "lib~quiz~gokaku-n1~N1": "gokaku",
})
(DATA / "textbook-book-links.json").write_text(json.dumps(links, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
