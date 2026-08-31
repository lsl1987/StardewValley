#!/usr/bin/env python3
"""将 ImageGen 生成的 1024x1024 PNG 裁到不透明主体、最近邻缩放到 32x32，
转 base64，并生成 js/data/tiles.js（语义 id 映射）。"""
import os, base64, glob, io, json
from PIL import Image

SRC = os.path.dirname(os.path.abspath(__file__)) + "/../assets/tiles"
OUT = os.path.dirname(os.path.abspath(__file__)) + "/../js/data/tiles.js"
TARGET = 32

import re

# 生成顺序固定，用文件时间戳(去日期) -> 语义 id 精确映射
TS_MAP = {
    "07-30-11": "bld_farmhouse",
    "07-30-44": "terr_dirt",
    "07-31-02": "terr_grass",
    "07-31-21": "tree_oak",
    "07-32-01": "terr_grass_flower_y",
    "07-32-21": "terr_grass_flower_w",
    "07-32-51": "terr_path_h",
    "07-33-17": "terr_path_v",
    "07-33-49": "terr_path_corner",
    "07-34-23": "terr_water",
    "07-34-56": "bld_greenhouse",
    "07-35-27": "bld_barn",
    "07-35-58": "bld_coop",
    "07-36-32": "bld_silo",
    "07-37-04": "bld_shed",
    "07-37-33": "bld_stable",
    "07-38-09": "bld_well",
    "07-38-41": "bld_cabin",
    "07-39-15": "tree_maple",
    "07-39-46": "tree_pine",
    "07-40-08": "crop_pepper",
    "07-40-28": "crop_eggplant",
    "07-40-50": "crop_corn",
    "07-41-07": "crop_grape",
    "07-41-34": "crop_sunflower",
    "07-41-51": "crop_cauliflower",
    "07-42-10": "crop_parsnip",
    "07-42-28": "crop_potato",
    "07-42-48": "crop_tomato",
    "07-43-03": "crop_blueberry",
    "07-43-17": "crop_wheat",
    "07-43-47": "tree_bush",
    "07-44-05": "obj_scarecrow",
    "07-44-34": "obj_sprinkler",
    "07-44-50": "obj_fence",
    "07-45-13": "deco_weeds",
    "07-45-32": "deco_cliff",
    "07-45-52": "deco_stone",
    "07-46-17": "deco_stump",
    "07-46-51": "deco_mushroom",
    "07-47-07": "deco_grass_tuft",
    "08-16-18": "bld_shippingbin",
    "08-17-15": "bld_petbowl",
    "08-17-33": "bld_slimehutch",
    "08-19-21": "bld_fishpond",
    "08-20-01": "bld_tractorstable",
}

def ts_of(fn):
    m = re.search(r"T(\d{2}-\d{2}-\d{2})\.png$", os.path.basename(fn))
    return m.group(1) if m else None

def process(path):
    im = Image.open(path).convert("RGBA")
    # 找不透明 bbox
    alpha = im.split()[3]
    bbox = alpha.getbbox()
    if bbox:
        # 裁到 bbox，加 1px padding 防止边缘裁切
        l, t, r, b = bbox
        l = max(0, l - 1); t = max(0, t - 1)
        r = min(im.width, r + 1); b = min(im.height, b + 1)
        im = im.crop((l, t, r, b))
    im = im.resize((TARGET, TARGET), Image.NEAREST)
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")

def main():
    files = sorted(glob.glob(SRC + "/*.png"))
    entries = {}
    misses = []
    for f in files:
        ts = ts_of(f)
        key = TS_MAP.get(ts) if ts else None
        if key is None:
            misses.append((f, ts or "no-ts")); continue
        entries[key] = process(f)
    # 写出 tiles.js
    lines = []
    lines.append("/* data/tiles.js — AI 生成的 stylized sprite 资产（32x32，最近邻缩放，base64 内嵌）")
    lines.append(" * 由 tools/build_tiles.py 从 assets/tiles/*.png 生成。可移植、零外部依赖、离线可用。")
    lines.append(" * 查询：SDV.tiles.get(id) -> { dataUrl, w, h }；缺失则 farm.js 走色块+emoji 兜底。")
    lines.append(" */")
    lines.append("(function (root) {")
    lines.append("  const SDV = (root.SDV = root.SDV || {});")
    lines.append("  const T = {")
    for i, (k, v) in enumerate(entries.items()):
        comma = "," if i < len(entries) - 1 else ""
        lines.append(f'    "{k}": {{ dataUrl: "data:image/png;base64,{v}", w: 32, h: 32 }}{comma}')
    lines.append("  };")
    lines.append("  SDV.tiles = {")
    lines.append("    get(id) { return T[id] || null; },")
    lines.append("    has(id) { return !!T[id]; },")
    lines.append("    get size() { return Object.keys(T).length; },")
    lines.append("  };")
    lines.append("})(typeof window !== 'undefined' ? window : globalThis);")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    print(f"生成 {OUT}: {len(entries)} 个 sprite")
    if misses:
        print("未匹配:", misses)

if __name__ == "__main__":
    main()
