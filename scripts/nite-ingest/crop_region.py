"""Crop a normalized bounding box region [x0, y0, x1, y1] (0..1) from a PDF page or PNG into a clean PNG."""

import base64
import json
import sys
from io import BytesIO
from pathlib import Path
from PIL import Image
import pymupdf


def crop_pdf_region(
    pdf_path: Path,
    page_number: int,
    bbox_norm: tuple[float, float, float, float],
    out_path: Path,
    dpi: int = 220,
) -> dict:
    doc = pymupdf.open(str(pdf_path))
    page = doc[page_number - 1]
    rect = page.rect
    x0, y0, x1, y1 = bbox_norm
    clip = pymupdf.Rect(
        rect.width * x0,
        rect.height * y0,
        rect.width * x1,
        rect.height * y1,
    )
    pix = page.get_pixmap(dpi=dpi, clip=clip)
    img = Image.open(BytesIO(pix.tobytes("png"))).convert("L")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_path), format="PNG", optimize=True)

    raw_bytes = out_path.read_bytes()
    return {
        "outPath": str(out_path),
        "width": img.width,
        "height": img.height,
        "mimeType": "image/png",
        "sizeBytes": len(raw_bytes),
        "dataBase64": base64.b64encode(raw_bytes).decode("ascii"),
    }


def main() -> None:
    if len(sys.argv) < 7:
        print("Usage: python crop_region.py <pdf_path> <page_number> <x0> <y0> <x1> <y1> <out_png_path>")
        sys.exit(1)

    pdf_path = Path(sys.argv[1])
    page_number = int(sys.argv[2])
    bbox = (float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]), float(sys.argv[6]))
    out_path = Path(sys.argv[7])

    info = crop_pdf_region(pdf_path, page_number, bbox, out_path)
    print(json.dumps({k: v for k, v in info.items() if k != "dataBase64"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
