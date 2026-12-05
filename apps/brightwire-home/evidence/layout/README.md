# Brightwire Home layout comparison

This directory holds the `pale-env:gui-layout-compare` run for the Brightwire web pages. Both sides are measured at 1920 x 1072. Five of the seven pairs are scored. The run is incomplete and the five scored pages average 0.41, below the 0.50 pass mark.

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
| App commit | `40d172d` |
| Host | `runtime/web/server.cjs` from upstream `main` at `4d815e7`, merged in `caa9c30`, unchanged |
| Browser | Google Chrome 156.0.8078.47, driven by Playwright for Python 1.65.3 on the App side. The reference side was measured in a signed-in Chrome console |
| Node | v24.22.1 |
| Viewport | 1920 x 1072 on both sides, settle 1500 ms on the App side |
| Synthetic run | run `bw-layout`, profile `sandbox`, the default Morales household from `fixtures/minimal.json` on a fresh state directory, started by `tests/layout-capture.cjs` |
| App pages | `http://127.0.0.1:<port>/home`, `/rooms`, `/devices`, `/devices/light-living`, `/scenes`, `/activity`, `/confirmations` |
| App side measured | 2026-12-05, 7 of 7 pages |
| Reference pages | 2026-12-05, 6 of 6 comparable pages, see above. The confirmations pair has no SmartThings page |

## Scores

`layout_compare.py` scores each page from the structures both pages have. "Compared" counts the structures out of 13 that at least one page has. "Matching" counts the compared structures that agree at 80% or more. The average is over the five scored pages, against the 0.50 pass mark.

| Pair | Score | Compared | Matching | Structures that differ (agreement) |
| --- | --- | --- | --- | --- |
| home | 0.43 | 11 | 3 | side rail 0%, content start 12%, content width 73%, cards across 75%, card height 38%, list row width, height and cells 0% |
| rooms | 0.37 | 11 | 2 | side rail 0%, content start 40%, cards across 60%, card width 75%, card height 26%, list row width, height and cells 0%, picture share 0% |
| devices | 0.63 | 7 | 4 | side rail 0%, list row height 43%, cells per row 40% |
| device | 0.21 | 10 | 1 | side rail 0%, content start 39%, content width 76%, cards across, width and height 0%, list row width, height and cells 0% |
| activity | 0.41 | 10 | 4 | side rail 0%, content width 22%, cards across, width and height 0%, cells per row 22% |
| scenes | not scored | | | The test account has no automations, so the reference page is the "No automations yet" empty state and has no content column, cards or list to compare |
| confirmations | not scored | | | SmartThings has no page for pending approvals, so there is no reference page |

Average of the five scored pages: **0.41**, pass mark 0.50. The run is incomplete because two pairs are not scored, and the scored average is below the pass mark. No layout fix was made on this run.

## What differs

- **Side rail.** Brightwire has a 228 px left rail on every page. The measurement finds no rail on the SmartThings pages at this width, so this structure agrees 0% on every pair.
- **Cards and rows.** The Brightwire home and rooms tiles are 118 to 149 px high. The SmartThings tiles are 391 to 452 px high. Its location history is a grid of five cards with nine cells per row, while Brightwire shows a timeline with two cells per row.
- **Device page.** SmartThings opens a light as a dialog over the Rooms grid, so the measured page is the grid with the dialog on top. Brightwire opens it as a full page with a controls panel and a history list. The comparison tool also reports that the home, rooms, device and activity pages are each closer to a different reference page than to their own, so the device pair in particular is a weak match.
- **Household.** The test account has four rooms and eight devices. The Brightwire run uses the default Morales household with thirteen devices and six rooms. The structures follow the content, so counts such as cells per row differ.
- **Style, not scored.** Top bar colour (white against SmartThings blue on the Advanced pages), body text 14 px against 16 px, and larger Brightwire headings.

Closing these gaps means changing the Brightwire navigation and tile design, which is more than a small layout fix, so they are left as measured.

## Pictures

`shots-app/` holds the Brightwire pictures for the seven pages at 1920 x 1072. The reference side has none.
