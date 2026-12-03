"""Build the browser derivative from the pinned private ZIP and placement export."""

import argparse
import hashlib
import json
import struct
from pathlib import Path
from zipfile import ZipFile


ARCHIVE_SHA = "7761935446eff76c44d71bf146512666dbd18290632e52e8a5af73e1dce1170a"
PLACEMENTS_SHA = "88093bf67e7a91a7ca2d0f9ccab10bf3334e7740fd9b3914623b656155167413"
SOURCE_COMMIT = "f34875e7f1f788b704ab1d8f5caabe47fa0f5121"
EVIDENCE_COMMIT = "37ad06340521899a3d7adcd2ec79cf53a6fa5b52"
ASSET_COMMIT = "a88645becbc07b101c762775f0916c7483fd53c4"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def checked(data, expected, label):
    if sha(data) != expected:
        raise ValueError(f"SHA-256 mismatch: {label}")
    return data


def pad(data, byte=b"\0"):
    return data + byte * (-len(data) % 4)


def repack_glb(raw, textures):
    """Share byte-identical images across GLBs without changing mesh or material data."""
    magic, version, size, json_size, json_type = struct.unpack_from("<4sIIII", raw)
    bin_size, bin_type = struct.unpack_from("<I4s", raw, 20 + json_size)
    if (magic, version, size, json_type, bin_type) != (b"glTF", 2, len(raw), 0x4E4F534A, b"BIN\0"):
        raise ValueError("Unexpected GLB container")
    doc = json.loads(raw[20:20 + json_size])
    source = raw[28 + json_size:]
    if len(source) != bin_size or len(doc["buffers"]) != 1:
        raise ValueError("Unexpected GLB binary layout")
    if set(doc.get("extensionsUsed", [])) - {"KHR_texture_transform"}:
        raise ValueError("Unexpected GLB extension")

    views = doc["bufferViews"]

    def read_view(index):
        view = views[index]
        start = view.get("byteOffset", 0)
        return source[start:start + view["byteLength"]]

    image_views = set()
    for image in doc.get("images", []):
        view_index = image.pop("bufferView")
        image_views.add(view_index)
        if image.pop("mimeType") != "image/png":
            raise ValueError("Unexpected image format")
        png = read_view(view_index)
        name = sha(png) + ".png"
        textures.setdefault(name, png)
        image["uri"] = "../textures/" + name

    binary = bytearray()
    remap = {}
    packed_views = []
    for old_index, view in enumerate(views):
        if old_index in image_views:
            continue
        remap[old_index] = len(packed_views)
        packed_views.append({**view, "byteOffset": len(binary)})
        binary.extend(pad(read_view(old_index)))
    doc["bufferViews"] = packed_views
    for accessor in doc["accessors"]:
        if "bufferView" in accessor:
            accessor["bufferView"] = remap[accessor["bufferView"]]
        if "sparse" in accessor:
            for part in accessor["sparse"].values():
                if isinstance(part, dict):
                    part["bufferView"] = remap[part["bufferView"]]
    doc["buffers"][0]["byteLength"] = len(binary)
    metadata = pad(json.dumps(doc, separators=(",", ":")).encode(), b" ")
    return (struct.pack("<4sIIII", b"glTF", 2, 28 + len(metadata) + len(binary), len(metadata), 0x4E4F534A)
            + metadata + struct.pack("<I4s", len(binary), b"BIN\0") + binary)


def build(archive_path, placement_path, output, verify):
    checked(archive_path.read_bytes(), ARCHIVE_SHA, archive_path)
    source = json.loads(checked(placement_path.read_bytes(), PLACEMENTS_SHA, placement_path))
    records = source["records"]
    assets = {record["asset"]: record["lods"] for record in records}
    if (len(records), len(assets), len(source["sites"])) != (25, 14, 5):
        raise ValueError("Unexpected T04.4 intake")
    textures, outputs, models = {}, {}, {}
    with ZipFile(archive_path) as archive:
        producer_manifest = next(name for name in archive.namelist() if name.endswith("asset-manifest.json"))
        producer = {asset["asset_id"]: asset["lods"]
                    for asset in json.loads(archive.read(producer_manifest))["assets"]}
        for asset, levels in sorted(assets.items()):
            models[asset] = []
            for tier, lod in enumerate(levels):
                source_path = lod["file"]
                name = Path(source_path).name
                entries = [entry for entry in archive.namelist()
                           if entry == source_path or entry.endswith("/" + source_path)]
                if len(entries) != 1:
                    raise ValueError(f"Missing or ambiguous asset: {source_path}")
                raw = checked(archive.read(entries[0]), lod["sha256"], source_path)
                path = "models/" + name
                derivative = repack_glb(raw, textures)
                outputs[path] = derivative
                models[asset].append({"file": path, "distance": lod["distance"],
                                      "triangles": lod["triangles"], "sourceSha256": lod["sha256"],
                                      "sourceBounds": producer[asset][f"LOD{tier}"]["boundsMetersYUp"],
                                      "sha256": sha(derivative)})
    if sum(map(len, models.values())) != 42:
        raise ValueError("Unexpected number of T04.4 GLBs")
    outputs.update({"textures/" + name: data for name, data in textures.items()})
    manifest = {
        "source": {"commit": SOURCE_COMMIT, "evidence": EVIDENCE_COMMIT, "assetCommit": ASSET_COMMIT,
                   "archiveSha256": ARCHIVE_SHA, "placementSha256": PLACEMENTS_SHA},
        "coordinateSpace": "viewer",
        "pavement": source["pavement"],
        "sites": {name: {"owner": site["owner"]} for name, site in source["sites"].items()},
        "models": models,
        "records": [{key: value for key, value in record.items() if key != "lods"} for record in records],
    }
    outputs["placements.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    for name, data in outputs.items():
        path = output / name
        if verify:
            actual = path.read_text(encoding="utf-8").encode() if name == "placements.json" else path.read_bytes()
            checked(actual, sha(data), path)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    print(f"{len(records)} placements, {len(assets)} assets, {sum(map(len, models.values()))} GLBs, "
          f"{len(textures)} shared textures, {sum(map(len, outputs.values())):,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("placements", type=Path)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    build(args.archive, args.placements, Path(__file__).resolve().parents[1] / "assets/models/t044", args.verify)
