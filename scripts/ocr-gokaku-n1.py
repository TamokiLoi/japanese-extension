"""Extract local OCR with bounding boxes for Gokaku N1 review.

Requires PyMuPDF, Windows PowerShell 5 and the Japanese WinRT OCR language.
Raw OCR is a draft and must be checked against the PDF before app import.
"""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
import pymupdf

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", type=Path, default=ROOT / "assets/N1/Gokaku_Dekiru_N1.pdf")
    parser.add_argument("--output", type=Path, default=Path(tempfile.gettempdir()) / "gokaku-n1-ocr")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    output = args.output / "pages.jsonl"
    done = set()
    if output.exists():
        for line in output.read_text(encoding="utf-8").splitlines():
            done.add(json.loads(line)["page"])
    with pymupdf.open(args.pdf) as document, output.open("a", encoding="utf-8") as stream:
        for page_number, page in enumerate(document):
            if page_number in done:
                continue
            image = args.output / "page.png"
            page.get_pixmap(matrix=pymupdf.Matrix(2, 2)).save(image)
            result = subprocess.run(
                ["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
                 str(ROOT / "scripts/ocr-soumatome-n1-kanji.ps1"), "-ImagePath", str(image.resolve())],
                capture_output=True, check=True,
            )
            lines = json.loads(result.stdout.decode("utf-8-sig"))
            stream.write(json.dumps({"page": page_number, "lines": lines}, ensure_ascii=False) + "\n")
            stream.flush()
            print(f"{page_number + 1}/{len(document)}", flush=True)


if __name__ == "__main__":
    main()
