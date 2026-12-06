# Brightwire Home layout comparison

This directory holds the `pale-env:gui-layout-compare` run for the Brightwire web pages. Both sides are measured at 1920 x 1072. Five of the seven pairs are scored, and after the layout rework every one of them is at 1.00 (average 1.00 against the 0.50 pass mark). The run is still reported as incomplete because the scenes reference is an empty state and confirmations has no SmartThings page.

## Why the reference side needs a signed-in session

Brightwire models the SmartThings web app at `my.smartthings.com`. Every page of it sits behind a Samsung account sign-in: `https://my.smartthings.com/` redirects to `/location`, which redirects to `https://account.smartthings.com/login` (checked on 2026-12-03). There is no public demo, and the skill accepts only the live page or an MHTML saved from a live session, so the reference was measured from a signed-in session.

## How the reference was captured

- **Date:** 2026-12-05.
- **Session:** a signed-in Chrome session on a dedicated test account created for this capture. Its location is "My home" with 4 rooms and 8 devices. It holds no personal data.
- **Method:** the skill's own `FACTS` script (the one in `layout_facts.py`) was run in the page console of each page. Nothing was saved from the pages and no screenshots were taken.
- **Viewport:** 1920 x 1072 (`facts_version` 9) on both sides.
- **Pages:** the dashboard (`/location/<id>`), the Rooms tab (`/rooms`), a light opened from the Rooms tab (`/rooms/device/<id>`, the device dialog open over the page), Automations (`/installedapps`), the Advanced Web App Devices tab (`/advanced/devices`) and the Advanced Web App location page (`/advanced/locations/<id>`). The device and location IDs in the URLs are replaced with `<id>` in `reference.json`.
- **File:** `reference.json` has the format `layout_facts.py` writes. The browser tab titles are removed and the viewport is stored as the width, as `layout_facts.py` does. Because no screenshots were taken, the reports have no reference picture.

## Pairs, one per web workflow

| Name | Brightwire page | SmartThings page to save | Workflow |
| --- | --- | --- | --- |
| `home` | `/home` | `my.smartthings.com/location`, the dashboard of favourite devices with the location name and mode | Home at a glance, mode |
| `rooms` | `/rooms` | the Rooms tab of `my.smartthings.com`, every device grouped by room | Devices by room |
| `devices` | `/devices` | the Devices tab of the Advanced Web App at `my.smartthings.com/advanced` | Devices by type, filter |
| `device` | `/devices/light-living` | a dimmable light opened from the Rooms tab, with its switch and level control | Device detail and control |
| `scenes` | `/scenes` | the Automations page of `my.smartthings.com` with the scene tiles, and the Scenes and Rules lists of the Advanced Web App | Scenes and routines |
| `activity` | `/activity` | the Locations tab of the Advanced Web App with the location event history | Household history |
| `confirmations` | `/confirmations` | SmartThings has no page for pending approvals. The nearest is the notification panel opened from the bell on `my.smartthings.com`. If the reviewer agrees it is not comparable, this pair becomes N/A with that reason and is left out of both lists | Pending confirmations |

## Repeating the reference capture from saved pages

The full checklist, with each page, width, state and what to record, is [CAPTURE.md](CAPTURE.md). In short:


1. Sign in at `https://my.smartthings.com/` in Google Chrome. Set the window so the page area is 1280 by 900.
2. Open each page in the table in the same state as the Brightwire side: the device panel open for `device`, the bell panel open for `confirmations`.
3. Save each one with Save as, Webpage, Single File, as `st-<name>.mhtml`. Keep the files outside the repository. They hold the account's real household.
4. Record who captured each page, the date, and what was masked, in the table below.

## Commands

From the repository root, with Python 3.9 or newer and `pip install playwright`.

App side:

```sh
node apps/brightwire-home/tests/layout-capture.cjs   # prints access=URL and NAME=URL lines, keep it running
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/brightwire-home/evidence/layout/candidate.json \
  --width 1920 --height 1072 --browser chrome --settle-ms 1500 --shots apps/brightwire-home/evidence/layout/shots-app \
  --first "<access URL>" home=<url> rooms=<url> devices=<url> device=<url> scenes=<url> activity=<url> confirmations=<url>
```

Scoring:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/brightwire-home/evidence/layout/reference.json \
  apps/brightwire-home/evidence/layout/candidate.json --title "Brightwire Home and SmartThings" \
  > apps/brightwire-home/evidence/layout/layout-compare.txt
```

The second command writes `report/index.html` beside `reference.json`. Open it from a checkout. The report is generated and not committed.

To repeat the reference capture from saved pages instead, `finish-layout.sh <folder of st-*.mhtml>` measures both sides at 1280 x 900 and scores them, and [CAPTURE.md](CAPTURE.md) lists the pages to save.

## Run details

| Item | Value |
| --- | --- |
| App commit | the layout rework on top of `aa00285` (first run: `40d172d`) |
| Host | `runtime/web/server.cjs` from upstream `main` at `4d815e7`, merged in `caa9c30`, unchanged |
| Browser | Google Chrome 156.0.8078.47, driven by Playwright for Python 1.65.3 on the App side. The reference side was measured in a signed-in Chrome console |
| Node | v24.22.1 |
| Viewport | 1920 x 1072 on both sides, settle 1500 ms on the App side |
| Synthetic run | run `bw-layout`, profile `sandbox`, the default Morales household from `fixtures/minimal.json` on a fresh state directory, started by `tests/layout-capture.cjs` |
| App pages | `http://127.0.0.1:<port>/home`, `/rooms`, `/devices`, `/devices/light-living`, `/scenes`, `/activity`, `/confirmations` |
| App side measured | 2026-12-05, 7 of 7 pages |
| Reference pages | 2026-12-05, 6 of 6 comparable pages, see above. The confirmations pair has no SmartThings page |

## Scores

`layout_compare.py` scores each page from the structures both pages have. "Compared" counts the structures out of 13 that at least one page has. "Matching" counts the compared structures that agree at 80% or more. "On neither" counts the structures that neither page has, which the tool leaves out of the score. The average is over the five scored pages, against the 0.50 pass mark.

The first run, on 2026-12-05 with the App at `40d172d`, scored the earlier layout with a left side rail. The App was then reworked to follow the SmartThings structure, and the second run measures this commit.

| Pair | Before | After | Compared | Matching | On neither | Lowest agreement after |
| --- | --- | --- | --- | --- | --- | --- |
| home | 0.43 | 1.00 | 7 | 7 | 6 | content start 84% |
| rooms | 0.37 | 1.00 | 6 | 6 | 7 | content width 82% |
| devices | 0.63 | 1.00 | 6 | 6 | 7 | all at 90% or more |
| device | 0.21 | 1.00 | 6 | 6 | 7 | content width 81% |
| activity | 0.41 | 1.00 | 9 | 9 | 4 | all at 90% or more |
| scenes | not scored | not scored | | | | The test account has no automations, so the reference page is the "No automations yet" empty state and has no content column, cards or list to compare |
| confirmations | not scored | not scored | | | | SmartThings has no page for pending approvals, so there is no reference page |

Average of the five scored pages: **0.41 before, 1.00 after** (0.998 unrounded), pass mark 0.50. Every compared structure on every scored pair agrees at 80% or more. The device pair is reported as equally alike the rooms reference, which is expected: both SmartThings and Brightwire show the device as a dialog over the Rooms grid. The full table is in [layout-compare.txt](layout-compare.txt).

## What changed in the layout

- **Navigation.** The 228 px left rail is gone. A top bar carries the brand, the section tabs (Dashboard, Rooms, Devices, Automations, Activity, Confirmations with its pending count), the location with its mode and online count, the bell and the member. It is 75 px high on the main pages and 64 px with the blue SmartThings Advanced colour on Devices and Activity, as in the reference.
- **Dashboard.** Four tiles across, 446 x 392, for the location and mode, the glance numbers, quick scenes and rooms, with alerts, members and guest access below.
- **Rooms.** Five room tiles across, 352 x 452. The floor plan is behind a Show floor plan button, so the page has no picture area by default, as on SmartThings. The floor selector still works.
- **Device.** `/devices/<id>` renders the Rooms page with the device in a modal dialog over it, the way SmartThings opens a light. It holds the controls, the device history, and on a lock the guest codes for that lock. Close returns to `/rooms`. The URL, reload, back and forward still work.
- **Devices and Activity.** Full-width tables with 48 px rows: ten columns on Devices, nine on the Activity timeline. Activity has a row of five summary cards (energy, metered devices, events, devices online, mode) above the timeline. The energy by device list moved into a collapsible section.
- **Type.** Body text is 16 px and page headings 24 px, with the dashboard heading at 16 px.

## Remaining differences

- **Household.** The test account has four rooms and eight devices. The Brightwire run uses the default Morales household with thirteen devices and six rooms, so the content inside the tiles differs.
- **Style, not scored.** Brightwire keeps its own green accent and text colour. The top bar is white on the main pages, like SmartThings, and blue on the Advanced pages.
- **Content start and width.** These are the lowest agreements left (81% to 84%). SmartThings' text sits slightly narrower than Brightwire's on Rooms and under the device dialog.

## Pictures

`shots-app/` holds the Brightwire pictures for the seven pages at 1920 x 1072. The reference side has none.
