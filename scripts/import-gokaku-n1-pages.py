"""Render the licensed local Gokaku N1 practice pages for the in-app reader.
The printed answer keys are transcribed from the book's answer appendix.
No audio is included in the source PDF.
"""
from pathlib import Path
import json
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "assets/N1/Gokaku_Dekiru_N1.pdf"
DEST = ROOT / "public/study/gokaku-n1"
DATA = ROOT / "src/data/gokaku-n1-sections.json"

# Printed section numbers and page numbers (the PDF has a cover before page 1).
PRACTICE = [
    (15,18,"4121422434 1422412413 3213341322 313"),
    (19,26,"2244144233 2212223141 4234144134 2244412221 4343412314 3232124112"),
    (27,30,"1423132411 3432142331 213432"),
    (31,36,"2413314414 3321314324 33"),
    (37,42,"1324341424 4234122431 4222341232 1343341314"),
    (43,46,"3231122321 1421332423 43"),
    (47,55,"4234142321 2233143123 31444"),
    (56,60,"31341243"),
    (61,68,"4143431321 23114"),
    (69,76,"1431422144 14"),
    (77,83,"314132113"),
    (84,89,"24212214"),
    (90,99,"233122423"),
]
# The comprehensive exercise numbers run continuously from 1 to 71.
MOCK = [
    (125,125,"143113"), (126,126,"2324124"), (127,127,"213142"),
    (128,128,"423143"), (130,130,"4321142342"), (132,132,"22121"),
    (133,134,"31214"), (135,136,"4321"), (137,142,"144342231"),
    (143,144,"1221"), (145,146,"441"), (147,148,"4324"), (149,150,"31"),
]
# Correct the PDF page spans using the section title pages. The mock starts at
# printed p.124; a section can continue over several pages.
MOCK_PAGES = [(125,125),(126,126),(127,127),(128,129),(130,131),
              (132,132),(133,134),(135,136),(137,142),(143,144),
              (145,146),(147,148),(149,150)]

def main():
    DEST.mkdir(parents=True, exist_ok=True)
    sections = []
    for mode, groups in [("practice", PRACTICE), ("mock", MOCK)]:
        offset = 0
        for index, (start, end, digits) in enumerate(groups):
            if mode == "mock":
                start, end = MOCK_PAGES[index]
            answers = [int(c) for c in digits if c.isdigit()]
            sections.append({"mode": mode, "section": index+1, "startPage": start,
                             "endPage": end, "firstNumber": 1 if mode == "practice" else offset+1,
                             "answers": answers})
            offset += len(answers)
    assert sum(len(s["answers"]) for s in sections if s["mode"] == "mock") == 71
    assert sum(len(s["answers"]) for s in sections if s["mode"] == "practice") == 289
    DATA.write_text(json.dumps(sections, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    pages = sorted({p for s in sections for p in range(s["startPage"], s["endPage"]+1)})
    with pymupdf.open(PDF) as doc:
        for number in pages:
            path = DEST / f"page-{number:03}.webp"
            pix = doc[number-1].get_pixmap(matrix=pymupdf.Matrix(1.9,1.9), colorspace=pymupdf.csGRAY)
            Image.frombytes("L", (pix.width,pix.height), pix.samples).save(path, "WEBP", quality=84, method=6)
    print(f"{len(sections)} sections, {len(pages)} pages, {sum(len(s['answers']) for s in sections)} questions")

if __name__ == "__main__":
    main()
