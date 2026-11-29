"""Read-only, bounded retrieval of the university's public 2025 inventory.
No source point is approved for rendering by this tool.
"""
import hashlib
import io
import json
from pathlib import Path
import re
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

URL = "https://sustainability.temple.edu/sites/sustainability/files/images/Main_TreeInventory_2025.xlsx"
LIMIT = 20 * 1024 * 1024
NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
OUT = Path("park13-tree-source-output")

def inspect_workbook(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        if sum(i.file_size for i in z.infolist()) > 100 * 1024 * 1024:
            raise ValueError("Workbook decompressed size exceeds limit")
        strings = []
        if "xl/sharedStrings.xml" in z.namelist():
            strings = ["".join(t.text or "" for t in si.findall(".//s:t", NS))
                       for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("s:si", NS)]
        sheets = []
        for name in sorted(n for n in z.namelist() if re.fullmatch(r"xl/worksheets/sheet[0-9]+\.xml", n)):
            root = ET.fromstring(z.read(name))
            rows = root.findall(".//s:sheetData/s:row", NS)
            first = []
            for row in rows[:8]:
                cells = {}
                for c in row.findall("s:c", NS):
                    v = c.find("s:v", NS)
                    value = v.text if v is not None else ""
                    if c.get("t") == "s" and value:
                        value = strings[int(value)]
                    elif c.get("t") == "inlineStr":
                        value = "".join(t.text or "" for t in c.findall(".//s:t", NS))
                    if value:
                        cells[c.get("r", "")] = value
                first.append(cells)
            # Inspect column headings only, not publish arbitrary workbook rows.
            # Keep actual sample rows in artifact, not job log.
            sheets.append({"path": name, "rowCount": len(rows), "firstRows": first,
                           "coordinateHeaderHints": [
                               {"cell": cell, "value": val} for row in first[:3] for cell, val in row.items()
                               if re.search(r"latitude|longitude|easting|northing|coordinate|^lat$|^lon$|^long$|^x$|^y$", val, re.I)]})
        return sheets

def main():
    OUT.mkdir(exist_ok=True)
    req = urllib.request.Request(URL, headers={"User-Agent": "TechFreire-Park13-reference-audit/1.0"})
    with urllib.request.urlopen(req, timeout=30) as response:
        if not response.geturl().startswith("https://"):
            raise ValueError("Unexpected non-HTTPS redirect")
        raw = response.read(LIMIT + 1)
    if len(raw) > LIMIT or not raw.startswith(b"PK"):
        raise ValueError("Expected bounded XLSX archive")
    sheets = inspect_workbook(raw)
    report = {"source": URL, "inventoryYear": 2025, "sha256": hashlib.sha256(raw).hexdigest(),
              "bytes": len(raw), "sheets": sheets, "renderApproved": False}
    (OUT / "Main_TreeInventory_2025.xlsx").write_bytes(raw)
    (OUT / "inventory-inspection.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("PARK13_TREE_SOURCE " + json.dumps({**report, "sheets": [
        {"path": s["path"], "rowCount": s["rowCount"], "coordinateHeaderHints": s["coordinateHeaderHints"]}
        for s in sheets]}))

if __name__ == "__main__":
    main()
