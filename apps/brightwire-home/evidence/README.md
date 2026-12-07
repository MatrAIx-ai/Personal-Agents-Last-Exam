# Brightwire Home GUI evidence

The layout run measured Brightwire at `04c89d4` on 2026-12-07. It used Chrome 156.0.8078.47 on the shared Host, a fresh sandbox run named `bw-layout` and the default Morales household. Both sides used a 1920 × 1072 viewport.

The SmartThings reference account is synthetic. It was created fresh for this capture and held only test devices. Nothing in it belonged to a real home. On 2026-12-05, its “My home” location had four rooms and eight devices. The signed-in capture retained layout facts for six pages. No reference screenshots were taken. [Capture record](layout/CAPTURE.md) · [Reference facts](layout/reference.json)

## Desktop layout pairs

| Workflow | Brightwire state | SmartThings reference | Score |
| --- | --- | --- | ---: |
| Home overview | [Home](layout/shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg) with mode, floor plan and room summaries | Location dashboard | 0.9743 |
| Devices by room | [Rooms](layout/shots-app/rooms-5d88c569d2370098e73150849dfd00558e22d05eb827ee0e2cfa3e4dc01e2227.jpg) with the floor plan collapsed | Rooms tab | 1.0000 |
| Devices by type | [Devices](layout/shots-app/devices-ade15a1287dabe92c77ad32bbfada2ba4f6593433011b090530bd2fa0d86d8a0.jpg) with all types visible | Advanced Devices tab | 1.0000 |
| Device detail | [Living lamp](layout/shots-app/device-263a4dbe41488fb87214b0032339dbb9f0c8da14c16dfcf13084bf3c2552eca5.jpg) at 100% with history in the dialog | Living Room Lamp open over Rooms | 0.9956 |
| Household history | [Activity](layout/shots-app/activity-0651863bf5d902262b17c4621ec340544ff016752543d99a92d7d22872d8a455.jpg) with device events and seven-day energy use | Advanced location event history | 1.0000 |

The average over five scored pairs was 0.994 against a 0.50 pass mark. The tool reports the six-pair run as incomplete because the Automations reference had no comparable content. [Per-page measurements](layout/README.md#scores)

## Header surfaces

Brightwire keeps the two SmartThings headers where the reference measurements place them. Home, Rooms, the device dialog and Automations use the white 75 px bar of the SmartThings web app (`/location/<id>`). Devices and Activity use the blue 64 px bar of the Advanced Web App (`/advanced`). The reference captures for those two pages report a 64 px bar with background `#006bea`. The other four report a 75 px bar. The navigation links are the same on every page. [Layout run](layout/README.md)

## Workflow coverage outside the scores

| Workflow | Layout coverage and reason |
| --- | --- |
| Scenes and routines | Unmeasured for content. [Brightwire Automations](layout/shots-app/scenes-6dd792f8896c88b5293e4f1c707dd9275f02563e623d44f29db48ad68be056b3.jpg) has scene and routine controls. The reference account’s empty Automations page had no tiles or list to compare. |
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

The verifier passed 49 checks on the tracked package at `04c89d4`. Its `package_sha256` was `a90f5ccc5bbd040134f32a6a37452e089116e4d0d4b5781cb757b2b9dc6bc231`. The digest covers every file in the App directory. Verification of the evidence checkout at `6f9f930`, including the generated report, returned `f79008b761e2afb3d9895c98907299579a1cf8db94f72d2b579a6fac245d0cd5`. The final verification commit message records the digest from verification of the finished checkout, including its locally generated report.

## Browser verification

The browser test exercises navigation and reload, external writes appearing in an open device dialog, stale-write recovery, preserving a guest-code draft across a mode change, guest-code schedules in two households, speaker announcements, camera sharing, alerts, scene actions and approval receipts. Its 390 × 844 checks cover horizontal overflow. It also checks that a failed read after an unlock request can recover with one confirmation and one notice.

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome
node apps/brightwire-home/tests/web-gui.cjs
node apps/brightwire-home/tests/web-gui.cjs --update-screenshots
```

The second command updates the [Rooms screenshot](../contribution/gui-rooms.png) and [pending request screenshot](../contribution/gui-confirmation.png).
