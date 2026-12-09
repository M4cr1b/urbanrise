"""Extract evidence without resampling photographs or modifying the source PDF.

Requires PyMuPDF==1.26.7. Install into .tools/python and set PYTHONPATH to it.
Usage: python scripts/extract-valuation-source.py SOURCE_PDF OUTPUT_DIRECTORY
"""
import hashlib
import json
import sys
from pathlib import Path
import fitz

source = Path(sys.argv[1]).resolve()
output = Path(sys.argv[2]).resolve()
output.mkdir(parents=True, exist_ok=True)
doc = fitz.open(source)
manifest = {
    "source": source.name,
    "sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
    "pageCount": len(doc),
    "pages": [],
    "images": [],
}
seen = set()
for index, page in enumerate(doc):
    number = index + 1
    manifest["pages"].append({"page": number, "text": page.get_text()})
    page.get_pixmap(matrix=fitz.Matrix(1.25, 1.25), alpha=False).save(output / f"page-{number:02d}.png")
    for image in page.get_images(full=True):
        xref = image[0]
        if xref in seen:
            continue
        seen.add(xref)
        extracted = doc.extract_image(xref)
        name = f"page-{number:02d}-image-{xref}.{extracted['ext']}"
        data = extracted["image"]
        (output / name).write_bytes(data)
        manifest["images"].append({"file": name, "page": number, "width": extracted["width"], "height": extracted["height"], "sha256": hashlib.sha256(data).hexdigest()})
(output / "extraction.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({key: value for key, value in manifest.items() if key != "pages"}, indent=2))
