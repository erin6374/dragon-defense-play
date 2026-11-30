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

# Exact public layer identified through CP73's official StoryMap traversal.
# Limit acquisition to the southern expansion/campus review rectangle.
TREE_LAYER = "https://services.arcgis.com/6fiE7QkLWSPMd0N5/arcgis/rest/services/trees_data_2025/FeatureServer/0"
TREE_ITEM = "30844aba4e1d45f5ac64393210768838"
def acquire_campus_points():
    from urllib.parse import urlencode
    from math import isfinite
    manifest = json.loads(Path("broad-street/park13-integration/park13-southern-20261127.json").read_text())
    origin = manifest["origin"]
    # Same affine coefficients fitted and verified by CP70's 176 controls.
    X = (-13799.35028401593, -109590.32730697589)
    Z = (-84267.60962397687, 17946.104333528518)
    det = X[0]*Z[1]-X[1]*Z[0]
    def lonlat(x, z):
        return (origin["lon"]+(Z[1]*x-X[1]*z)/det,
                origin["lat"]+(X[0]*z-Z[0]*x)/det)
    bounds = {"minX": 4, "maxX": 377, "minZ": -201, "maxZ": -40}
    corners = [lonlat(x,z) for x in (4,377) for z in (-201,-40)]
    envelope = {"xmin":min(p[0] for p in corners), "ymin":min(p[1] for p in corners),
                "xmax":max(p[0] for p in corners), "ymax":max(p[1] for p in corners),
                "spatialReference":{"wkid":4326}}
    item = fetch_json(ITEM_API + TREE_ITEM + "?f=json")
    if item.get("access") != "public" or item.get("url","").rstrip("/") != TREE_LAYER.rsplit("/",1)[0]:
        raise ValueError("Official item provenance changed")
    meta = fetch_json(TREE_LAYER + "?f=json")
    if meta.get("geometryType") != "esriGeometryPoint":
        raise ValueError("Expected tree point layer")
    oid = meta.get("objectIdField") or next((f["name"] for f in meta["fields"] if f["type"] == "esriFieldTypeOID"),None)
    if not oid:
        raise ValueError("No stable object ID")
    # Keep attributes related to tree identity and dimensions; do not infer units.
    fields = [oid] + [f["name"] for f in meta["fields"]
                      if f["name"] != oid and re.search(r"species|genus|family|tree_name|what_type|height|canop|spread|dbh|^in$",f["name"]+" "+f.get("alias",""),re.I)]
    def query(params):
        return fetch_json(TREE_LAYER + "/query?" + urlencode(params))
    ids = query({"f":"json","where":"1=1","geometry":json.dumps(envelope,separators=(",",":")),
                 "geometryType":"esriGeometryEnvelope","inSR":4326,"spatialRel":"esriSpatialRelIntersects",
                 "returnIdsOnly":"true"}).get("objectIds")
    if not isinstance(ids,list) or len(ids)>3000 or len(set(ids))!=len(ids):
        raise ValueError("Unexpected ID inventory")
    points, outside, seen = [], [], set()
    for start in range(0,len(ids),100):
        batch = ids[start:start+100]
        result = query({"f":"geojson","objectIds":",".join(map(str,batch)),
                        "outFields":",".join(fields),"outSR":4326,"returnGeometry":"true"})
        if result.get("type")!="FeatureCollection" or result.get("exceededTransferLimit"):
            raise ValueError("Incomplete geographic response")
        for f in result["features"]:
            p=f.get("geometry") or {}
            if p.get("type")!="Point" or len(p.get("coordinates",[]))<2:
                raise ValueError("Invalid source geometry")
            lon,lat=p["coordinates"][:2]
            if not all(isfinite(v) for v in (lon,lat)) or not (-180<=lon<=180 and -90<=lat<=90):
                raise ValueError("Invalid WGS84 point")
            attrs=f.get("properties",{})
            ident=attrs.get(oid,f.get("id"))
            if ident not in batch or ident in seen:
                raise ValueError("Invalid/duplicate object ID")
            seen.add(ident)
            u,v=lon-origin["lon"],lat-origin["lat"]
            x,z=X[0]*u+X[1]*v,Z[0]*u+Z[1]*v
            entry={"type":"Feature","id":str(ident),"geometry":{"type":"Point","coordinates":[lon,lat]},"properties":attrs}
            if bounds["minX"]<=x<=bounds["maxX"] and bounds["minZ"]<=z<=bounds["maxZ"]:
                points.append(entry)
            else:
                outside.append(entry)
    if seen!=set(ids):
        raise ValueError("Source query returned incomplete inventory")
    points.sort(key=lambda p:p["id"])
    collection={"type":"FeatureCollection","features":points}
    raw=json.dumps(collection,separators=(",",":"),sort_keys=True).encode()
    (OUT/"campus-tree-points.geojson").write_bytes(raw)
    report={"source":TREE_LAYER,"item":TREE_ITEM,"inventoryYear":2025,"itemModified":item.get("modified"),
            "sourceFields":[f for f in meta["fields"] if f["name"] in fields],
            "rightsMetadata":{"itemLicenseInfo":item.get("licenseInfo"),"itemAccessInformation":item.get("accessInformation"),
                              "layerCopyrightText":meta.get("copyrightText")},
            "bounds":bounds,"envelopeCount":len(ids),"inScope":len(points),"outside":len(outside),
            "sha256":hashlib.sha256(raw).hexdigest(),"renderApproved":False}
    (OUT/"campus-tree-point-provenance.json").write_text(json.dumps(report,indent=2))
    print("PARK13_TREE_POINTS "+json.dumps(report))
    # Machine-readable scoped evidence in job logs as well as the artifact.
    for p in points:
        print("PARK13_TREE_POINT "+json.dumps(p,separators=(",",":")))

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
    acquire_campus_points()

if __name__ == "__main__":
    main()
