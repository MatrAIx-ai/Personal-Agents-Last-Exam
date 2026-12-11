# Brightwire Home layout comparison

The layout run measured Brightwire at App commit `e4ff605` on 2026-12-07 against SmartThings facts and pictures captured on 2026-12-07 from a filled test account. It scored five desktop pairs. Scenes is unmeasured for content because the account has no automations. The [evidence index](../README.md) identifies the workflows outside those measurements.

## Reference capture

The SmartThings reference account is synthetic. It was created fresh for this capture and held only test devices. Nothing in it belonged to a real home. Its “My home” location now has six rooms and thirteen virtual devices that mirror the Brightwire default household. Its Automations page is empty. Chrome’s Save page dialog does not open on the capture machine, so each page was measured live: the skill’s facts function ran in the DevTools console at 1920 × 1072, and DevTools saved a full-page picture of each page. Identifiers, the owner name and the avatar are removed from both. [Capture record](CAPTURE.md) · [Reference facts](reference.json) · [Reference pictures](shots-ref/)

| Pair | Brightwire route | SmartThings route at my.smartthings.com |
| --- | --- | --- |
| Home | `/home` | `/location/<id>` |
| Rooms | `/rooms` | `/location/<id>/rooms` |
| Devices | `/devices` | `/advanced/devices` |
| Device | `/devices/light-living` | `/location/<id>/rooms/device/<id>`, Living lamp dialog open over Rooms |
| Activity | `/activity` | `/advanced/locations/<id>`, location summary and event history |
| Scenes | `/scenes` | `/location/<id>/installedapps`, empty Automations page |

| Header | Pages |
| --- | --- |
| White 75 px bar, as on the SmartThings web app at `/location/<id>` | Home, Rooms, Device and Scenes |
| Blue 64 px bar, as on the SmartThings Advanced Web App at `/advanced` | Devices and Activity |

The reference measurements tie each page to one of these two surfaces: the Devices and Activity references were captured under `/advanced` and report a 64 px bar with the blue background `#006bea`, and the other four were captured under `/location/<id>` and report a 75 px bar. Brightwire uses the same bar on each page as its paired reference.

| Workflow outside both pair lists | Reason |
| --- | --- |
| Confirmations | N/A. SmartThings has no page for pending approvals. Its notifications list shows notices and provides no approval queue. Brightwire builds Confirmations from the same navigation, cards, status receipts and buttons as the paired pages. |

## Commands

From the repository root, with Node, Google Chrome and Python Playwright available, run the capture against the saved reference facts.

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome
apps/brightwire-home/evidence/layout/finish-layout.sh --reference-json
```

The script starts the shared Host with `node apps/brightwire-home/tests/layout-capture.cjs`, reads its temporary access link and six page URLs, and runs these commands. The variables below stand for the values supplied by the Host.

```sh
out=apps/brightwire-home/evidence/layout
skill=skills/env/skills/gui-layout-compare/scripts
python3 "$skill/layout_facts.py" "$out/candidate.json" \
  --width 1920 --height 1072 --browser chrome --settle-ms 1500 --shots "$out/shots-app" \
  --first "$access" home="$home" rooms="$rooms" devices="$devices" device="$device" scenes="$scenes" activity="$activity"
python3 "$skill/layout_compare.py" "$out/reference.json" "$out/candidate.json" \
  --title "Brightwire Home and SmartThings" > "$out/layout-compare.txt"
```

The comparison writes `report/index.html` with the Brightwire pictures and the reference pictures from `shots-ref/` side by side. Saved webpages (MHTML) of the reference could not be made on the capture machine. If a new capture can save them, `finish-layout.sh <capture-folder> <output-folder>` measures the six files `st-home.mhtml`, `st-rooms.mhtml`, `st-devices.mhtml`, `st-device.mhtml`, `st-scenes.mhtml` and `st-activity.mhtml` with `layout_facts.py --shots` at 1920 × 1072 on both sides.

## Run details

| Item | Measured value |
| --- | --- |
| App commit | `e4ff605`. Later commits change only evidence and scripts. |
| Host | Shared `runtime/web/server.cjs` |
| Browser | Google Chrome 156.0.8078.47 with Python Playwright 1.65.3 |
| Node | v24.22.1 |
| Viewport | 1920 × 1072 on both sides, device pixel ratio 1, with a 1500 ms settle on Brightwire |
| State | Fresh `bw-layout` sandbox run using the default Morales household in `fixtures/minimal.json`, six rooms and thirteen devices |
| Reference | Six rooms and thirteen virtual devices, 62 location events, no automations |
| Output | [Candidate facts](candidate.json), [reference facts](reference.json), [comparison](layout-compare.txt), [implementation pictures](shots-app/) and [reference pictures](shots-ref/) |

## Scores

| Pair | Score | Compared | Matching | On neither | Lowest agreement |
| --- | ---: | ---: | ---: | ---: | --- |
| home | 0.9743 | 7 | 6 | 6 | content starts at 68% |
| rooms | 0.9103 | 6 | 4 | 7 | card height 50% |
| devices | 1.0000 | 6 | 6 | 7 | content starts at 98% |
| device | 0.9076 | 6 | 5 | 7 | card height 50% |
| activity | 0.9971 | 9 | 8 | 4 | cells per row 78% |

“Compared” counts structures on either page. “Matching” counts those with at least 80% agreement. The tool excludes structures absent from both pages. A score of 1.00 can include differences in individual structures.

Rooms and Device differ from the reference in card height (452 px against 903 px). SmartThings stacks the room tiles in columns, and the tool measures the tallest column. Brightwire lays the same rooms out as equal-height cards in rows. The tool also reports Device as slightly more alike the reference Rooms page (0.9097 against its own 0.9076). That is expected here: in SmartThings the device page is the Rooms page with a dialog over it, and Brightwire opens the device the same way.

Activity lists seven columns against nine cells per row in the reference. Brightwire leaves out internal record identifiers and a source column that a person reading a home’s history would not see.

The average is 0.958 over the five scored pairs against a 0.50 pass mark. The tool reports the run as incomplete because the Automations page has no scene cards, routine list or content column. SmartThings creates routines and scenes only in its mobile app. [Full comparison](layout-compare.txt)

Four of the five scored pairs rest on 6 or 7 structures and Activity on 9. The SmartThings Home, Rooms, Device and Scenes pages fit in the 1072 px window (`scroll_h` 1072), Devices is 1096 px and Activity is 2483 px. The report shows each pair beside its reference picture.
