# Brightwire Home layout comparison

The layout run measured the rebuilt Brightwire GUI against SmartThings facts and pictures captured on 2026-12-27 from the filled test account, with favourites populated and the device states matched to the default household. It scored five desktop pairs. Scenes is unmeasured for content because the account has no automations. The [evidence index](../README.md) identifies the workflows outside those measurements.

## Reference capture

The SmartThings reference account is synthetic. It was created fresh for this capture and held only test devices. Nothing in it belonged to a real home. Its “My home” location now has six rooms and thirteen virtual devices that mirror the Brightwire default household. Its Automations page is empty. On 2026-12-27 the account was captured again with favourites on Living room and Hallway, Front door Locked, Living lamp On at 100% and the thermostats at 70 °F and 74 °F. Chrome’s Save page dialog does not open on the capture machine, so each page was measured live: the skill’s facts function ran in the DevTools console at 1920 × 1072, and DevTools saved a full-page picture of each page. Identifiers, the owner name and the avatar are removed from both. [Capture record](CAPTURE.md) · [Reference facts](reference.json) · [Reference pictures](shots-ref/)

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
| App commit | The rebuilt GUI committed as `e2ca5b1`, with the Dashboard and Rooms favourites matched to the 2026-12-27 capture. |
| Host | Shared `runtime/web/server.cjs` |
| Browser | Google Chrome 156.0.8078.47 with Python Playwright 1.65.3 |
| Node | v24.22.1 |
| Viewport | 1920 × 1072 on both sides, device pixel ratio 1, with a 1500 ms settle on Brightwire |
| State | Fresh `bw-layout` sandbox run using the default Morales household in `fixtures/minimal.json`, six rooms and thirteen devices |
| Reference | Captured 2026-12-27: six rooms and thirteen virtual devices, favourites on Living room and Hallway, Front door Locked, Living lamp On at 100%, thermostats at 70 °F and 74 °F, no automations |
| Output | [Candidate facts](candidate.json), [reference facts](reference.json), [comparison](layout-compare.txt), [implementation pictures](shots-app/) and [reference pictures](shots-ref/) |

## Scores

| Pair | Score | Lowest agreement |
| --- | ---: | --- |
| home | 0.65 | content starts at 23% |
| rooms | 0.75 | card height 40% |
| devices | 0.97 | content starts at 88% |
| device | 0.74 | card height 40% |
| activity | 0.92 | cells per row 78% |

The average is 0.81 over the five scored pairs, against a 0.50 pass mark, so every scored pair is above the pass mark. The tool reports the run as incomplete because the Automations reference is still empty: SmartThings creates routines and scenes only in its mobile app.

The December 7 scores were higher (average 0.958) against a reference whose Dashboard had no favourites and whose device states differed from the seed. The December 27 reference shows the populated Dashboard, and the scores moved for these reasons:

- Home: Brightwire now starts with the same favourites as the captured account and shows the Home Monitor tile with the Living room and Hallway tiles. The reference reports four cards across, while three tiles are on the first row of both pages, and Brightwire's content starts further right (93 px against 16 px). The reference also has a 4% picture share that Brightwire's Dashboard does not.
- Rooms and Device: both measure the Rooms grid. Brightwire uses four columns of 436 px cards, as the SmartThings Rooms page shows by eye, while the reference facts report five cards across at 352 px and a card height of 873 px against 345 px.
- Activity: the summary grid measures four cards across against five, and the events table has seven columns against nine cells per row, because internal record identifiers and a source column are left out.
