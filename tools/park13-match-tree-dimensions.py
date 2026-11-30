"""Offline cross-source dimension matching; no placement or unit assumptions."""
import hashlib
import io
import json
from collections import defaultdict, Counter
from decimal import Decimal, InvalidOperation
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
KEY = ("tree_name_", "tree_canop", "spread_can", "dbh_1", "dbh_2", "dbh_3", "Final_DBH", "Species")
HEIGHT = "Total Height (ft)"

def read_rows(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        if sum(i.file_size for i in z.infolist()) > 100 * 1024 * 1024:
            raise ValueError("Workbook too large")
        strings = []
        if "xl/sharedStrings.xml" in z.namelist():
            strings = ["".join(t.text or "" for t in si.findall(".//s:t", NS))
                       for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("s:si", NS)]
        root = ET.fromstring(z.read("xl/worksheets/sheet2.xml"))
        rows = []
        for row in root.findall(".//s:sheetData/s:row", NS):
            values = {}
            for c in row.findall("s:c", NS):
                v = c.find("s:v", NS)
                value = v.text if v is not None else None
                if c.get("t") == "s" and value is not None:
                    value = strings[int(value)]
                elif c.get("t") == "inlineStr":
                    value = "".join(t.text or "" for t in c.findall(".//s:t", NS))
                col = re.match(r"^[A-Z]+", c.get("r", ""))
                if col and value is not None:
                    values[col.group()] = value
            rows.append((row.get("r"), values))
        headers = rows[0][1]
        if not set((*KEY, HEIGHT)).issubset(headers.values()):
            raise ValueError("Expected verified inventory headers missing")
        return [(number, {headers[c]:v for c,v in row.items() if c in headers}) for number,row in rows[1:]]

def decimal(value):
    try:
        n = Decimal(str(value))
        return n if n.is_finite() else None
    except (InvalidOperation, ValueError):
        return None

def identity(record):
    # Exact normalized text + all six matching numeric measurements.
    # Never infer an FID-to-workbook-ID correspondence or use nearest match.
    values = []
    for name in KEY:
        v = record.get(name)
        if name in ("tree_name_", "Species"):
            if not isinstance(v, str) or not v.strip():
                return None
            values.append(" ".join(v.casefold().split()))
        else:
            n = decimal(v)
            if n is None:
                return None
            values.append(n)
    return tuple(values)

def match(rows, features):
    sheet = defaultdict(list)
    for number, row in rows:
        key = identity(row)
        if key is not None:
            sheet[key].append((number,row))
    feature_keys = Counter(identity(f.get("properties",{})) for f in features)
    matched, held = [], []
    for f in features:
        ident = f["id"]
        key = identity(f.get("properties",{}))
        options = sheet.get(key,[])
        if key is None:
            reason = "missing-identity-fields"
        elif len(options) != 1 or feature_keys[key] != 1:
            reason = "ambiguous-exact-match" if options else "no-exact-match"
        else:
            number, row = options[0]
            height = decimal(row.get(HEIGHT))
            if height is None or not Decimal("0") < height <= Decimal("200"):
                reason = "missing-or-invalid-height"
            else:
                matched.append({"id":ident,"worksheetRow":number,"heightFt":float(height),
                                "heightM":float(height*Decimal("0.3048")),
                                "matchMethod":"unique exact shared measurement tuple"})
                continue
        held.append({"id":ident,"reason":reason})
    return {"matched":matched,"held":held,"renderApproved":False}

def representation_review(rows, features, exact):
    """Diagnostic only: do not assign height or promote any new record.
    Compare all six numeric fields at a strict absolute tolerance of 1e-9,
    with both names unchanged. Also count unique exact leave-one-field-out
    matches so actual source differences can be investigated separately.
    """
    epsilon = Decimal("0.000000001")
    keyed_rows = [(number,identity(row)) for number,row in rows]
    keyed_rows = [(number,key) for number,key in keyed_rows if key is not None]
    keys = [(f["id"],identity(f.get("properties",{}))) for f in features]
    exact_ids = {p["id"] for p in exact["matched"]}
    exact_rows = {p["worksheetRow"] for p in exact["matched"]}
    def close(a,b):
        return a is not None and b is not None and a[0]==b[0] and a[-1]==b[-1] and all(abs(x-y)<=epsilon for x,y in zip(a[1:-1],b[1:-1]))
    # Account for all source points, including already matched exact points.
    # A candidate must have precisely one matching worksheet row, and that
    # worksheet row must have precisely one point within tolerance.
    by_row = defaultdict(list)
    by_point = defaultdict(list)
    for ident,key in keys:
        for number,sheet_key in keyed_rows:
            if close(key,sheet_key):
                by_row[number].append(ident)
                by_point[ident].append((number,sheet_key))
    representation = []
    ambiguous = 0
    mismatch_counts = Counter()
    for ident,key in keys:
        if ident in exact_ids or key is None:
            continue
        options = by_point[ident]
        if len(options)==1:
            number,sheet_key = options[0]
            if len(by_row[number])==1 and number not in exact_rows:
                delta=max(abs(x-y) for x,y in zip(key[1:-1],sheet_key[1:-1]))
                representation.append({"id":ident,"worksheetRow":number,"maxNumericDifference":str(delta),"status":"review-only"})
            else:
                ambiguous+=1
        elif options:
            ambiguous+=1
        # This analysis never joins a record. It only identifies which
        # single fields could explain failures under the original test.
        for i,name in enumerate(KEY):
            options = [number for number,sheet_key in keyed_rows if key[:i]+key[i+1:]==sheet_key[:i]+sheet_key[i+1:] and key[i]!=sheet_key[i]]
            if len(options)==1:
                mismatch_counts[name]+=1
    return {"representationOnly":representation,"ambiguousRepresentationCount":ambiguous,
            "uniqueLeaveOneFieldOutCounts":dict(mismatch_counts),
            "absoluteTolerance":str(epsilon),"renderApproved":False}

def self_test():
    record = dict(zip(KEY, ["Tree", "10", "12", "3", "0", "0", "3", "Species"]))
    feat = lambda i,p: {"id":str(i),"properties":p}
    row = {**record,HEIGHT:"20"}
    assert match([("2",row)],[feat(1,record)])["matched"][0]["heightM"] == 6.096
    assert match([("2",row),("3",row)],[feat(1,record)])["held"][0]["reason"]=="ambiguous-exact-match"
    assert len(match([("2",row)],[feat(1,record),feat(2,record)])["held"])==2
    assert match([("2",row)],[feat(1,{**record,"dbh_1":"4"})])["held"][0]["reason"]=="no-exact-match"
    assert match([("2",{**row,HEIGHT:"NaN"})],[feat(1,record)])["held"][0]["reason"]=="missing-or-invalid-height"
    assert match([("2",row)],[feat(1,{**record,"dbh_2":None})])["held"][0]["reason"]=="missing-identity-fields"
    assert match([("2",row)],[feat(1,{**record,"tree_canop":10.0})])["matched"]
    # Representation noise is distinguished from a changed measurement.
    noisy={**record,"tree_canop":"10.000000000000002"}
    changed={**record,"tree_canop":"10.01"}
    a=representation_review([("2",row)],[feat(1,noisy)],match([("2",row)],[feat(1,noisy)]))
    assert len(a["representationOnly"])==1 and a["renderApproved"] is False
    b=representation_review([("2",row)],[feat(1,changed)],match([("2",row)],[feat(1,changed)]))
    assert not b["representationOnly"] and b["uniqueLeaveOneFieldOutCounts"]["tree_canop"]==1
    c=representation_review([("2",row)],[feat(1,record),feat(2,noisy)],match([("2",row)],[feat(1,record),feat(2,noisy)]))
    assert not c["representationOnly"] and c["ambiguousRepresentationCount"]==1
    d=representation_review([("2",row),("3",{**row,"tree_canop":"10.000000000000003"})],[feat(1,noisy)],match([("2",row),("3",{**row,"tree_canop":"10.000000000000003"})],[feat(1,noisy)]))
    assert not d["representationOnly"] and d["ambiguousRepresentationCount"]==1
    print("PARK13_DIMENSION_MATCH_SELF_TEST 11 passed")

def main(folder):
    source = (folder/"Main_TreeInventory_2025.xlsx").read_bytes()
    geographic = (folder/"campus-tree-points.geojson").read_bytes()
    workbook_meta = json.loads((folder/"inventory-inspection.json").read_text())
    point_meta = json.loads((folder/"campus-tree-point-provenance.json").read_text())
    for raw, meta in ((source,workbook_meta),(geographic,point_meta)):
        if hashlib.sha256(raw).hexdigest()!=meta["sha256"]:
            raise ValueError("Source hash mismatch")
    features = json.loads(geographic)["features"]
    rows = read_rows(source)
    result = match(rows,features)
    diagnostic = representation_review(rows,features,result)
    review = json.loads((folder/"campus-tree-placement-review.json").read_text())
    candidates = {p["id"] for p in review["result"]["candidates"]}
    summary = {"workbookHash":workbook_meta["sha256"],"pointHash":point_meta["sha256"],
               "workbookRows":len(rows),"pointCount":len(features),"matchedHeights":len(result["matched"]),
               "candidateHeights":sum(p["id"] in candidates for p in result["matched"]),
               "held":len(result["held"]),"heldReasons":dict(Counter(p["reason"] for p in result["held"])),
               "heightUnit":"feet from exact workbook heading; converted to metres",
               "canopyAndDbhUnits":"unconfirmed","renderApproved":False}
    (folder/"campus-tree-dimension-review.json").write_text(json.dumps({"summary":summary,**result},indent=2))
    print("PARK13_DIMENSION_MATCH "+json.dumps(summary))
    diagnostic_summary={"strictRepresentationCandidates":len(diagnostic["representationOnly"]),
                        "candidateLocationRepresentationCount":sum(p["id"] in candidates for p in diagnostic["representationOnly"]),
                        "ambiguousRepresentationCount":diagnostic["ambiguousRepresentationCount"],
                        "uniqueLeaveOneFieldOutCounts":diagnostic["uniqueLeaveOneFieldOutCounts"],
                        "absoluteTolerance":diagnostic["absoluteTolerance"],
                        "renderApproved":False}
    (folder/"campus-tree-dimension-diagnostic.json").write_text(json.dumps({"summary":diagnostic_summary,**diagnostic},indent=2))
    print("PARK13_DIMENSION_DIAGNOSTIC "+json.dumps(diagnostic_summary))

if __name__=="__main__":
    self_test()
    if len(sys.argv)>1:
        main(Path(sys.argv[1]))
