# Brightwire Home layout comparison

The layout run measured Brightwire commit `04c89d4` on 2026-12-07 against SmartThings facts captured on 2026-12-05. It scored five desktop pairs. Scenes is unmeasured for content. The [evidence index](../README.md) identifies the workflows outside those measurements.

## Reference capture

The SmartThings reference account is synthetic. It was created fresh for this capture and held only test devices. Nothing in it belonged to a real home. Its “My home” location had four rooms and eight devices. The skill’s facts script ran in the signed-in Chrome console. The capture retained the layout measurements with location and device identifiers removed. No reference screenshots were taken. [Capture record](CAPTURE.md) · [Reference facts](reference.json)

| Pair | Brightwire route | SmartThings route at my.smartthings.com |
| --- | --- | --- |
| Home | `/home` | `/location/<id>` |
| Rooms | `/rooms` | `/location/<id>/rooms` |
| Devices | `/devices` | `/advanced/devices` |
| Device | `/devices/light-living` | `/location/<id>/rooms/device/<id>`, lamp dialog open over Rooms |
| Activity | `/activity` | `/advanced/locations/<id>`, location event history |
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

From the repository root, with Node, Google Chrome and Python Playwright available, run the existing capture against the saved reference facts.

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

The comparison regenerates `report/index.html` locally with the implementation images. The reference picture areas remain empty. The report directory is untracked. To measure both sides from saved pages at 1920 × 1072, use `finish-layout.sh <capture-folder> <output-folder>` with the six files in the [capture checklist](CAPTURE.md).

## Run details

| Item | Measured value |
| --- | --- |
| App commit | `04c89d4` |
| Host | Shared `runtime/web/server.cjs` |
| Browser | Google Chrome 156.0.8078.47 with Python Playwright 1.56.0 |
| Node | v24.22.1 |
| Viewport | 1920 × 1072 on both sides with a 1500 ms settle on Brightwire |
| State | Fresh `bw-layout` sandbox run using the default Morales household in `fixtures/minimal.json`, six rooms and thirteen devices |
| Output | [Candidate facts](candidate.json), [comparison](layout-compare.txt) and [implementation screenshots](shots-app/) |

## Scores

| Pair | Score | Compared | Matching | On neither | Lowest agreement |
| --- | ---: | ---: | ---: | ---: | --- |
| home | 0.9743 | 7 | 6 | 6 | content starts at 68% |
| rooms | 1.0000 | 6 | 6 | 7 | content width 83% |
| devices | 1.0000 | 6 | 6 | 7 | content width 97% |
| device | 0.9956 | 6 | 6 | 7 | content width 81% |
| activity | 1.0000 | 9 | 8 | 4 | cells per row 78% |

Activity lists seven columns against nine cells per row in the reference. Brightwire leaves out internal record identifiers and a source column that a person reading a home’s history would not see.

“Compared” counts structures on either page. “Matching” counts those with at least 80% agreement. The tool excludes structures absent from both pages. A score of 1.00 can include differences in individual structures.

The earlier side-rail layout averaged 0.41. The current capture averages 0.994 over the five scored pairs against a 0.50 pass mark. The tool reports the run as incomplete because the synthetic account’s Automations page contained no scene cards, routine list or content column. [Full comparison](layout-compare.txt)
