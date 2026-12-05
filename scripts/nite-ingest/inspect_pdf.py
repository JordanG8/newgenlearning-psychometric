"""Inspect a NITE Hebrew psychometric PDF and render selected pages for visual verification."""

import json
import sys
from pathlib import Path
import pymupdf


def inspect_pdf(pdf_path: Path, render_dir: Path | None = None, pages: list[int] | None = None, dpi: int = 180) -> dict:
    doc = pymupdf.open(str(pdf_path))
    summary = {
        "file": pdf_path.name,
        "totalPages": len(doc),
        "pages": [],
    }

    for i in range(len(doc)):
        page = doc[i]
        text = page.get_text("text") or ""
        first_lines = [line.strip() for line in text.splitlines() if line.strip()][:6]
        summary["pages"].append({
            "pageNumber": i + 1,
            "charCount": len(text),
            "imageCount": len(page.get_images(full=True)),
            "preview": first_lines,
        })

    if render_dir is not None:
        render_dir.mkdir(parents=True, exist_ok=True)
        target_pages = pages if pages else list(range(1, len(doc) + 1))
        for page_num in target_pages:
            if 1 <= page_num <= len(doc):
                page = doc[page_num - 1]
                pix = page.get_pixmap(dpi=dpi)
                out_path = render_dir / f"page_{page_num:03d}.png"
                pix.save(str(out_path))

    return summary


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python inspect_pdf.py <pdf_path> [--out <json_path>] [--render-dir <dir>] [--pages 1,2,3] [--dpi 180]")
        sys.exit(1)

    pdf_path = Path(sys.argv[1])
    out_json = None
    render_dir = None
    pages = None
    dpi = 180

    args = sys.argv[2:]
    idx = 0
    while idx < len(args):
        if args[idx] == "--out" and idx + 1 < len(args):
            out_json = Path(args[idx + 1])
            idx += 2
        elif args[idx] == "--render-dir" and idx + 1 < len(args):
            render_dir = Path(args[idx + 1])
            idx += 2
        elif args[idx] == "--pages" and idx + 1 < len(args):
            pages = [int(p.strip()) for p in args[idx + 1].split(",") if p.strip()]
            idx += 2
        elif args[idx] == "--dpi" and idx + 1 < len(args):
            dpi = int(args[idx + 1])
            idx += 2
        else:
            idx += 1

    result = inspect_pdf(pdf_path, render_dir=render_dir, pages=pages, dpi=dpi)
    payload = json.dumps(result, ensure_ascii=False, indent=2)
    if out_json is not None:
        out_json.parent.mkdir(parents=True, exist_ok=True)
        out_json.write_text(payload, encoding="utf-8")
        print(f"Wrote {out_json} (totalPages={result['totalPages']})")
    else:
        print(payload)


if __name__ == "__main__":
    main()
