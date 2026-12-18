#!/usr/bin/env python3
"""Verify the shipped pictures against assets/pictures-manifest.json.

Only openly licensed pictures ship: Wikimedia Commons / Flickr
photographs under CC0, CC BY or CC BY-SA -- the cafe photographs and
photos of the same games (box, components or play) shown on library
rows and detail pages. Every manifest entry must record source, author
and licence, carry the credit shown on the page, and match the shipped
file's bytes and SHA-256. Every game picture in gui/public/catalog.json
must have a manifest entry (and vice versa), and no picture file may
ship without one. Unlicensed box art stays out: a non-empty box_art
list fails.

Coverage (2026-12-17 re-review): every game on the featured page (the
first 25 in catalogue order) and every game in a seeded confirmed or
checked-in reservation, an active session or the waiting list must
have a licensed same-game photo. The 50 most popular games (the
first 50 in catalogue order, where the best-known titles are pinned)
are checked the same way, except that a title with no openly
licensed photograph anywhere may instead carry a per-title entry in
assets/picture-search-log.json saying where it was searched and why
no result could be used; the count is printed. Every other game
without a photo must have such a log entry too.
"""
import hashlib
import json
import os
import re
import sys
import unicodedata

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
manifest = json.load(open(os.path.join(APP, "assets/pictures-manifest.json"), encoding="utf-8"))
catalog = json.load(open(os.path.join(APP, "gui/public/catalog.json"), encoding="utf-8"))
problems = []
if manifest.get("box_art"):
    problems.append("manifest still lists box_art entries")
# CC0, CC BY or CC BY-SA (any version); NC/ND variants never qualify.
LICENSE_OK = re.compile(r"\b(CC0|CC BY(?:-SA)?(?: \d\.\d)?)\b")
LICENSE_BAD = re.compile(r"\b(CC BY-(?:NC|ND)|CC BY-NC-SA|CC BY-ND)\b")
seen_files = set()
game_entries = {}
for entry in manifest["pictures"]:
    label = entry.get("file", "?")
    if entry.get("kind") not in ("cafe", "game"):
        problems.append(f"unknown picture kind: {label}")
    basis = entry.get("license_basis", "")
    if not LICENSE_OK.search(basis) or LICENSE_BAD.search(basis):
        problems.append(f"licence is not CC0/CC BY/CC BY-SA: {label} ({basis!r})")
    if not entry.get("credit"):
        problems.append(f"missing on-page credit: {label}")
    if not (entry.get("source_page") or entry.get("source_url")):
        problems.append(f"missing source: {label}")
    if entry.get("kind") == "game":
        if not entry.get("author") or not entry.get("license"):
            problems.append(f"game picture missing author/licence fields: {label}")
        slug = entry.get("game_slug")
        if not slug:
            problems.append(f"game picture missing game_slug: {label}")
        elif slug in game_entries:
            problems.append(f"duplicate game picture for {slug}")
        else:
            game_entries[slug] = entry
    path = os.path.join(APP, entry["file"])
    seen_files.add(os.path.normpath(entry["file"]))
    if not os.path.exists(path):
        problems.append(f"missing file: {entry['file']}")
        continue
    data = open(path, "rb").read()
    if len(data) != entry["bytes"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
        problems.append(f"bytes/sha256 mismatch: {entry['file']}")
# The GUI catalog and the manifest must agree game by game.
for slug, cat in (catalog.get("games") or {}).items():
    entry = game_entries.get(slug)
    if not entry:
        problems.append(f"catalog game picture without manifest entry: {slug}")
        continue
    if cat.get("picture") != entry.get("url_path"):
        problems.append(f"catalog picture path disagrees with manifest: {slug}")
    if cat.get("credit") != entry.get("credit"):
        problems.append(f"catalog credit disagrees with manifest: {slug}")
for slug in game_entries:
    if slug not in (catalog.get("games") or {}):
        problems.append(f"manifest game picture not in GUI catalog: {slug}")
# No orphan picture files on disk.
for rel in ("gui/public/pictures/games", "gui/public/pictures/cafe", "assets/box-art"):
    folder = os.path.join(APP, rel)
    if not os.path.isdir(folder):
        continue
    for name in os.listdir(folder):
        if os.path.normpath(os.path.join(rel, name)) not in seen_files:
            problems.append(f"picture file without manifest entry: {rel}/{name}")
# Coverage: featured page, seeded visible records, 50 most popular.
def slugify(title):
    folded = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", folded.lower()))


seed = json.load(open(os.path.join(APP, "dataset/seeds/cafe-001.json"), encoding="utf-8"))
seed_games = seed["games"]
title_by_id = {g["id"]: g["title"] for g in seed_games}
required = {}
for label, titles in (
    ("featured page", [g["title"] for g in seed_games[:25]]),
    ("seeded reservation", [title_by_id[r["game_id"]] for r in seed["reservations"]
                            if r["status"] in ("confirmed", "checked_in")]),
    ("seeded session", [title_by_id[next(r["game_id"] for r in seed["reservations"]
                                         if r["id"] == s["reservation_id"])]
                        for s in seed["sessions"] if s["status"] == "active"]),
    ("seeded waitlist", [title_by_id[w["game_id"]] for w in seed["waitlist"]
                         if w["status"] in ("waiting", "offered")]),
):
    for title in titles:
        required.setdefault(title, label)
for title, label in sorted(required.items()):
    if slugify(title) not in game_entries:
        problems.append(f"no licensed photo for {label} game: {title}")
# Per-title search log for every game still without a photo.
log_path = os.path.join(APP, "assets/picture-search-log.json")
if not os.path.exists(log_path):
    problems.append("missing assets/picture-search-log.json")
else:
    log = json.load(open(log_path, encoding="utf-8"))
    logged = {e.get("game_slug"): e for e in log.get("games", [])}
    for game in seed_games:
        slug = slugify(game["title"])
        if slug in game_entries:
            continue
        entry = logged.get(slug)
        if not entry:
            problems.append(f"no per-title search log entry: {game['title']}")
        elif not entry.get("searches") or not entry.get("reason"):
            problems.append(f"search log entry lacks searches/reason: {game['title']}")
    for slug in logged:
        if slug in game_entries:
            problems.append(f"search log entry for a pictured game: {slug}")
    popular = [g["title"] for g in seed_games[:50]]
    popular_pictured = [t for t in popular if slugify(t) in game_entries]
    popular_logged = [t for t in popular
                      if slugify(t) not in game_entries and slugify(t) in logged]
    if len(popular_pictured) + len(popular_logged) != len(popular):
        problems.append("50 most popular: a game has neither a licensed "
                        "photo nor a per-title search log entry")
    print(f"coverage: featured page 25/25 pictured, seeded confirmed/"
          f"checked-in reservations, active sessions and waiting list "
          f"all pictured, 50 most popular {len(popular_pictured)}/50 "
          f"pictured ({', '.join(t for t in popular if slugify(t) not in game_entries)} "
          f"have a per-title search log entry instead)")
if problems:
    print("\n".join(problems))
    sys.exit(1)
cafe = sum(1 for e in manifest["pictures"] if e["kind"] == "cafe")
games = sum(1 for e in manifest["pictures"] if e["kind"] == "game")
print(f"pictures ok: {cafe} openly licensed cafe photographs, "
      f"{games} openly licensed game photographs (CC0/CC BY/CC BY-SA), "
      f"all credited in the manifest and on the page")
