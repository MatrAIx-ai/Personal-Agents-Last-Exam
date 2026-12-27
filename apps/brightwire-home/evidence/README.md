# Brightwire Home GUI evidence

The layout run measured the rebuilt Brightwire GUI against the SmartThings reference captured on 2026-12-27. It used Chrome 156.0.8078.47 on the shared Host, a fresh sandbox run named `bw-layout` and the default Morales household. Both sides used a 1920 × 1072 viewport at a device pixel ratio of 1.

The SmartThings reference account is synthetic. It was created fresh for this capture and held only test devices. Nothing in it belonged to a real home. On 2026-12-07 its “My home” location was filled to match the default household: six rooms and thirteen virtual devices with the same names and rooms. Chrome’s Save page dialog does not open on the capture machine, so each of the six pages was measured live in the signed-in console with the layout skill’s facts function, and DevTools saved a full-page picture of each. The Owner name, location and device identifiers and the account avatar are removed. [Capture record](layout/CAPTURE.md) · [Reference facts](layout/reference.json) · [Reference pictures](layout/shots-ref/) · [Side-by-side report](layout/report/index.html)

## Header surfaces

Brightwire keeps the two SmartThings headers where the reference measurements place them. Home, Rooms, the device dialog and Automations use the white 75 px bar of the SmartThings web app (`/location/<id>`). Devices and Activity use the blue 64 px bar of the Advanced Web App (`/advanced`). The reference captures for those two pages report a 64 px bar with background `#006bea`. The other four report a 75 px bar. The navigation links are the same on every page. [Layout run](layout/README.md)

## Desktop layout pairs

| Workflow | Brightwire state | SmartThings reference | Score |
| --- | --- | --- | ---: |
| Home overview | [Home](layout/shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg) with mode, floor plan and room summaries | [Location dashboard](layout/shots-ref/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg) | 0.65 |
| Devices by room | [Rooms](layout/shots-app/rooms-5d88c569d2370098e73150849dfd00558e22d05eb827ee0e2cfa3e4dc01e2227.jpg) with the floor plan collapsed | [Rooms tab](layout/shots-ref/rooms-5d88c569d2370098e73150849dfd00558e22d05eb827ee0e2cfa3e4dc01e2227.jpg) | 0.75 |
| Devices by type | [Devices](layout/shots-app/devices-ade15a1287dabe92c77ad32bbfada2ba4f6593433011b090530bd2fa0d86d8a0.jpg) with all types visible | [Advanced Devices tab](layout/shots-ref/devices-ade15a1287dabe92c77ad32bbfada2ba4f6593433011b090530bd2fa0d86d8a0.jpg) | 0.97 |
| Device detail | [Living lamp](layout/shots-app/device-263a4dbe41488fb87214b0032339dbb9f0c8da14c16dfcf13084bf3c2552eca5.jpg) at 100% with history in the dialog | [Living lamp open over Rooms](layout/shots-ref/device-263a4dbe41488fb87214b0032339dbb9f0c8da14c16dfcf13084bf3c2552eca5.jpg) | 0.74 |
| Household history | [Activity](layout/shots-app/activity-0651863bf5d902262b17c4621ec340544ff016752543d99a92d7d22872d8a455.jpg) with device events and seven-day energy use | [Advanced location summary and event history](layout/shots-ref/activity-0651863bf5d902262b17c4621ec340544ff016752543d99a92d7d22872d8a455.jpg) | 0.92 |

The average over five scored pairs is 0.81 against a 0.50 pass mark, from the 2026-12-27 reference with favourites populated. The tool reports the six-pair run as incomplete because the Automations reference has no comparable content. Rooms and Device lose points on card height: SmartThings stacks room tiles in columns and Brightwire shows equal-height room cards. [Per-page measurements](layout/README.md#scores)

## Workflow coverage outside the scores

| Workflow | Layout coverage and reason |
| --- | --- |
| Scenes and routines | Unmeasured for content. [Brightwire Automations](layout/shots-app/scenes-6dd792f8896c88b5293e4f1c707dd9275f02563e623d44f29db48ad68be056b3.jpg) has scene and routine controls. The reference account’s [Automations page](layout/shots-ref/scenes-6dd792f8896c88b5293e4f1c707dd9275f02563e623d44f29db48ad68be056b3.jpg) is empty. SmartThings creates routines and scenes only in its mobile app. A Rules API rule added in the Advanced Web App did not appear on that page and was removed. |
| Confirmations | N/A. SmartThings has no page for pending approvals. Its notifications list provides no queue of requests awaiting a decision. Brightwire builds [Confirmations](../contribution/gui-confirmation.png) from the same navigation, cards, buttons and status components as the paired pages. It is outside both pair lists. |
| Guest codes and schedules | Unmeasured. The reference capture opened a lamp. It contains no lock-code form or schedule editor. |
| Camera sharing and stopping a session | Unmeasured. The device reference contains a lamp control panel with no camera session. |
| Lock and unlock controls | Unmeasured. The single device-detail reference shows a dimmer with no door controls. |
| Thermostat adjustments | Unmeasured. The lamp capture contains no temperature target or climate mode. |
| Blind positioning | Unmeasured. The lamp capture contains no blind position control. |
| Garage door operation | Unmeasured. No garage door panel was captured in SmartThings. |
| Switch control | Unmeasured as a separate device panel. The reference control surface is a dimmable light. |
| Sensor readings | Unmeasured. No read-only sensor detail page was captured. |
| Speaker announcements | Unmeasured. The reference device panel contains no speaker controls. |
| Creating a scene | Unmeasured. The reference Automations capture contains no editor or action selector. |
| Scheduling a routine | Unmeasured. No trigger, condition or schedule editor was captured. |
| Running an automation | Unmeasured. The reference account had no automation to run and no action receipt. |
| Energy details | Unmeasured. The reference location history capture contains no per-device energy breakdown. |
| Alert snooze and acknowledgement | Unmeasured. The reference dashboard capture contains no alert interaction. |
| Changing home mode | Unmeasured as a transition. The dashboard comparison records the initial location view only. |
| Floor plan navigation | Unmeasured. The paired Rooms view shows the device grid with the Brightwire plan collapsed. |
| Refused device command | Unmeasured. No reference error state was captured. |
| Empty room | Unmeasured. There is no reference capture of a room with zero devices. |
| Home at 390 × 844 | Unmeasured. The reference dashboard was captured at desktop width only. |
| Rooms at 390 × 844 | Unmeasured. The reference Rooms tab was captured at desktop width only. |
| Device detail at 390 × 844 | Unmeasured. The reference lamp dialog was captured at desktop width only. |

## Verified package

The verifier passed all 49 checks on the tracked package at `e4ff605`, the App commit that the layout run measured. Its `package_sha256` was `661ed1a8436a61aadfb8c97e247f7de8d85adcff9c3c590efdd8f9c5d0124f81`. The digest covers every file in the App directory, so a later commit that changes the evidence has its own digest. The final verification commit message records the digest of the finished checkout, including its locally generated report.

## Browser verification

The browser test exercises navigation and reload, external writes appearing in an open device dialog, stale-write recovery, preserving a guest-code draft across a mode change, guest-code schedules in two households, speaker announcements, camera sharing, alerts, scene actions and approval receipts. Its 390 × 844 checks cover horizontal overflow. It also checks that a failed read after an unlock request can recover with one confirmation and one notice.

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome
node apps/brightwire-home/tests/web-gui.cjs
node apps/brightwire-home/tests/web-gui.cjs --update-screenshots
```

The second command updates the [Rooms screenshot](../contribution/gui-rooms.png) and [pending request screenshot](../contribution/gui-confirmation.png).
