# SmartThings reference capture

Suraj Ranganath measured the SmartThings web app on 2026-12-05 in signed-in Chrome at 1920 × 1072. The reference account is synthetic. It was created fresh for this capture and held only test devices. Nothing in it belonged to a real home. Its location, “My home”, had four rooms and eight devices.

The capture used the layout skill’s `FACTS` script in the browser console. The saved facts use version 9, omit tab titles and replace device and location identifiers with `<id>`. No reference screenshots or saved webpages were retained. [Reference facts](reference.json)

| Page | Measured URL path | State |
| --- | --- | --- |
| Home | `/location/<id>` | Dashboard |
| Rooms | `/location/<id>/rooms` | Rooms tab |
| Devices | `/advanced/devices` | Advanced Web App device list |
| Device | `/location/<id>/rooms/device/<id>` | Living Room Lamp dialog over Rooms |
| Activity | `/advanced/locations/<id>` | Location event history |
| Scenes | `/location/<id>/installedapps` | Empty Automations page. Populated scenes and routines are unmeasured for content because the account had no automations. |

| Workflow outside the comparison | Reason |
| --- | --- |
| Confirmations | N/A. SmartThings has no page for pending approvals. Its notifications list shows notices and provides no approval queue. Brightwire uses the same navigation, cards, status receipts and buttons as the paired pages. |

## Repeating the capture

The recorded reference facts can be reused directly. To collect new reference facts from saved pages, sign in with a synthetic test account, use Chrome at 100% zoom and set the viewport to 1920 × 1072, the viewport the script uses for both sides in saved-page mode (`LAYOUT_WIDTH` and `LAYOUT_HEIGHT` change it).

1. Open each of the six paths above in the recorded state. To compare populated automation content in a new run, record which test scenes and routines are present.
2. Let each page settle. Save it with Chrome’s **Webpage, Single File** option as `st-home.mhtml`, `st-rooms.mhtml`, `st-devices.mhtml`, `st-device.mhtml`, `st-activity.mhtml` or `st-scenes.mhtml`.
3. Keep the files outside the repository. Record the capturer, date, viewport, page state and any masked fields for each page.
4. Run the saved-page command in the [measurement instructions](README.md#commands).

A refused command, an empty room and the 390 × 844 Home, Rooms and device pages require separate reference captures. The [evidence index](../README.md) lists the workflows without layout measurements.
