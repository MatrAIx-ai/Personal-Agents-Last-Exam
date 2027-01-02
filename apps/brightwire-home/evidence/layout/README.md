# Brightwire Home layout comparison

The layout run of 2027-01-02 measured the Brightwire GUI against SmartThings facts and pictures captured on 2026-12-27 from the filled test account. It scored five desktop pairs at 1.00 each. Scenes is unscored because the account has no automations. The [evidence index](../README.md#smartthings-device-dialogs-and-automations) also pairs eleven later SmartThings screenshots with Brightwire. Those screenshots have no structural facts, so they are visual references and have no layout scores. The later Automations screenshot is also empty, so Automations remains unscored.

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
| Transparent 75 px bar, as on the SmartThings web app at `/location/<id>` | Home, Rooms, Device and Scenes |
| Blue 64 px bar with only the Advanced title, as on the SmartThings Advanced Web App at `/advanced` | Devices and Activity |

The reference measurements tie each page to one of these two surfaces: the Devices and Activity references were captured under `/advanced` and report a 64 px bar with the blue background `#006bea`, and the other four were captured under `/location/<id>` and report a 75 px bar. Brightwire uses the same bar on each page as its paired reference.

| Workflow outside both pair lists | Reason |
| --- | --- |
| Confirmations | N/A. SmartThings has no page for pending approvals. Its notifications list shows notices and provides no approval queue. Brightwire builds Confirmations from the same navigation, cards and buttons as the paired pages and opens it from the ⋮ menu. |

## Commands

From the repository root, with Node, Google Chrome and Python Playwright available, run the capture against the saved reference facts.

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome
apps/brightwire-home/evidence/layout/finish-layout.sh --reference-json
```

The script starts the shared Host with `node apps/brightwire-home/tests/layout-capture.cjs`, which opens the front door sensor to match the reference and signs in. It then reads its temporary access link and six page URLs, and runs these commands. The variables below stand for the values supplied by the Host.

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
| App commit | `5d47d678` |
| Host | Shared `runtime/web/server.cjs` |
| Browser | Google Chrome 157.0.8103.50 with Python Playwright 1.66.1 |
| Node | v24.24.0 |
| Viewport | 1920 × 1072 on both sides, device pixel ratio 1, with a 1500 ms settle on Brightwire |
| State | Fresh `bw-layout` sandbox run on `fixtures/minimal.json`, six rooms and thirteen devices, front door sensor open |
| Reference | Captured 2026-12-27: six rooms and thirteen virtual devices, favourites on Living room and Hallway, Front door Locked, Living lamp On at 100%, thermostats at 70 °F and 74 °F, no automations |
| Output | [Candidate facts](candidate.json), [reference facts](reference.json), [comparison](layout-compare.txt), [implementation pictures](shots-app/) and [reference pictures](shots-ref/) |

## Scores

| Pair | Score | Raw similarity | Before | Lowest agreement |
| --- | ---: | ---: | ---: | --- |
| home | 1.00 | 0.994 | 0.65 | picture share 96% (3% against 4%) |
| rooms | 1.00 | 0.972 | 0.75 | content width 84% |
| devices | 1.00 | 0.997 | 0.97 | list row width 98% |
| device | 1.00 | 0.978 | 0.74 | content width 88% |
| activity | 1.00 | 0.979 | 0.92 | content starts at 85% (117 px against 100 px) |

The average is 1.00, up from 0.81, against a 0.50 pass mark. The tool gives 1.00 to any similarity at or above its ceiling of 0.97. It reports the run as incomplete because the Automations reference is empty.

On Rooms the cards are 352 px wide in five columns, as the reference facts report. The captured picture shows four columns, so the measured content is wider in Brightwire.

## Measured sizes and type

SmartThings values were read from the reference pictures and `reference.json`. Brightwire values are computed styles and bounding boxes read in Chrome at 1920 × 1072.

| Element | SmartThings | Brightwire |
| --- | --- | --- |
| Web top bar height | 75 | 75 |
| Beta pill | 65 × 30 at (391, 23) | 65 × 30 at (391, 23) |
| Location button height | 44 | 44 |
| Page margin, gap between cards | 32, 24 | 32, 24 |
| Dashboard card width | 446 | 446 |
| Dashboard tile | 206 × 100 at (514, 144) | 206 × 100 at (514, 145) |
| Arm button height | 32 | 32 |
| Room card width, inner padding | 352, 12 | 352, 12 |
| Room tile width | 159 | 159 |
| Drop zone height | 67 | 68 |
| Footer height | 32 | 32 |
| Device dialog | 636 × 676 at (642, 198) | 636 × 676 at (642, 198) |
| Control card width, top | 242, 312 | 242, 312 |
| Dialog backdrop | 75% black | 75% black |
| Background gradient | `#b6bbd9` to `#246ba1` | 59° gradient, `#b6bbd9` to `#256aa1` |
| Advanced top bar, rail | 64 high, 60 wide | 64 high, 60 wide |
| Advanced search box | 604 × 40 at (100, 154) | 604 × 40 at (100, 156) |
| Advanced button height | 32 | 32 |
| Table row height, gap | 48, 4 | 48, 4 |
| Cells per row, Devices and Events | 10, 9 | 10, 9 |
| Summary cards | 5 across, 305 × 118 | 5 across, 311 × 118 |

For type, the width of the ink of each string in the reference was compared with the same string set in the Brightwire font.

| Text | Font, size, weight | Ink width, SmartThings / Brightwire |
| --- | --- | --- |
| Dashboard (tab) | Arial 18 / 400 | 85 / 86 |
| Automations (tab) | Arial 18 / 400 | 98 / 100 |
| My home | Arial 18 / 400 | 72 / 73 |
| SmartThings Home Monitor | Arial 16 / 400 | 194 / 196 |
| System ready to arm | Arial 16 / 400 | 146 / 147 |
| Main thermostat (tile) | Arial 15 / 400 | 107 / 107 |
| Terms of Service | Arial 14 / 400 | 104 / 104 |
| Primary bedroom | Arial 24 / 400 | 181 / 182 |
| Favorite | Arial 18 / 400 | 67 / 64 |
| Living lamp (dialog title) | Arial 19 / 400 | 94 / 95 |
| Living room (dialog subtitle) | Arial 13 / 400 | 65 / 65 |
| Power | Arial 15 / 400 | 41 / 42 |
| On | Arial 26 / 400 | 32 / 32 |
| Activity history | Arial 15 / 400 | 95 / 96 |
| Done | Arial 18 / 400 | 41 / 42 |
| Devices (Advanced heading) | Poppins 24 / 600 | 91 / 90 |
| Summary | Poppins 18 / 600 | 88 / 91 |
| Device Label | Source Sans 3 15 / 600 | 77 / 81 |
| Front door | Source Sans 3 15 / 600 | 64 / 67 |

Icons are 20 px in the top bar, 26 px for device glyphs and 19 px for the power button on a tile. The open fonts ship in `gui/fonts/` under the SIL Open Font License.
