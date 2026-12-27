# SmartThings reference capture

Suraj Ranganath measured the SmartThings web app on 2026-12-07 between 02:04 and 02:07 Pacific, and captured it again on 2026-12-27, in signed-in Chrome 156.0.8078.47 at an inner size of 1920 × 1072 and a device pixel ratio of 1. The reference account is synthetic. It was created fresh for this capture and held only test devices. Nothing in it belonged to a real home.

## Account state

The account’s location, “My home”, had four rooms and eight virtual devices on 2026-12-05. It was filled on 2026-12-07 to match the Brightwire default household in `fixtures/minimal.json`: six rooms and thirteen virtual devices, all of type VIRTUAL and executing in the cloud. The Advanced Web App added the rooms and devices. About thirty device events were then added, so the location history lists 62 events.

| Room | Devices |
| --- | --- |
| Living room | Living lamp, Living blind, Main thermostat |
| Hallway | Hallway light, Front door, Front door sensor |
| Nursery | Nursery blind, Nursery thermostat, nursery camera |
| Kitchen | Kitchen speaker |
| Primary bedroom | Primary lamp |
| Garage | Water heater, Garage door |

SmartThings has no virtual blind or speaker, so the two blinds are dimmers and the Kitchen speaker is a switch. Lamps and lights are dimmer switches. The thermostats, lock, garage door opener, camera, contact sensor and water heater use the matching virtual types.

## Capture on 2026-12-27

The six pages were captured again on 2026-12-27 from the same signed-in test account, at 1920 × 1072 and a device pixel ratio of 1, with the same console facts function and full-size screenshots. Before the capture the account was set to the state the Brightwire default household shows:

- Favourites are populated: Living room holds Living blind, Living lamp and Main thermostat, and Hallway holds Front door. The Dashboard therefore shows the Home Monitor tile plus the Living room and Hallway tiles, instead of an empty “No favorite devices yet” card for every room.
- Front door is Locked and its contact sensor is Closed.
- Living lamp is On at 100%.
- Main thermostat and Nursery thermostat read 70 °F and 74 °F.
- Scenes (Automations) is still empty, because SmartThings creates routines and scenes only in its mobile app.

The downloaded facts and the original screenshots stay outside the repository. The redacted pictures and facts were joined with `capture-tools/build_reference.py`, which finished with no warnings.

## Pages

| Page | Measured URL path | State |
| --- | --- | --- |
| Home | `/location/<id>` | Dashboard. On 2026-12-27 it shows the Home Monitor tile and the Living room and Hallway tiles with their favourite devices. |
| Rooms | `/location/<id>/rooms` | Rooms tab with six rooms. On 2026-12-27 Living room has Living blind, Living lamp and Main thermostat as favourites, and Hallway has Front door. |
| Devices | `/advanced/devices` | Advanced Web App device list, 13 of 13 |
| Device | `/location/<id>/rooms/device/<id>` | Living lamp dialog over Rooms. On 2026-12-27 the lamp reads On at 100%. |
| Activity | `/advanced/locations/<id>` | Location summary, modes, rooms and event history (10 of 62 events) |
| Scenes | `/location/<id>/installedapps` | Automations page, still the empty state |

SmartThings creates routines and scenes only in its mobile app. The Advanced Web App lists and runs scenes but cannot add one. A Rules API rule added in its Rules tab was accepted, but the Automations page did not list it, so the test rule was removed. Scenes therefore stays unmeasured for content until an automation exists in the account.

| Workflow outside the comparison | Reason |
| --- | --- |
| Confirmations | N/A. SmartThings has no page for pending approvals. Its notifications list shows notices and provides no approval queue. Brightwire uses the same navigation, cards, status receipts and buttons as the paired pages. |

## Method

Chrome’s Save page dialog does not open on the capture machine, so no saved webpage (MHTML) could be made. Each page was measured live instead.

1. The undocked DevTools window and the page were left at 100% zoom with the device toolbar off. The DevTools device toolbar could not hold 1920 × 1072 (it gave 1880 × 985 at a pixel ratio of 2). The maximized Chrome window on the 1920 × 1200 display had an inner size of 1920 × 1072.
2. [`capture-tools/console_facts.js`](capture-tools/console_facts.js) was pasted into the console of each page. It runs the layout skill’s `FACTS` function (facts version 9, byte for byte the one in `layout_facts.py`), replaces device and location identifiers in the URL with `<id>`, refuses to save unless the inner size is 1920 × 1072 within 2 px at pixel ratio 1, and downloads `st-<page>.json`.
3. DevTools “Capture full size screenshot” saved a picture of each page. The Devices and Activity pictures are 1905 px wide because the page scrollbar takes 15 px.
4. [`capture-tools/build_reference.py`](capture-tools/build_reference.py) joined each facts file to its picture. It stores the first 2400 px of the picture as `shots-ref/NAME-HASH.jpg`, the name `layout_facts.py` would give it, and adds a `shot` field. The result is [`reference.json`](reference.json).

The original screenshots and the downloaded facts files stay outside the repository.

## Redactions in the pictures

- Activity: the Owner name and the Location ID in the summary cards are removed. The Mode IDs and Room IDs in the two tables are removed.
- Devices: the Device ID column is removed.
- Device: the device identifier tile in the Living lamp dialog is blanked.
- Devices and Activity: the account avatar in the Advanced Web App header is covered with the header colour.

The Home, Rooms and Scenes pictures show no account name, email address, avatar or address. Device and location identifiers in the saved facts are `<id>`. The Home and Device pictures carry a small clock from the capture machine’s window overlay.

## Repeating the capture

The recorded reference facts can be reused directly. To collect new ones, sign in with a synthetic test account, use Chrome at 100% zoom with an inner size of 1920 × 1072, and repeat the Method steps for the six pages above. Record the capturer, date, viewport, page state and any masked fields, keep the downloaded files outside the repository, and run `finish-layout.sh --reference-json` after copying the new `reference.json` and `shots-ref/` here.

A refused command, an empty room, populated automations and the 390 × 844 Home, Rooms and device pages require separate reference captures. The [evidence index](../README.md) lists the workflows without layout measurements.
