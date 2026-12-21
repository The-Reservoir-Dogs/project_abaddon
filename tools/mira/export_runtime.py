import argparse
import json
import math
import struct
import sys
from array import array
from collections import defaultdict
from pathlib import Path

parser = argparse.ArgumentParser(
    description="Pack Mira's Blockbench GLB into a single-material runtime GLB.",
    epilog="Export Mira.bbmodel at scale 16 with animations and embedded textures first.",
)
parser.add_argument("input", type=Path, help="untouched GLB exported from Blockbench")
parser.add_argument("output", type=Path, help="new runtime GLB path")
parser.add_argument(
    "--maps",
    type=Path,
    default=Path(__file__).resolve().parents[2] / "assets" / "mira",
    help="directory containing Mira's metallic-roughness and emissive atlases",
)
args = parser.parse_args()
if args.input.resolve() == args.output.resolve():
    parser.error("the input and output must be different files")
file = args.input
b = file.read_bytes()
assert b[:8] == b"glTF\x02\0\0\0"
(length,) = struct.unpack_from("<I", b, 12)
data = json.loads(b[20 : 20 + length])
old_bin = b[28 + length :]
raw = bytearray()
views, accessors = data["bufferViews"], data["accessors"]
old_views, old_accessors = views[:], accessors[:]
views.clear()
accessors.clear()


def put(payload, **meta):
    raw.extend(bytes(-len(raw) % 4))
    start = len(raw)
    raw.extend(payload)
    views.append(dict(buffer=0, byteOffset=start, byteLength=len(payload), **meta))
    return len(views) - 1


def original_view(i):
    v = old_views[i]
    pos = v.get("byteOffset", 0)
    return old_bin[pos : pos + v["byteLength"]]


def copy_accessor(i):
    d = old_accessors[i].copy()
    v = old_views[d["bufferView"]]
    d["bufferView"] = put(
        original_view(d["bufferView"]),
        **{
            k: x
            for k, x in v.items()
            if k not in ["buffer", "byteOffset", "byteLength"]
        },
    )
    accessors.append(d)
    return len(accessors) - 1


def attr(i):
    d = old_accessors[i]
    v = old_views[d["bufferView"]]
    start = v.get("byteOffset", 0) + d.get("byteOffset", 0)
    c = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}[d["componentType"]]
    n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[d["type"]]
    f = struct.Struct("<" + c * n)
    stride = v.get("byteStride", f.size)
    return [f.unpack_from(old_bin, start + i * stride) for i in range(d["count"])]


def new_accessor(rows, c, semantic):
    n = len(rows[0])
    rows_len = len(rows)
    flattened = array(c, (x for row in rows for x in row))
    if sys.byteorder != "little":
        flattened.byteswap()
    target = 34963 if semantic == "indices" else 34962
    d = {
        "bufferView": put(flattened.tobytes(), target=target),
        "componentType": {"H": 5123, "I": 5125, "f": 5126}[c],
        "count": rows_len,
        "type": {1: "SCALAR", 2: "VEC2", 3: "VEC3"}[n],
    }
    if semantic == "POSITION":
        d.update(
            min=[min(col) for col in zip(*rows)], max=[max(col) for col in zip(*rows)]
        )
    accessors.append(d)
    return len(accessors) - 1


def combine(vertices, normals, uvs, indices):
    assert (
        len(vertices) == len(normals)
        and len(vertices) <= len(uvs)
        and len(indices) % 3 == 0
    )
    positions = defaultdict(list)
    for i, p in enumerate(vertices):
        positions[tuple(round(x, 6) for x in p)].append(i)
    smooth = [None] * len(vertices)
    for shared in positions.values():
        ns = sorted({normals[j] for j in shared})
        for j in shared:
            n = normals[j]
            candidates = [m for m in ns if sum(x * y for x, y in zip(n, m)) > 0.72]
            avg = tuple(map(sum, zip(*candidates))) if candidates else n
            q = math.sqrt(sum(x * x for x in avg))
            smooth[j] = tuple(x / q for x in avg) if q else (0, 1, 0)
    return list(zip(vertices, smooth, uvs)), indices


nodes = data["nodes"]
imported = data["meshes"]
groups = []
pruned = set()
for node in nodes:
    gathered = []
    remaining = []
    for i in node.get("children", []):
        child = nodes[i]
        if "mesh" not in child or any(
            k in child
            for k in ["children", "translation", "rotation", "scale", "matrix", "skin"]
        ):
            remaining.append(i)
            continue
        gathered.append(child["mesh"])
        pruned.add(i)
    if gathered:
        assert "mesh" not in node
        node["mesh"] = len(groups)
        groups.append((node.get("name", "Mira"), gathered))
        if remaining:
            node["children"] = remaining
        else:
            node.pop("children")
assert sum(len(parts) for _, parts in groups) == len(imported), (
    len(pruned),
    len(imported),
)
kept = {i: j for j, i in enumerate(k for k in range(len(nodes)) if k not in pruned)}
data["nodes"] = [node for i, node in enumerate(nodes) if i in kept]
for node in data["nodes"]:
    if "children" in node:
        node["children"] = [kept[i] for i in node["children"]]
for scene in data["scenes"]:
    scene["nodes"] = [kept[i] for i in scene["nodes"]]
data["meshes"] = []
for name, meshes in groups:
    out = [[], [], []]
    out_index = []
    known = {}
    for m in meshes:
        (p,) = imported[m]["primitives"]
        use = p["attributes"]
        tuples, idcs = combine(
            attr(use["POSITION"]),
            attr(use["NORMAL"]),
            attr(use["TEXCOORD_0"]),
            attr(p["indices"]),
        )
        for (i,) in idcs:
            v = tuples[i]
            idx = known.get(v)
            if idx is None:
                idx = len(known)
                known[v] = idx
                for col, row in zip(out, v):
                    col.append(row)
            out_index.append((idx,))
    names = ["POSITION", "NORMAL", "TEXCOORD_0"]
    attrs = {k: new_accessor(col, "f", k) for col, k in zip(out, names)}
    data["meshes"].append(
        {
            "name": name,
            "primitives": [
                {
                    "mode": 4,
                    "attributes": attrs,
                    "indices": new_accessor(
                        out_index, "H" if len(known) <= 65536 else "I", "indices"
                    ),
                    "material": 0,
                }
            ],
        }
    )
cache = {}
for a in data["animations"]:
    for c in a["channels"]:
        c["target"]["node"] = kept[c["target"]["node"]]
    for s in a["samplers"]:
        for k in ("input", "output"):
            i = s[k]
            if i not in cache:
                cache[i] = copy_accessor(i)
            s[k] = cache[i]
assert len(data["images"]) == len(data["textures"]) == len(data["samplers"]) == 1
for i in data["images"]:
    i["bufferView"] = put(original_view(i["bufferView"]))
for image in ("mira-metallic-roughness.png", "mira-emissive.png"):
    data["images"].append(
        {
            "mimeType": "image/png",
            "bufferView": put((args.maps / image).read_bytes()),
            "name": image,
        }
    )
    data["textures"].append({"sampler": 0, "source": len(data["images"]) - 1})
data["materials"] = [
    {
        "name": "Mira | PBR",
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "baseColorTexture": {"index": 0},
            "metallicRoughnessTexture": {"index": 1},
            "metallicFactor": 1,
            "roughnessFactor": 1,
        },
        "emissiveTexture": {"index": 2},
        "emissiveFactor": [1, 1, 1],
        "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 1.65}},
    }
]
data.setdefault("extensionsUsed", []).append("KHR_materials_emissive_strength")
data["samplers"][0].update(magFilter=9729, minFilter=9729)
pose_angles = {"Hip": 5, "Shoulder": 77}
for node in data["nodes"]:
    side, _, joint = node.get("name", "").partition(" | ")
    if side in ("L", "R") and joint in pose_angles:
        sign = 1 if side == "L" else -1
        half = math.radians(sign * pose_angles[joint]) * 0.5
        node["rotation"] = [0, 0, math.sin(half), math.cos(half)]
data["buffers"][0]["byteLength"] = len(raw)
raw.extend(bytes(-len(raw) % 4))
enc = json.dumps(data, separators=(",", ":"), allow_nan=False).encode()
enc += b" " * (-len(enc) % 4)
output = (
    struct.pack("<4sII", b"glTF", 2, 28 + len(raw) + len(enc))
    + struct.pack("<I4s", len(enc), b"JSON")
    + enc
    + struct.pack("<I4s", len(raw), b"BIN\0")
    + raw
)
args.output.write_bytes(output)
print(
    f"Packed {len(groups)} animated batches, reduced {len(imported)} separate meshes; {len(b):,} to {len(output):,} bytes"
)
