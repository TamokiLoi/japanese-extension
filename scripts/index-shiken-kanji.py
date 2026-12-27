"""Index the numbered kanji headings in the locally supplied Shiken N2 PDF."""
import json
import re
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
pdf = next((root / "assets/N2").rglob("ShikenNiDeruKanji2kyu.pdf"))
text = subprocess.check_output(["pdftotext", "-layout", "-enc", "UTF-8", str(pdf), "-"]).decode("utf8")
parts = re.split(r"第\s*(\d+)\s*回(?!\s*練習問題)", text)
entries = []
for lesson, body in zip(parts[1::2], parts[2::2]):
    body = re.split(r"第\s*\d+\s*回\s*練習問題", body)[0]
    for number, character in re.findall(r"^\s*(\d+)\s+([\u3400-\u9fff])(?:\s|$)", body, re.M):
        entries.append({"number": int(number), "character": character, "lesson": int(lesson)})
assert len({e["number"] for e in entries}) == len(entries)
(root / "src/data/shiken-n2-kanji-index.json").write_text(
    json.dumps(entries, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
