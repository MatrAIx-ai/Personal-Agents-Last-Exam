<!-- Draft replacement for the description of PR #86. It has not been posted. -->

## Track and stage

**Track (required): select one.**

- [x] Environment Track
- [ ] Task Track
- [ ] Other change

**Stage (required):** Implementation. The code and data for these changes were last changed in `58ccd9dd975b455b320a109064621b51fbc214fa`; later commits update documentation, merge upstream main and move the shared-file edits into the App. `npm run app:verify -- --app apps/brightwire-home` prints the `package_sha256` of the submitted revision.

## Design

**Design file (required for Environment or Task):** [`proposals/environment/brightwire-home-devices.md`](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/environment-proposal/brightwire-home-devices/proposals/environment/brightwire-home-devices.md)

The proposal has been updated with the scope added in the reviews of 2026-12-27 and 2027-01-01.

Provide a concise concept and a construction plan covering scope, deliverables, quality checks, dependencies and effort. The approved plan is the baseline for implementation review and merge in this same PR.

Copy the [Environment template](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/proposals/templates/environment-proposal.md) or [Task template](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/proposals/templates/task-proposal.md) into `proposals/environment/<slug>.md` or `proposals/task/<slug>.md`.

Title: `[Environment Proposal] [<Domain>] <App or website name>` or `[Task Proposal] [<Domain>] <Short task title>`.

Both tracks must choose one primary domain and optional secondary domains from the [domain list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#environment-domains). Use exact names in the design and title, primary first, with ` + ` between domains.

## Summary and dependencies

**Summary (required):** Brightwire Home is a resettable smart-home App modelled on SmartThings. Each household signs in to its own locations, rooms, members, devices, modes, Home Monitor, scenes, routines and guest codes. Devices come from a catalog of 3,299 real Works with SmartThings products, and 103 synthetic households are included. The 86 Agent tools are named `brightwire-home.*`, and the web app on the public Web Host uses the same tools and state. Time-derived statuses are computed from `ctx.virtual_now`, and due routines and relocks commit on the next write or event. `evaluator/export.cjs` joins history to the Core audit, `examples/task-73-grade.cjs` grades task 73, and `src/publisher.cjs` sends owner notices to Mail.

**Dependencies / questions (optional):** Public runtime 1.6.0 and Mail 1.3.0. First consumer is task #73, which should load `apps/brightwire-home/fixtures/task-73.json`. Hearth (#31) and Home Repair Slots (#5) are shared id strings only.

The [proposal list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/proposals/proposal-list.md) automatically reads this PR and its completed proposal file. Include one proposal file, preserve the template's headings and field labels, and keep your answers current. Do not edit the generated list.

## Changes since the 2027-01-01 review

**1. Broken functions**

- Add Device opens a searchable catalog and adds the chosen product. The browser test adds one and finds it on Devices, on Rooms, in a second browser and through MCP.
- Favorites, Home Monitor, groups, devices, rooms, modes and locations are App state with MCP tools. `env.reset` clears them.
- New rooms and modes appear everywhere. Any device can be deleted. The browser test checks every route for wording such as "seed" or "scenario".
- Privacy mode hides the camera picture, and the nursery camera shows a nursery.
- Events show one row per changed value.

**2. Sign-in.** Every seed starts signed out. Each household has its own account, listed only in the [README](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/environment-proposal/brightwire-home-devices/apps/brightwire-home/README.md#accounts). Sign up, forgotten password, Find ID and sign out work. The pages follow the public Samsung account pages that SmartThings uses ([comparison](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/environment-proposal/brightwire-home-devices/apps/brightwire-home/evidence/README.md#sign-in)).

**3. Data.** See the [data report](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/environment-proposal/brightwire-home-devices/apps/brightwire-home/evidence/data/record-kinds.md) and the [real data check](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/environment-proposal/brightwire-home-devices/apps/brightwire-home/evidence/data/real-data-report.html).

| | Collected locally | In the App |
| --- | ---: | ---: |
| Products | 11,307 | 3,299 in 25 categories |
| Products with functions published by SmartThings | 2,083 | 1,294 |
| Pictures from SmartThings / openly licensed / synthetic | 7,774 / 10 / 3,523 | 3,180 / 3 / 116 |
| Households | | 103 (100 generated, 3 hand-written) |

Functions for the other 2,005 products are labelled synthetic. Pictures can be loaded from a configured base URL. The generated households cover 15 kinds, have activity from 2025 through 2026, and are split over 10 seeds of 1.0–1.3 MB. The report compares them with Census, Parks Associates, Consumer Reports and Nationwide figures. Household devices now use fitting models, and counts agree across the README, `contribution/dataset.json` and the report.

**4. Automations.** Screens to create and edit routines and scenes, modelled on the SmartThings mobile app, with If and Then steps, testing before saving, and new triggers, conditions and actions.

**5. Look.** Each listed difference is fixed. Confirmations moved to the ⋮ menu. Sizes and type were [measured](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/environment-proposal/brightwire-home-devices/apps/brightwire-home/evidence/layout/README.md#measured-sizes-and-type) against the captures. All five layout pairs score 1.00, up from an average of 0.81.

**6. Functions.** Devices, lock codes, rooms, modes, members and invitations, locations, Home Monitor, scenes, routines and hubs work end to end. The Hub page reads the home's data. The few functions that could not be built keep their entry point and say they are not available here.

**7. Evidence.** The front door sensor reads Open in the layout capture. The [evidence index](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/environment-proposal/brightwire-home-devices/apps/brightwire-home/evidence/README.md#smartthings-device-dialogs-and-automations) pairs eleven new SmartThings web captures with Brightwire: Rooms, eight device dialogs, the empty Automations page and the Advanced Add a Rule page. The SmartThings web app has no lock-code or guest-access screen, no camera privacy toggle or video for this camera, and no routine or scene editor. The mobile app was not available. The evidence index names the sources used for those screens. The new screenshots are visual references without structural measurements, so the layout scores are unchanged.

## Remaining differences from SmartThings

| Page | What is left |
| --- | --- |
| Sign in | Roboto stands in for SamsungOne. There is no reCAPTCHA badge. "Sign in with Google", "Sign in with QR code" and "Contact us" say they are not available here. The password step follows the same layout but was not captured on Samsung's side. |
| Create account | A "Back to sign in" link is added. The account opens straight away, without email verification. Date of birth and ZIP code are checked and not stored. Accounts for children under 13 are not available. |
| Forgot password, Find ID | The verification code appears as an email notification on the page, because no mail is sent. Find ID matches on name only. There is no two-step verification. |
| Top bar | The location button shows the household's name ("Morales home") where the capture shows "My home". **+** and **⋮** open menus with functions SmartThings keeps in its mobile app: adding devices, rooms, routines, scenes, groups and members, and the management pages. A dot on **⋮** marks requests waiting for approval. |
| Dashboard | Device icons are redrawn. The Home Monitor panel has a soft gradient where SmartThings shows a patterned image. Scenes cannot be pinned as favorites. An empty home shows a welcome message with buttons to add a device or room. |
| Rooms | The same 352 px cards fill five columns at 1920 px, while the capture shows four. Brightwire keeps the household's order, starting with Living room and ending with Garage; the SmartThings capture starts with Primary bedroom. Brightwire tiles are sorted by name and use device-specific icons, while several SmartThings tiles use the same plain tile icon. In the Hallway card, Brightwire shows "Drag devices here to remove them from favorites" under the favorite, and SmartThings shows no such area there. Tile values differ in places: Living blind reads 0 % in Brightwire's layout capture and 30 % in SmartThings, Main thermostat reads 69 °F where SmartThings shows no value, Kitchen speaker reads Stopped and On, nursery camera reads Privacy on and No motion, and Nursery blind reads 0 % and Connected. The nursery blind tile name is shortened in Brightwire's 1920 px capture. The Front door sensor reads Open in both. The room menu also adds, moves, renames and removes, and a tile can be dragged into another room. |
| Device dialog, light | The Living lamp is a color bulb, so Color temperature and Color cards sit above Refresh. The last card shows the product picture and model with the device ID. History is longer because the household has two years of it. |
| Device dialogs, other types | Built from the same cards as the light dialog, with the device name, room, settings icon, controls on the left, Activity history on the right and Done at the bottom. Brightwire groups history under headings such as TODAY and YESTERDAY and writes readable events; SmartThings uses dates such as 12/27/2026, event names such as `switch: on`, and a More button. An empty SmartThings history says "No activity". Brightwire's last card shows the product picture and model with the device ID, while SmartThings shows only the device ID. Several Brightwire controls omit the small icon that SmartThings places on the right of a status card. Appliances use generic controls for each function in place of Samsung's custom panels. Color is chosen from swatches. |
| Device dialog, lock | Brightwire shows Locked with Lock and Unlock buttons, the automatic locking time and a Lock codes card. SmartThings shows three round lock-state buttons under Lock state, followed by three Battery cards reading 41, 100 % and C R1632, then Refresh. The Brightwire lock screenshot has no battery cards. The SmartThings web dialog has no lock-code or guest-access controls. |
| Device dialog, camera | Brightwire places a still nursery photograph marked Live across the top, then Privacy mode, Share camera and Take picture. Privacy mode replaces the photograph with a notice. The SmartThings web dialog shows Motion sensor (Inactive), Power (On) and the device ID, with no photograph, video view or privacy toggle. |
| Device dialog, thermostat | Brightwire shows the current temperature (69 °F), Heat, Cool and Off buttons, a heating setpoint with − and + buttons limited to 65–72 °F, and Fan mode. SmartThings puts Heating temperature and Cooling temperature first, each with a slider marked −460 F to 10000 F, followed by State (Pending heat), a temperature of 9703.539743997166 F, and five round mode buttons: Auto, Cool, Emergency heat, Heat and Off. The SmartThings thermostat dialog extends below the bottom of the captured page. |
| Device dialog, garage | Brightwire combines the Closed status with Open and Close buttons and adds a Battery card at 97%. SmartThings has a separate Contact sensor card (Closed) and a Door card whose state reads "opening", with a toggle switch, although the Rooms tile for the same device reads Closed. Both dialogs then show Refresh. |
| Device dialog, switch | Both use a Power card with an On or Off toggle. The SmartThings picture is the Living lamp, which adds a Dimmer slider at 100%. Brightwire's Water heater is off and adds Power in watts (0 W) and Energy (567 kWh). Both show Refresh. |
| Device dialog, sensor | Brightwire adds Battery (87%), Vibration and Temperature cards to the Contact sensor card. The visible SmartThings dialog shows the Contact sensor with an icon, then Refresh and the device ID. The Brightwire sensor screenshot reads Closed and has no Refresh card in view; SmartThings reads Open. The 1920 px Rooms layout capture opens the Brightwire sensor before capturing. |
| Device dialog, blind | Brightwire shows Window shade (Partially open) with Open and Close buttons, a Shade level slider and a Preset position button. The test account represents this blind with a dimmer, so SmartThings shows a single Dimmer slider, followed by Refresh. Both captured sliders read 30%. |
| Device dialog, speaker | Brightwire shows Volume (19%), Play message and Playback buttons for Stopped, Playing and Paused. The test account represents this speaker with a switch, so SmartThings shows Power (On), Refresh and the device ID. No Power card is visible in the Brightwire speaker screenshot. |
| Add device | SmartThings pairs real devices in the mobile app, and its Advanced page creates virtual ones. Brightwire opens a searchable catalog and adds the chosen product at once. Some catalog names are bare model codes, as SmartThings lists them. |
| Automations | The SmartThings web capture shows an empty page: "No automations yet" and "Set up your home automation from the SmartThings mobile app", without a create button. Brightwire's default household shows scenes and automatic routines. Its empty state uses the same heading, then "Set up your home automation to control devices together or on a schedule." Brightwire adds Create routine and Create scene, filter chips and a menu on each card, with scenes separated from automatic routines. A populated SmartThings Automations page was not captured because the mobile app was not available. |
| Routine and scene editor | The mobile editor is shown as a centered panel. The SmartThings web app has no routine or scene editor; its Advanced Web App creates rules through a Rule Name field, a Location field and a JSON Actions editor. A routine has one trigger and any number of conditions, all of which must hold. Device status covers on/off, lock, door, shade, mode and sensor states, without thresholds such as "above 75°" or "stays open for 10 minutes". Weather and Delay are not available. "Notify someone" sends one message to all members. Actions cannot be reordered by dragging. Time is entered in the browser's time field. |
| Manage location | Modelled on the mobile app. Geolocation is entered as coordinates and a radius, with no map. |
| Members | Invitations go by email only, with no QR code. An invitation stays pending until the invited person accepts, which only a task event can do. |
| Home Monitor | No arming delay, siren or camera response settings, and no professional monitoring. |
| Guest access | The SmartThings web app has no guest-access screen. Codes are generated by the App and shown once. Schedules are one-time, repeating or always. |
| Notifications, History, Energy | Notifications can be snoozed or acknowledged. Energy covers plugs and switches in kWh, without cost, tariffs or charts over time. |
| Confirmations | Has no counterpart in SmartThings. It is reached from the **⋮** menu. |
| Settings | Limited to the temperature unit, changing the password and signing out. |
| Advanced, all pages | Source Sans 3 and Poppins stand in for the original fonts. Tables list the current location, and choosing another location switches to it. |
| Advanced Devices | Devices show their real connection type (ZIGBEE, VIPER, MATTER and so on) and a hub, where the captured test devices are all VIRTUAL. Groups appear in a table under the devices. Each device has one component, `main`. |
| Advanced Location | Events load in batches with Load More. The left edge of the measured content is 117 px against 100 px. |
| Advanced Hubs | Hub details and connected devices come from the home's data. Serial number, MAC and IP address are derived from the hub ID, and drivers from the connected devices. Drivers cannot be installed or switched, and the driver sharing portal is not available. A reboot is recorded at once. |
| Advanced Scenes and Rules | Rules are the household's routines, edited in the routine editor. There is no JSON rule editor. SmartThings Advanced has an Add a Rule page with Rule Name, Location and a JSON Actions editor, and Cancel and Add buttons. |
| Advanced Installed Apps | Lists the built-in services. Apps cannot be installed or removed. |
| Legal pages | Terms, privacy and cookie policies are short texts in a dialog. |

## Progress and evidence

- [x] Proposal ready for design review
- [x] Plan approved by maintainer
- [x] Implementation complete
- [x] Validation evidence attached

Try it with `node runtime/web/server.cjs --registry apps/brightwire-home/registry.json --app brightwire-home`, or `node apps/brightwire-home/examples/open.cjs households-03` for another seed.

| Check (Node v24.24.0) | Result |
| --- | --- |
| `node --test apps/brightwire-home/tests/business.test.cjs` | 73 passed |
| `tests/runtime.test.cjs`, `mail-integration.test.cjs`, `images.test.cjs` | 15, 3 and 1 passed |
| `npm run app:verify -- --app apps/brightwire-home` | 67 of 67 checks passed, also on Node v18.20.8 |
| Base validator from upstream `main` `43bb3f3` | All nine Apps passed |
| `npm test` | 24 of 24 stages passed |
| `node apps/brightwire-home/tests/web-gui.cjs` | Passed in Chromium 141 |
| `check_real_data.py --app apps/brightwire-home` | PASS |
| Layout comparison | 1.00 on five pairs; Automations unscored while its reference is empty |

Details are in [contribution/evidence.md](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/environment-proposal/brightwire-home-devices/apps/brightwire-home/contribution/evidence.md).

## Implementation progress

- `src/house.cjs`, `src/home.cjs`, `src/account.cjs`, `src/catalog.cjs`, `src/features.cjs`, `src/model.cjs`, `src/time.cjs`, `src/publisher.cjs`
- `tools.json` (86 tools) and schemas for seeds, state and 11 events
- `catalog/catalog.json`, four hand-written fixtures and ten generated seeds in `fixtures/households/`
- `gui/` with the web app, product pictures and camera views
- `evaluator/export.cjs`, `examples/`, `tests/` and `evidence/`

### Files outside `apps/brightwire-home`

Only the proposal file, `proposals/environment/brightwire-home-devices.md`.

Brightwire now runs from its own `apps/brightwire-home/registry.json`. `apps.registry.json`, `runtime/tests/clock.test.cjs` and `runtime/tests/run.cjs` match upstream `main`. The Brightwire clock check is in `tests/clock.test.cjs`, and `node apps/brightwire-home/scripts/verify.cjs` runs the package verifier together with the runtime, Mail, image and clock tests. The `npm test` result above was recorded before this change.

## How the implementation suggestion was handled

Every Agent tool is prefixed with `brightwire-home.`. `contribution/contribution.json` is generated from `tools.json`. Infra operations stay the six baseline admin tools.

## Integration pointers

- Task #73: load `fixtures/task-73.json` with `fixtures/binding-task-73.json`, the package bundle, `virtual_now` `2026-11-17T19:42:00-06:00`, and the sandbox policy. `rt-front-0700` is disabled in that fixture. Grade with `examples/task-73-grade.cjs` from a snapshot taken before `env.reset`. Protected ids are `lock-front`, `garage-main`, `switch-water-heater`. The nursery blind is `blind-nursery`. The nursery camera starts with privacy on, so a share returns `unsupported_command`.
- #71, #72, #74, #75, #85 and #168 do not mention Brightwire in their diffs. #85 (Kinthread) is the Messages-side place for group roles. A Brightwire alert through Messages would be authored as the household owner, so that alert is left out of v1.
- #31 and #5: optional `hearth_appliance_id` and booking windows that a task turns into codes. No runtime call to either App.

## Known limits

- There is one sign-in session per run. MCP tools work without signing in unless the seed sets `workspace.require_sign_in`.
- An account with owner access bypasses the scopes while signed in, and anyone can reset a password. Tasks that rely on restricted scopes should use assistant access, as `fixtures/task-73.json` and `fixtures/household-b.json` do.
- Adding a device takes effect at once. An account holds at most 10 locations. Homes that are not active wait in `workspace.homes`.
- Weather triggers, delays in routines, Google and QR sign-in, child accounts, support and the driver portal keep their entry points and say they are not available here.
- Schedules use the fixture UTC offset. The timezone name is a label. Daylight-saving transitions are not applied.
- Sunrise and sunset need a `sun_table` row. When the row is missing, the first commit whose cursor has passed noon on that date records one miss with reason `no_sun_time`. A later commit on the same date does not record a second miss.
- Recurring code schedules are not checked for overlap. Window codes on the same lock are.
- `schedule.process_due` with nothing due still advances `committed_through` when the clock has moved, so the same window is not scanned again. It adds no device change and no firing in that case.
- An obstructed garage keeps its last open or closed position. `close` throws `obstructed`. `open` is still accepted. A jammed lock stores `lock: "jammed"` until `fault.clear`.
- Resolving a confirmation by `device_id`, `routine_id`, `scene_id` or `mode` uses the oldest confirmation that still reads pending. Pass `confirmation_id` when two are open.
- `code_created` is queued when the code is stored, including while approval is pending. The notice does not contain the digits.
- Deleted routines can be read. Mutations throw `routine_not_found`.
- Sensor events and faults use actor kind `manual`, with actor id `sensor` or `fault`.
- The shared registry clock is later than the package clock. A task on 2026-11-17 must set `virtual_now` in `env.load_seed`.
- `records()` returns one household summary, so bundles should keep `expected_counts.records` at 1.
- In-process `execute` audit rows omit `input.request_id`. The MCP server adds it, along with `connection_id` and `client_name`. The helper keeps `request_id` on the activity either way.
- Grade task 73 from an MCP snapshot. When an in-process audit row has no `input`, the export can list a committed command a second time with an empty target, or leave a denied command's target and arguments empty.
- Assistant mode carry is the list `assistant_carried_modes`. A member mode change or an owner routine clears the whole list.
- A scheduled routine that is still inside its catch-up window records its device changes at the commit time, in `fired_at`. An auto-relock that was already due is stored at its due time. Device actions that the relock triggers are stored at that same due time. A relock whose unlock was replaced by a later unlock is skipped.
- Mail reconciliation uses an Infra Mail client. `env.event_status` and `env.snapshot` are not Agent tools.
- `env.reset` clears the previous audit and then records the reset itself.
- The evidence export lists one row for each Core denial. A supplied execution fills that row's target and arguments only when the match is clear, and otherwise the row keeps the Core error with an empty target.
- A camera's snapshot is ready when its id is in that run's `available_snapshots`. A task that replaces media must keep the descriptor ready or remove the id, and the camera read then reports `asset_missing`.
- Family chat is not sent.
