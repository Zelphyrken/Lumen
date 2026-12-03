"""Read the user-supplied course PDF; extracted pages stay outside version control."""
import argparse
import hashlib
import json
from pathlib import Path
from pypdf import PdfReader

parser = argparse.ArgumentParser()
parser.add_argument("pdf", type=Path)
args = parser.parse_args()
source = args.pdf.resolve(strict=True)
target = Path(__file__).resolve().parent.parent / "test-results" / "course-source"
target.mkdir(parents=True, exist_ok=True)
reader = PdfReader(source)
labels = reader.page_labels
pages = [{"page": index + 1, "label": labels[index], "text": page.extract_text(extraction_mode="layout")} for index, page in enumerate(reader.pages)]
(target / "pages.json").write_text(json.dumps(pages, ensure_ascii=False, indent=2), encoding="utf-8")
for item in pages:
    if 214 <= item["page"] <= 216 or 238 <= item["page"] <= 249 or 255 <= item["page"] <= 288:
        (target / f"page-{item['page']}.txt").write_text(item["text"], encoding="utf-8")
report = {"path": str(source), "bytes": source.stat().st_size, "sha256": hashlib.file_digest(source.open("rb"), "sha256").hexdigest(), "pages": len(pages), "metadata": {str(key): str(value) for key, value in (reader.metadata or {}).items()}}
(target / "metadata.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(report, ensure_ascii=False))
