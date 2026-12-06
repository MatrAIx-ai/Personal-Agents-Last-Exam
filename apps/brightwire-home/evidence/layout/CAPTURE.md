# SmartThings reference capture

## Capture record (2026-12-05)

The reference side was measured live, not from saved pages.

| Item | Value |
| --- | --- |
| Date | 2026-12-05 |
| Captured by | Suraj Ranganath |
| Session | Signed-in Chrome session on a dedicated test account, location "My home", 4 rooms, 8 devices. No personal data |
| Method | The skill's `FACTS` script from `layout_facts.py`, run in the page console of each page. Nothing was saved from the pages, and no screenshots were taken |
| Viewport | 1920 x 1072, `facts_version` 9 |
| Output | [reference.json](reference.json), in the format `layout_facts.py` writes. The titles are removed and the location and device IDs in the URLs are replaced with `<id>` |

| Page | URL path measured | State |
| --- | --- | --- |
| home | `/location/<id>` | Dashboard |
| rooms | `/location/<id>/rooms` | Rooms tab |
| device | `/location/<id>/rooms/device/<id>` | Living Room Lamp dialog open over the Rooms page |
| scenes | `/location/<id>/installedapps` | "No automations yet", the account has no automations |
| devices | `/advanced/devices` | Advanced Web App Devices tab |
| activity | `/advanced/locations/<id>` | Advanced Web App location page |

Not captured: the confirmations page (SmartThings has no page for pending approvals), the refused-command and empty-room states, and the 390 x 844 pages. Scores, before and after the layout rework, are in [README.md](README.md).

The checklist below is for anyone who repeats the capture from saved pages instead. It uses 1280 x 900, which is not the viewport of the 2026-12-05 capture.

## SmartThings capture checklist

For whoever captures the SmartThings reference pages from a signed-in account. It takes about 20 minutes. Do not create an account for this; use an existing one with a few devices, rooms and at least one scene.

## Set up

1. Use Google Chrome on a desktop. Sign in at `https://my.smartthings.com/`.
2. Open DevTools (F12), turn on the device toolbar (Ctrl+Shift+M), choose Responsive and set **1280 x 900**. Close nothing else. Keep the zoom at 100%.
3. Before each save, wait until the page stops loading and scroll once to the bottom and back so every tile has drawn.

## Pages

Save each as **Save page as (Ctrl+S), Format: Webpage, Single File**, using the file name shown. The files go in a folder outside the repository, for example `~/smartthings-captures/`.

| # | File | Page | URL or how to reach it | State to show |
| --- | --- | --- | --- | --- |
| 1 | `st-home.mhtml` | Dashboard | `https://my.smartthings.com/location` | Location name and mode visible, favourite device tiles |
| 2 | `st-rooms.mhtml` | Rooms | Rooms tab on the dashboard | All rooms, every device tile |
| 3 | `st-devices.mhtml` | Devices list | `https://my.smartthings.com/advanced`, Devices tab | Full list, no filter |
| 4 | `st-device.mhtml` | Device detail | Rooms tab, click a dimmable light | Panel open with the switch and level |
| 5 | `st-scenes.mhtml` | Scenes | Automations or Scenes page on `my.smartthings.com` | Scene tiles visible |
| 6 | `st-activity.mhtml` | History | `my.smartthings.com/advanced`, Locations, the location's event history | A list of recent events |
| 7 | `st-confirmations.mhtml` | Notifications | Bell icon on `my.smartthings.com` | Panel open, empty if nothing is pending |
| 8 | `st-device-refused.mhtml` | Refused command | Any device that is offline, or a command that fails | The error message on screen |
| 9 | `st-rooms-empty.mhtml` | Empty room | A room with no devices, if one exists | The empty state |

Pages 1 to 7 are the scored pairs. Pages 8 and 9 are the refused and empty states the reviewer asked for; skip them if the account has no such case and say so.

## Also at 390 x 844

Repeat pages 1, 2 and 4 with the device toolbar at **390 x 844**, saved as `st-home-390.mhtml`, `st-rooms-390.mhtml` and `st-device-390.mhtml`.

## Record for each file

| File | Captured by | Date and time (PT) | Exact URL in the address bar | What is masked |
| --- | --- | --- | --- | --- |
| | | | | |

Masking: the MHTML files stay private and are not committed. Only measurements and screenshots made from them go into the repository. Before sharing screenshots, note any personal names, addresses, camera images or emails that appear, so they can be blurred.

## Hand-off

Send the folder of `.mhtml` files and the filled table to Suraj. The commands that turn them into scores are in `README.md` beside this file and in `finish-layout.sh`.
