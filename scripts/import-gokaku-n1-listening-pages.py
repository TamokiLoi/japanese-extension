"""Render Gokaku N1 listening scripts and transcribe printed answer keys."""
from pathlib import Path
import json
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
GROUPS = [
    ("practice", 1, 167, 170, "421334312441"),
    ("practice", 2, 170, 173, "334214423322122"),
    ("practice", 3, 173, 177, "4112342344142"),
    ("practice", 4, 177, 179, "1312323332 2231131321 1231231111 131"),
    ("practice", 5, 179, 181, "2331314311"),
    ("mock", 1, 182, 184, "213111"),
    ("mock", 2, 184, 185, "3412431"),
    ("mock", 3, 185, 187, "231423"),
    ("mock", 4, 187, 188, "13212211211212"),
    ("mock", 5, 188, 189, "4141"),
]

def main():
    dest = ROOT / "public/study/gokaku-n1"
    dest.mkdir(parents=True, exist_ok=True)
    sections = []
    for mode, section, start, end, digits in GROUPS:
        answers = [int(c) for c in digits if c.isdigit()]
        labels = [str(i + 1) for i in range(len(answers))]
        if mode == "practice" and section == 5:
            labels = ["1", "2", "3", "4-1", "4-2", "5-1", "5-2", "6-1", "6-2", "7"]
        if mode == "mock" and section == 5:
            labels = ["1-1", "1-2", "2", "3"]
        sections.append(dict(mode=mode, section=section, startPage=start, endPage=end,
                             labels=labels, answers=answers))
    (ROOT / "src/data/gokaku-n1-listening.json").write_text(
        json.dumps(sections, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    pages = sorted({p for s in sections for p in range(s["startPage"], s["endPage"] + 1)})
    with pymupdf.open(ROOT / "assets/N1/Gokaku_Dekiru_N1.pdf") as doc:
        for page in pages:
            pix = doc[page - 1].get_pixmap(matrix=pymupdf.Matrix(1.9, 1.9), colorspace=pymupdf.csGRAY)
            Image.frombytes("L", (pix.width, pix.height), pix.samples).save(
                dest / f"page-{page:03}.webp", "WEBP", quality=84, method=6)
    print(f"{len(sections)} groups, {len(pages)} pages, {sum(len(s['answers']) for s in sections)} answers")

if __name__ == "__main__":
    main()
