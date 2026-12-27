#!/usr/bin/env python3
"""Generate HarborHome's 48 maintenance-scene pictures and the 24-asset
catalog sample. Original procedural illustrations (no people, no real
property, no third-party imagery), released CC0-1.0 with the App.
Static page pictures land in gui/public/photos/ (outside the asset-bundle
cap); the first 24 are copied to assets/ as the tool-readable catalog sample.
"""
import hashlib, json, os, shutil
from PIL import Image, ImageDraw

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATS = [
    ("plumbing", (37, 99, 168), "sink and pipes"),
    ("electrical", (217, 164, 32), "outlet and wiring"),
    ("hvac", (72, 149, 239), "vent and thermostat"),
    ("appliance", (120, 130, 145), "appliance front"),
    ("general", (96, 140, 96), "door and window"),
    ("locksmith", (150, 110, 60), "lock and key"),
    ("pest", (110, 160, 70), "baseboard and trap"),
    ("painting", (190, 110, 140), "wall and roller"),
    ("flooring", (160, 120, 80), "floor planks"),
    ("property", (60, 120, 140), "building exterior"),
]
W, H = 640, 400

def scene(cat, colour, label, variant):
    img = Image.new("RGB", (W, H), (238, 242, 245))
    d = ImageDraw.Draw(img)
    # wall and floor
    d.rectangle([0, 0, W, 300], fill=(226, 232, 238))
    d.rectangle([0, 300, W, H], fill=(196, 178, 156))
    for x in range(0, W, 80):
        d.line([x, 300, x - 40, H], fill=(178, 158, 134), width=3)
    cx, cy = 200 + variant * 55, 185
    r, g, b = colour
    dark = (max(r - 45, 0), max(g - 45, 0), max(b - 45, 0))
    if cat in ("plumbing", "appliance"):
        d.rounded_rectangle([cx - 110, cy - 70, cx + 110, cy + 115], 14, fill=(250, 250, 250), outline=dark, width=5)
        d.ellipse([cx - 62, cy - 38, cx + 62, cy + 62], outline=colour, width=10)
        d.rectangle([cx - 14, cy - 118, cx + 14, cy - 62], fill=colour)
        d.arc([cx - 70, cy - 150, cx + 70, cy - 40], 180, 360, fill=dark, width=9)
        for i in range(3):
            x = cx - 30 + i * 30
            d.line([x, cy - 55, x, cy - 18], fill=(90, 160, 220), width=5)
    elif cat == "electrical":
        d.rounded_rectangle([cx - 70, cy - 95, cx + 70, cy + 95], 16, fill=(250, 248, 235), outline=dark, width=5)
        for dy in (-45, 35):
            d.rectangle([cx - 26, cy + dy - 22, cx - 8, cy + dy + 8], fill=dark)
            d.rectangle([cx + 8, cy + dy - 22, cx + 26, cy + dy + 8], fill=dark)
            d.ellipse([cx - 7, cy + dy + 16, cx + 7, cy + dy + 30], fill=dark)
        d.line([cx + 90, cy - 110, cx + 55, cy - 10, cx + 95, cy - 10, cx + 45, cy + 95], fill=colour, width=12, joint="curve")
    elif cat == "hvac":
        d.rounded_rectangle([cx - 150, cy - 90, cx + 150, cy + 40], 14, fill=(250, 250, 250), outline=dark, width=5)
        for i in range(5):
            y = cy - 62 + i * 22
            d.line([cx - 125, y, cx + 125, y], fill=colour, width=8)
        d.ellipse([cx + 60, cy + 58, cx + 140, cy + 138], fill=(250, 250, 250), outline=dark, width=5)
        d.line([cx + 100, cy + 98, cx + 124, cy + 76], fill=colour, width=7)
    elif cat == "locksmith":
        d.rounded_rectangle([cx - 65, cy - 20, cx + 65, cy + 105], 14, fill=colour, outline=dark, width=5)
        d.arc([cx - 48, cy - 105, cx + 48, cy + 25], 180, 360, fill=dark, width=16)
        d.ellipse([cx - 16, cy + 22, cx + 16, cy + 54], fill=(250, 250, 250))
        d.rectangle([cx - 7, cy + 42, cx + 7, cy + 78], fill=(250, 250, 250))
        d.ellipse([cx + 105, cy - 60, cx + 165, cy], outline=dark, width=11)
        d.line([cx + 135, cy, cx + 135, cy + 105], fill=dark, width=11)
        d.line([cx + 135, cy + 70, cx + 172, cy + 70], fill=dark, width=11)
        d.line([cx + 135, cy + 102, cx + 165, cy + 102], fill=dark, width=11)
    elif cat == "painting":
        d.rectangle([cx - 150, cy - 120, cx + 60, cy + 120], fill=(250, 250, 250), outline=dark, width=4)
        d.rectangle([cx - 150, cy - 120, cx - 20, cy + 120], fill=colour)
        d.rounded_rectangle([cx + 55, cy - 115, cx + 150, cy - 45], 10, fill=colour, outline=dark, width=4)
        d.line([cx + 102, cy - 45, cx + 102, cy + 30], fill=dark, width=9)
        d.rounded_rectangle([cx + 88, cy + 30, cx + 116, cy + 125], 10, fill=dark)
    elif cat == "flooring":
        for i in range(6):
            y = 120 + i * 42
            shade = tuple(min(255, c + i * 9) for c in colour)
            d.rectangle([60, y, W - 60, y + 38], fill=shade, outline=dark, width=3)
            d.line([150 + (i % 3) * 140, y, 150 + (i % 3) * 140, y + 38], fill=dark, width=3)
        d.polygon([(cx + 60, 105), (cx + 150, 80), (cx + 150, 118), (cx + 60, 140)], fill=(250, 250, 250), outline=dark)
    elif cat == "property":
        d.rectangle([cx - 140, cy - 130, cx + 140, cy + 130], fill=(214, 222, 230), outline=dark, width=5)
        d.polygon([(cx - 160, cy - 130), (cx, cy - 205), (cx + 160, cy - 130)], fill=colour)
        for row in range(3):
            for col in range(4):
                x, y = cx - 115 + col * 62, cy - 95 + row * 62
                d.rectangle([x, y, x + 38, y + 42], fill=(250, 244, 200), outline=dark, width=3)
        d.rectangle([cx - 24, cy + 62, cx + 24, cy + 130], fill=dark)
        d.ellipse([cx + 165, cy + 40, cx + 245, cy + 130], fill=(96, 150, 96))
        d.rectangle([cx + 198, cy + 120, cx + 212, cy + 165], fill=(120, 90, 60))
    else:  # general, pest
        d.rectangle([cx - 95, cy - 140, cx + 95, cy + 130], fill=(250, 250, 250), outline=dark, width=5)
        d.rectangle([cx - 70, cy - 115, cx + 70, cy - 15], fill=(200, 225, 240), outline=dark, width=4)
        d.line([cx, cy - 115, cx, cy - 15], fill=dark, width=4)
        d.ellipse([cx + 48, cy + 42, cx + 72, cy + 66], fill=colour)
        if cat == "pest":
            for i in range(5):
                x, y = cx + 130 + i * 26, cy + 118 - (i % 2) * 16
                d.ellipse([x, y, x + 16, y + 11], fill=dark)
                d.line([x + 2, y, x - 6, y - 9], fill=dark, width=3)
                d.line([x + 14, y, x + 22, y - 9], fill=dark, width=3)
    d.rectangle([0, H - 44, W, H], fill=(32, 48, 64))
    d.text((18, H - 32), f"HarborHome maintenance photo - {label} ({variant + 1})", fill=(255, 255, 255))
    return img

def main():
    photos = os.path.join(APP, "gui", "public", "photos")
    assets = os.path.join(APP, "assets")
    os.makedirs(photos, exist_ok=True)
    os.makedirs(assets, exist_ok=True)
    manifest = []
    catalog = []
    n = 0
    # 48 pictures: 9 request categories x 5 variants + 3 property views,
    # ordered so photo-001..photo-045 cover categories and 046..048 property.
    plan = [(c, v) for c in CATS[:9] for v in range(5)] + [(CATS[9], v) for v in range(3)]
    for (cat, colour, label), variant in plan:
        n += 1
        pid = f"photo-{n:03d}"
        img = scene(cat, colour, label, variant)
        path = os.path.join(photos, pid + ".png")
        img.save(path, optimize=True)
        data = open(path, "rb").read()
        entry = {"photo_id": pid, "category": cat, "variant": variant + 1,
                 "path": f"gui/public/photos/{pid}.png", "bytes": len(data),
                 "sha256": hashlib.sha256(data).hexdigest(),
                 "generator": "scripts/generate-photos.py (procedural illustration)",
                 "licence": "CC0-1.0", "alt_text": f"Illustration of {label}"}
        manifest.append(entry)
        if n <= 24:
            shutil.copyfile(path, os.path.join(assets, pid + ".png"))
            catalog.append({
                "schema_version": "pale.asset-descriptor.v1", "asset_id": pid,
                "scope": {"level": "package", "app_id": "harborhome"},
                "roles": ["ui.photo"], "subjects": [], "mime_type": "image/png",
                "availability": {"status": "ready"},
                "storage": {"adapter": "storage.file", "path": f"assets/{pid}.png", "packaging": "bundled"},
                "integrity": {"bytes": len(data), "sha256": entry["sha256"]},
                "provenance": {"dataset_id": "harborhome-evaluation", "source_ids": ["generated-photos"]},
                "publication": "public",
                "access": {"audience": ["agent", "reviewer"], "rule": "app_surface"},
                "presentation": {"alt_text": entry["alt_text"]},
                "media": {"image": {"width": W, "height": H}},
                "extensions": []})
    with open(os.path.join(APP, "gui", "public", "photos", "manifest.json"), "w") as f:
        json.dump({"schema": "pale.harborhome-photos.v1", "licence": "CC0-1.0",
                   "generator": "scripts/generate-photos.py", "photos": manifest}, f, indent=2)
        f.write("\n")
    with open(os.path.join(APP, "contribution", "assets.catalog.json"), "w") as f:
        json.dump({"schema_version": "pale.asset-catalog.v1", "catalog_id": "harborhome-assets",
                   "app_id": "harborhome", "dataset_ref": "dataset.json",
                   "assets": catalog, "extensions": []}, f, indent=2)
        f.write("\n")
    total = sum(a["integrity"]["bytes"] for a in catalog)
    print(f"{len(manifest)} photos, {len(catalog)} catalog assets, {total} catalog bytes")

if __name__ == "__main__":
    main()
