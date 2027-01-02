# Brightwire Home evidence

- [Layout comparison](layout/README.md) and the [side-by-side report](layout/report/index.html)
- [Data report](data/record-kinds.md) and the [real data check](data/real-data-report.html)
- [Remaining differences from SmartThings](differences.md)
- [Test results](../contribution/evidence.md)

## Header surfaces

The web app uses the 75 px bar of the SmartThings web app (`/location/<id>`), with Dashboard, Rooms, Automations, Beta, +, ⋮ and the location name. The Advanced pages use their own blue 64 px bar (`#006bea`) with only the title and the account avatar, as on `/advanced`.

## Desktop layout pairs

Measured on 2027-01-02 at 1920 × 1072 against the SmartThings reference captured on 2026-12-27 from a synthetic test account. [Capture record](layout/CAPTURE.md) · [Reference facts](layout/reference.json)

| Brightwire | SmartThings | Score | Raw similarity |
| --- | --- | ---: | ---: |
| [Dashboard](layout/shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg) | [Location dashboard](layout/shots-ref/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg) | 1.00 | 0.994 |
| [Rooms](layout/shots-app/rooms-5d88c569d2370098e73150849dfd00558e22d05eb827ee0e2cfa3e4dc01e2227.jpg) | [Rooms tab](layout/shots-ref/rooms-5d88c569d2370098e73150849dfd00558e22d05eb827ee0e2cfa3e4dc01e2227.jpg) | 1.00 | 0.972 |
| [Advanced Devices](layout/shots-app/devices-ade15a1287dabe92c77ad32bbfada2ba4f6593433011b090530bd2fa0d86d8a0.jpg) | [Advanced Devices](layout/shots-ref/devices-ade15a1287dabe92c77ad32bbfada2ba4f6593433011b090530bd2fa0d86d8a0.jpg) | 1.00 | 0.997 |
| [Living lamp dialog](layout/shots-app/device-263a4dbe41488fb87214b0032339dbb9f0c8da14c16dfcf13084bf3c2552eca5.jpg) | [Living lamp dialog](layout/shots-ref/device-263a4dbe41488fb87214b0032339dbb9f0c8da14c16dfcf13084bf3c2552eca5.jpg) | 1.00 | 0.978 |
| [Advanced location page](layout/shots-app/activity-0651863bf5d902262b17c4621ec340544ff016752543d99a92d7d22872d8a455.jpg) | [Advanced location page](layout/shots-ref/activity-0651863bf5d902262b17c4621ec340544ff016752543d99a92d7d22872d8a455.jpg) | 1.00 | 0.979 |

The average is 1.00 against a 0.50 pass mark. The run is reported as incomplete because the Automations reference is empty. Before capturing, `tests/layout-capture.cjs` opens the front door sensor, which reads Open in the reference.

## Sign-in

The public pages that my.smartthings.com redirects to on account.samsung.com were captured on 2027-01-02 at 1440 × 900, without an account. Each picture shows SmartThings on the left and Brightwire on the right.

[Sign in](signin/sign-in.jpg) · [Create account](signin/create-account.jpg) · [Terms](signin/terms.jpg) · [Account details](signin/details.jpg)

The form column is 360 px wide on both. Buttons are 44 px high with a 22 px radius, 17 px bold text and the fill `#387aff`. The heading sits at y 213 against 210 and the Next button at y 515 against 514.

## Captures still to add

These need the SmartThings test account or the SmartThings mobile app. Cover personal details before adding them.

### Automations

- **TODO:** Create a few routines and scenes in the SmartThings mobile app, then recapture the Automations page on the web so that [Brightwire Automations](layout/shots-app/scenes-6dd792f8896c88b5293e4f1c707dd9275f02563e623d44f29db48ad68be056b3.jpg) can be scored.
- **TODO:** Capture the mobile screens that create and edit a routine and a scene, to pair with [If](screens/routine-if.jpg), [Time](screens/routine-time.jpg), [Then](screens/routine-then.jpg), [Edit routine](screens/routine-edit.jpg) and [Edit scene](screens/scene-edit.jpg). The editor currently follows public guides and community screenshots, including [this community thread](https://community.smartthings.com/t/285076).

### Device dialogs

- **TODO:** Lock dialog, to pair with [Front door](screens/dialog-lock.jpg).
- **TODO:** Lock code or guest access form, to pair with [Add lock code](screens/guest-code-form.jpg) and [Guest access](screens/access.jpg).
- **TODO:** Camera dialog, to pair with [the nursery camera](screens/dialog-camera.jpg) and [privacy mode](screens/dialog-camera-privacy.jpg).
- **TODO:** Thermostat dialog, to pair with [Main thermostat](screens/dialog-thermo.jpg).
- **TODO:** Garage door dialog, to pair with [Garage door](screens/dialog-garage.jpg).
- **TODO:** Switch dialog, to pair with [Water heater](screens/dialog-switch.jpg).
- **TODO:** Sensor dialog, to pair with [Front door sensor](screens/dialog-contact.jpg).
- **TODO:** Blind and speaker dialogs, to pair with [Living blind](screens/dialog-blind.jpg) and [Kitchen speaker](screens/dialog-speaker.jpg).

## Other pages

| Page | Brightwire | Reference |
| --- | --- | --- |
| Confirmations | [Pending request](../contribution/gui-confirmation.png) | N/A. SmartThings has no approval queue. The page uses the same components as the others and is reached from the ⋮ menu. |
| Add device | [Catalog](screens/add-device.jpg), [Product](screens/add-device-detail.jpg) | The public catalog at partners.smartthings.com. Three products are shown side by side in [`data/examples/`](data/examples/). |
| Manage location, Members, Home Monitor | [Location](screens/location.jpg), [Members](screens/members.jpg), [Home Monitor](screens/monitor.jpg) | These live in the SmartThings mobile app. The pages use the same components as the paired pages. |
| Advanced hub | [Hub](screens/advanced-hubs.jpg) | The test account has no hub. The page follows the Advanced location page, and the Advanced navigation follows public screenshots in [community thread 265581](https://community.smartthings.com/t/265581). |

## Browser verification

`tests/web-gui.cjs` drives the web app and checks each change through MCP. It passed on Node v24.24.0 with Chromium 141.0.7390.37.

- Sign-in refuses an unknown account and a wrong password. Password reset, sign out and sign up with an empty home work.
- 26 routes load directly, fit 390 px without horizontal scrolling, and show no internal wording such as "seed", "scenario" or "null".
- A device added from the catalog appears on Devices, on Rooms, in a second browser and through MCP. It can be favorited by dragging, switched, renamed, moved and grouped. A seeded device can be deleted.
- A new room appears on Rooms and a new mode in Current Mode. Events show one changed value per row and download as CSV.
- Device dialogs follow outside changes and recover from stale and lost writes. Privacy mode hides the camera picture. Sharing, lock codes, Home Monitor alarms, notifications, invitations, hub reboot and locations work.
- Routines and scenes are created, tested, edited, run, disabled and deleted.
- `env.reset` returns the browser to sign-in. An account with limited access gets a confirmation request. A generated household with two locations opens every page, device and routine.

```sh
node apps/brightwire-home/tests/web-gui.cjs
node apps/brightwire-home/tests/web-gui.cjs --update-screenshots
```

Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an installed Chrome. The second command updates the [Rooms](../contribution/gui-rooms.png) and [Confirmations](../contribution/gui-confirmation.png) screenshots.
