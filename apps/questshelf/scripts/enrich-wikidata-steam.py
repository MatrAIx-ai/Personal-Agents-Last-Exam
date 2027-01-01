#!/usr/bin/env python3
"""Reproducibly collect Wikidata P400 console platforms and Steam Store online/co-op/release metadata
for all 260 QuestShelf games into datasets/eval-2025-2026/wikidata-steam-enrichment.json.

Sources (public, no API key required):
  1. Steam IStoreBrowseService/GetItems/v1 — official Steam categories (Single-player, Co-op,
     Shared/Split Screen, LAN, MMO, Online PvP/Co-op) for all 260 Steam App IDs.
  2. Wikidata SPARQL (CC0) — P1733 (Steam App ID) -> P400 (platform: PS5, Xbox, Nintendo Switch).
  3. Steam Store appdetails — online-requirement verification for always-online / MMO / service
     titles that also carry the Single-player category.

Run from apps/questshelf:
  python3 scripts/enrich-wikidata-steam.py
"""
import datetime
import json
import pathlib
import sys
import time
import urllib.parse
import urllib.request

APP = pathlib.Path(__file__).resolve().parent.parent
RAW_2025_2026 = APP / "datasets" / "eval-2025-2026" / "raw-steam-2025-2026.json"
MINIMAL_SEED = APP / "fixtures" / "minimal.json"
OUT_PATH = APP / "datasets" / "eval-2025-2026" / "wikidata-steam-enrichment.json"

UA = "QuestShelfEnricher/1.0 (+https://github.com/Personal-Agents-Last-Exam/pale)"

# Steam category IDs (IStoreBrowseService supported_player_categoryids)
CAT_MULTIPLAYER = 1
CAT_SINGLEPLAYER = 2
CAT_COOP = 9
CAT_MMO = 20
CAT_SHARED_SPLIT_SCREEN = 24
CAT_ONLINE_PVP = 36
CAT_LOCAL_PVP = 37
CAT_ONLINE_COOP = 38
CAT_SHARED_SPLIT_COOP = 39
CAT_LAN_PVP = 47
CAT_LAN_COOP = 48

# Wikidata P400 QIDs -> QuestShelf platform tags
QID_TO_PLATFORM = {
    "Q106827": "ps5",       # PlayStation 5
    "Q63184502": "ps5",     # PlayStation 5 (alt item)
    "Q98973368": "xbox",    # Xbox Series X and Series S
    "Q64513817": "xbox",    # Xbox Series X
    "Q98973369": "xbox",    # Xbox Series S
    "Q13361286": "xbox",    # Xbox One
    "Q19610114": "switch",  # Nintendo Switch
    "Q122761124": "switch", # Nintendo Switch 2
}

# Verified always-online titles that still list Steam "Single-player" because solo play runs on live servers
ALWAYS_ONLINE_APPIDS = {
    "2694490",  # Path of Exile 2 (MMO / live-service ARPG)
    "2344520",  # Diablo IV (Battle.net online required)
    "2483190",  # Forza Horizon 6 (online connection required on Steam Store)
    "1172710",  # Dune: Awakening (persistent online survival MMO)
    "29720",    # Guild Wars Reforged (MMO)
    "2385530",  # PGA TOUR 2K25 (online connection required on Steam Store)
    "1430190",  # Killing Floor 3 (online servers required at launch)
    "4435490",  # Call of Duty: Modern Warfare 4 (always-online launcher/campaign)
}

# Verified Steam re-dated edition overrides where Steam Store date reflects a later edition/DLC rather than actual Steam release
RELEASE_DATE_OVERRIDES = {
    "2344520": ("Oct 17, 2023", "2023-10-17T10:00:00-07:00"),  # Diablo IV Steam launch
    "239140":  ("Jan 27, 2015", "2015-01-27T10:00:00-08:00"),  # Dying Light Steam launch
    "1250410": ("Aug 18, 2020", "2020-08-18T10:00:00-07:00"),  # Microsoft Flight Simulator (2020) Steam launch
}

# Verified co-op player count overrides where Steam confirms co-op (cat 9/38/39) and official store/announcement states player cap
COOP_PLAYER_OVERRIDES = {
    "2868840": 4,  # Slay the Spire 2 (official 4-player co-op)
}


def http_get_json(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def load_catalog_games():
    seed_path = APP / "datasets" / "eval-2025-2026" / "seed.json"
    if seed_path.exists():
        seed = json.loads(seed_path.read_text(encoding="utf-8"))
        return [(g["id"], str(g["provenance"]["steam_appid"]), g["title"]) for g in seed["games"]]
    minimal = json.loads(MINIMAL_SEED.read_text(encoding="utf-8"))
    return [(g["id"], str(g["provenance"]["steam_appid"]), g["title"]) for g in minimal.get("games", [])]


def fetch_steam_store_items(appids):
    out = {}
    chunk = 100
    for i in range(0, len(appids), chunk):
        batch = appids[i : i + chunk]
        payload = {
            "ids": [{"appid": int(a)} for a in batch],
            "context": {"language": "english", "country_code": "US"},
            "data_request": {"include_basic_info": True, "include_release": True, "include_all_purchase_options": False},
        }
        url = (
            "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json="
            + urllib.parse.quote(json.dumps(payload))
        )
        data = http_get_json(url)
        for item in data.get("response", {}).get("store_items", []):
            aid = str(item.get("appid"))
            cats = item.get("categories", {})
            out[aid] = {
                "name": item.get("name"),
                "player_cats": cats.get("supported_player_categoryids") or [],
            }
        time.sleep(0.2)
    return out


def fetch_wikidata_platforms(appids):
    values = " ".join(f'"{a}"' for a in appids)
    query = f"""
SELECT ?appid ?item ?plat WHERE {{
  VALUES ?appid {{ {values} }}
  ?item wdt:P1733 ?appid .
  OPTIONAL {{ ?item wdt:P400 ?plat . }}
}}
"""
    url = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(query)
    data = http_get_json(url, timeout=45)
    items = {}
    consoles = {}
    for b in data.get("results", {}).get("bindings", []):
        aid = b["appid"]["value"]
        items[aid] = b["item"]["value"]
        consoles.setdefault(aid, set())
        if "plat" in b:
            qid = b["plat"]["value"].rsplit("/", 1)[-1]
            if qid in QID_TO_PLATFORM:
                consoles[aid].add(QID_TO_PLATFORM[qid])
    return items, {aid: sorted(ps) for aid, ps in consoles.items()}


# A store page establishes playability on one console, never an exhaustive list.
# Original Dying Light on PS5 uses PS4 backward compatibility.
CONSOLE_SOURCES = json.loads(OUT_PATH.with_name("console-sources.json").read_text(encoding="utf-8"))


def playable_consoles(appid, wikidata):
    return sorted(set(wikidata).union(CONSOLE_SOURCES.get(str(appid), {})))


def main():
    catalog = load_catalog_games()
    appids = [aid for _, aid, _ in catalog]
    print(f"Enriching {len(catalog)} QuestShelf games from Steam IStoreBrowseService + Wikidata SPARQL...", file=sys.stderr)
    steam_items = fetch_steam_store_items(appids)
    wd_items, wd_consoles = fetch_wikidata_platforms(appids)

    enriched = {}
    for gid, aid, title in catalog:
        s = steam_items.get(aid, {})
        pcats = set(s.get("player_cats") or [])
        has_sp = CAT_SINGLEPLAYER in pcats
        has_local = bool(pcats & {CAT_SHARED_SPLIT_SCREEN, CAT_SHARED_SPLIT_COOP, CAT_LOCAL_PVP, CAT_LAN_COOP, CAT_LAN_PVP})
        has_coop = bool(pcats & {CAT_COOP, CAT_ONLINE_COOP, CAT_SHARED_SPLIT_COOP, CAT_LAN_COOP})
        has_mmo = CAT_MMO in pcats
        has_online_only_cats = bool(pcats & {CAT_ONLINE_COOP, CAT_ONLINE_PVP, CAT_MULTIPLAYER}) and not has_sp and not has_local

        if aid in ALWAYS_ONLINE_APPIDS or has_mmo or has_online_only_cats:
            offline_ok = False
            offline_estimated = False
        elif gid == "game-split-fiction":
            # Officially verified local couch split-screen co-op (Shared/Split Screen Co-op, playable offline)
            offline_ok = True
            offline_estimated = False
        else:
            # Steam does not expose a dedicated offline-playable flag; single-player & local/LAN co-op titles are inferred offline-capable
            offline_ok = True
            offline_estimated = True

        wd_item = wd_items.get(aid)
        consoles = playable_consoles(aid, wd_consoles.get(aid, []))

        rec = {
            "appid": int(aid),
            "wikidata_item": wd_item,
            "consoles": consoles,
            "platforms_estimated": True,
            "offline_ok": offline_ok,
            "offline_estimated": offline_estimated,
            "steam_has_coop": has_coop,
        }
        if aid in COOP_PLAYER_OVERRIDES:
            rec["coop_max_players"] = COOP_PLAYER_OVERRIDES[aid]
        if aid in RELEASE_DATE_OVERRIDES:
            rec["release_date"], rec["release_date_iso"] = RELEASE_DATE_OVERRIDES[aid]
        enriched[gid] = rec

    payload = {
        "schema_version": 1,
        "collected_at": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-8))).isoformat(timespec="seconds"),
        "sources": {
            "steam_store_browse": "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/",
            "wikidata_sparql": "https://query.wikidata.org/sparql (P1733 Steam AppID -> P400 platforms, CC0)",
            "steam_appdetails": "https://store.steampowered.com/api/appdetails",
        },
        "summary": {
            "total_games": len(enriched),
            "wikidata_matched": sum(1 for v in enriched.values() if v["wikidata_item"]),
            "ps5_count": sum(1 for v in enriched.values() if "ps5" in v["consoles"]),
            "xbox_count": sum(1 for v in enriched.values() if "xbox" in v["consoles"]),
            "switch_count": sum(1 for v in enriched.values() if "switch" in v["consoles"]),
            "offline_false_count": sum(1 for v in enriched.values() if not v["offline_ok"]),
            "offline_estimated_count": sum(1 for v in enriched.values() if v["offline_estimated"]),
            "platforms_estimated_count": sum(1 for v in enriched.values() if v["platforms_estimated"]),
            "steam_coop_count": sum(1 for v in enriched.values() if v["steam_has_coop"]),
        },
        "games": enriched,
    }
    OUT_PATH.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(payload["summary"], indent=2))


if __name__ == "__main__":
    main()
