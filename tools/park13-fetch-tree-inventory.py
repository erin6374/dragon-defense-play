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

# Follow only public item references in the university's published StoryMap.
# Inspect map layer provenance before requesting any geographic point records.
STORY = "66a4c61e3df3456fb7b0e4fc0644c1cc"
ITEM_API = "https://www.arcgis.com/sharing/rest/content/items/"
def fetch_json(url):
    with urllib.request.urlopen(url, timeout=20) as response:
        raw = response.read(5 * 1024 * 1024 + 1)
    if len(raw) > 5 * 1024 * 1024:
        raise ValueError("GIS response too large")
    result = json.loads(raw)
    if not isinstance(result, dict) or result.get("error"):
        raise ValueError("Public GIS item unavailable")
    return result

def inspect_story():
    pending = [(STORY, None)]
    seen = set()
    items = []
    layers = []
    errors = []
    def walk(value, key="", trail=""):
        if isinstance(value, dict):
            for k, v in value.items():
                walk(v, k, trail + "/" + k)
        elif isinstance(value, list):
            for n, v in enumerate(value):
                walk(v, key, trail + "/" + str(n))
        elif isinstance(value, str):
            if key.lower() in {"itemid", "webmap", "webmapid", "mapid", "webscene", "websceneid"} and re.fullmatch(r"[0-9a-fA-F]{32}", value):
                pending.append((value.lower(), current))
            elif re.fullmatch(r"https://(?:services[0-9]*|services-eu[0-9]+)\.arcgis\.com/[^?#]+/(?:FeatureServer|MapServer)(?:/[0-9]+)?/?", value, re.I):
                layers.append({"parent": current, "url": value, "path": trail})
    while pending and len(seen) < 12:
        current, parent = pending.pop(0)
        if current in seen:
            continue
        seen.add(current)
        try:
            info = fetch_json(ITEM_API + current + "?f=json")
            items.append({"id": current, "parent": parent, "title": info.get("title"),
                          "type": info.get("type"), "owner": info.get("owner"),
                          "access": info.get("access"), "modified": info.get("modified")})
            if info.get("access") != "public":
                continue
            walk(info.get("url", ""), "url")
            if info.get("type") in {"StoryMap", "Web Map", "Web Scene", "Web Mapping Application", "Experience Builder"}:
                walk(fetch_json(ITEM_API + current + "/data?f=json"))
        except (ValueError, OSError) as exc:
            errors.append({"id": current, "error": str(exc)[:200]})
    report = {"story": STORY, "items": items, "layers": layers, "errors": errors,
              "unvisited": len(pending), "renderApproved": False}
    (OUT / "story-layer-inspection.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("PARK13_TREE_MAP " + json.dumps(report))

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
    print("PARK13_TREE_HEADERS " + json.dumps([{"path": s["path"], "firstRow": s["firstRows"][0] if s["firstRows"] else {}} for s in sheets]))
    print("PARK13_TREE_SOURCE " + json.dumps({**report, "sheets": [
        {"path": s["path"], "rowCount": s["rowCount"], "coordinateHeaderHints": s["coordinateHeaderHints"]}
        for s in sheets]}))
    inspect_story()

if __name__ == "__main__":
    main()
