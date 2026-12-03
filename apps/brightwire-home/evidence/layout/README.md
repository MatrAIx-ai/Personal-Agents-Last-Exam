# Brightwire Home layout comparison

This directory holds the `pale-env:gui-layout-compare` run for the Brightwire web pages. The App side is measured. The reference side is still to be captured, so the run is incomplete and no pair has a score yet.

## Why the reference side is open

Brightwire models the SmartThings web app at `my.smartthings.com`. Every page of it sits behind a Samsung account sign-in: `https://my.smartthings.com/` redirects to `/location`, which redirects to `https://account.smartthings.com/login` (checked on 2026-12-03). There is no public demo. The skill accepts only the live page or an MHTML saved from a live session, and a step that needs sign-in is an N/A with its reason, so no other product's pages stand in for it. The capture needs someone with a SmartThings account to save the pages below from a signed-in Chrome window.

## Planned pairs, one per web workflow

| Name | Brightwire page | SmartThings page to save | Workflow |
| --- | --- | --- | --- |
| `home` | `/home` | `my.smartthings.com/location`, the dashboard of favourite devices with the location name and mode | Home at a glance, mode |
| `rooms` | `/rooms` | the Rooms tab of `my.smartthings.com`, every device grouped by room | Devices by room |
| `devices` | `/devices` | the Devices tab of the Advanced Web App at `my.smartthings.com/advanced` | Devices by type, filter |
| `device` | `/devices/light-living` | a dimmable light opened from the Rooms tab, with its switch and level control | Device detail and control |
| `scenes` | `/scenes` | the Automations page of `my.smartthings.com` with the scene tiles, and the Scenes and Rules lists of the Advanced Web App | Scenes and routines |
| `activity` | `/activity` | the Locations tab of the Advanced Web App with the location event history | Household history |
| `confirmations` | `/confirmations` | SmartThings has no page for pending approvals. The nearest is the notification panel opened from the bell on `my.smartthings.com`. If the reviewer agrees it is not comparable, this pair becomes N/A with that reason and is left out of both lists | Pending confirmations |

## How to capture the reference

The full checklist, with each page, width, state and what to record, is [CAPTURE.md](CAPTURE.md). In short:


1. Sign in at `https://my.smartthings.com/` in Google Chrome. Set the window so the page area is 1280 by 900.
2. Open each page in the table in the same state as the Brightwire side: the device panel open for `device`, the bell panel open for `confirmations`.
3. Save each one with Save as, Webpage, Single File, as `st-<name>.mhtml`. Keep the files outside the repository. They hold the account's real household.
4. Record who captured each page, the date, and what was masked, in the table below.

## Commands

From the repository root, with Python 3.9 or newer and `pip install playwright==1.56.0`.

App side (already run):

```sh
node apps/brightwire-home/tests/layout-capture.cjs   # prints access=URL and NAME=URL lines, keep it running
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/brightwire-home/evidence/layout/candidate.json \
  --width 1280 --height 900 --browser chrome --settle-ms 1500 --shots apps/brightwire-home/evidence/layout/shots-app \
  --first "<access URL>" home=<url> rooms=<url> devices=<url> device=<url> scenes=<url> activity=<url> confirmations=<url>
```

Reference side and scoring, once the MHTML files exist. `finish-layout.sh <folder of st-*.mhtml>` runs both sides and the scoring in one step. The same commands by hand:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/brightwire-home/evidence/layout/reference.json \
  --width 1280 --height 900 --browser chrome --settle-ms 3000 --shots apps/brightwire-home/evidence/layout/shots-ref \
  home=file:///path/st-home.mhtml rooms=file:///path/st-rooms.mhtml devices=file:///path/st-devices.mhtml \
  device=file:///path/st-device.mhtml scenes=file:///path/st-scenes.mhtml activity=file:///path/st-activity.mhtml \
  confirmations=file:///path/st-confirmations.mhtml
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/brightwire-home/evidence/layout/reference.json \
  apps/brightwire-home/evidence/layout/candidate.json --title "Brightwire Home and SmartThings" \
  > apps/brightwire-home/evidence/layout/layout-compare.txt
```

The second command writes `report/index.html` beside `reference.json`. Open it from a checkout.

## Run details

| Item | Value |
| --- | --- |
| App commit | `dae9c9d` |
| Host | `runtime/web/server.cjs` from upstream `main` at `4d815e7`, merged in `caa9c30`, unchanged |
| Browser | Google Chrome 156.0.8078.47, driven by Playwright for Python 1.56.0 |
| Node | v24.22.1 |
| Viewport | 1280 x 900, settle 1500 ms on the App side |
| Synthetic run | run `bw-layout`, profile `sandbox`, the default Morales household from `fixtures/minimal.json` on a fresh state directory, started by `tests/layout-capture.cjs` |
| App pages | `http://127.0.0.1:<port>/home`, `/rooms`, `/devices`, `/devices/light-living`, `/scenes`, `/activity`, `/confirmations` |
| App side measured | 2026-12-03, 7 of 7 pages |
| Reference pages | not yet captured, see above |

## App side structure

| Page | Top bar | Side rail | Columns | Cards | List rows | Pictures |
| --- | --- | --- | --- | --- | --- | --- |
| home | 68 | 228 left | 1 | 3 across, 319 wide | 158 px, 9 cells | 2% |
| rooms | 68 | 228 left | 1 | 3 across, 319 wide | 166 px, 5 cells | 7% |
| devices | 68 | 228 left | 1 | none | 112 px, 4 cells | 0% |
| device | 68 | 228 left | 2 | none | none | 0% |
| scenes | 68 | 228 left | 1 | none | 91 px, 2 cells | 0% |
| activity | 68 | 228 left | 1 | none | 57 px, 2 cells | 0% |
| confirmations | 68 | 228 left | 1 | none | none | 0% |
