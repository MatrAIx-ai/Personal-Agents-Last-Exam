# Brightwire Home v1 evidence

Commands were run from the repository root on 2026-11-25. Public runtime 1.6.0, Core API 1.2.0, Brightwire Home 1.0.0. Mail used by the integration tests is the packaged Mail 1.3.0. `npm run app:verify -- --app apps/brightwire-home` prints `package_sha256`. The verification digest for the measured GUI revision appears below. The proposal file `proposals/environment/brightwire-home-devices.md` is unchanged. Its blob is `cfddc0d8f33af729322817b56620876474509d9d`.

`runtime/core` matches upstream main `a4bce023953061483c41de5a287ba5e43f4a5648`. Snapshot ids are checked in `src/model.cjs` against this package's `contribution/assets.catalog.json`. Each id in `available_snapshots` must be a ready `ui.snapshot`. A room icon is not accepted. The six snapshots name `bw-household-morales`. Icons, floor plans and snapshots stay on the reviewer surface. For that household, `assetReferences` requires each listed id, so `env.apply_event` cannot commit a bundle that drops one. A camera read reports `asset_missing` when the id is absent from that run's `available_snapshots`. When the media is missing, remove the id from `available_snapshots`. Households (b) and (c) list the same six ids. Agent resource discovery lists no images on the default household.

## Dataset coverage

From the repository root, run `node apps/brightwire-home/scripts/count.cjs` for the readable summary. Use `--json` for the full report or `--check` to compare it byte for byte with the expected report. It records fixture SHA-256 hashes, record keys, authoritative date fields, monthly distinct dates, clock times, shapes and gaps. All rows are synthetic. [Expected report](coverage.json)

| Fixture | Rows with solar | Dates with solar | Rows without solar | Dates without solar | Months without solar |
| --- | ---: | ---: | ---: | ---: | ---: |
| minimal | 1,204 | 730 | 474 | 239 | 23 |
| household-b | 1,151 | 730 | 421 | 230 | 23 |
| household-c | 1,317 | 730 | 587 | 265 | 24 |
| task-73 | 1,209 | 730 | 479 | 239 | 23 |
| All fixtures | 4,881 | 730 | 1,961 | 498 | 24 |

| Collection across fixtures | Rows | Distinct Chicago dates |
| --- | ---: | ---: |
| Activity | 1,710 | 498 |
| Routine firings | 4 | 1 |
| Code uses | 100 | 74 |
| Access codes | 6 | 2 |
| Switch energy intervals | 41 | 34 |
| Owner notices | 100 | 74 |
| Solar rows | 2,920 | 730 |
| Alerts, confirmations, sessions and announcements | 0 each | 0 each |

The bounds are 2025-01-01 and 2026-12-31 with either selection. Rows count each fixture as delivered, including the shared Morales history. Dates count once across fixtures. No rows were excluded. Without solar rows the longest global gap was six days, November 29 through December 4, 2025. December 2026 falls after the Morales and Adler cursors. The Chen activity covers that month. Solar rows use the NOAA equations and supply schedule data for all 730 days, with 180 distinct sunrise minutes and 183 distinct sunset minutes on the fixed household clock. All timestamped counts use America/Chicago civil time.

Load the household and its binding with `env.load_seed` at its `committed_through`, as shown in the README. In household B, `brightwire-home.devices.history` for `thermo-mom` returns Ruth switching to cooling at `2025-05-05T06:11:00-06:00` (`act-72`). In minimal, `brightwire-home.activity.list` includes Mateo opening the living blind to 100 at `2025-12-26T07:52:00-06:00` (`act-207`). In household C, `use-39` records a cleaner arriving five minutes before the code window on December 16, 2026. The front lock history shows the denial. In any fixture, `brightwire-home.rooms.list` with `{"date":"2025-06-21"}` returns sunrise `04:15` and sunset `19:29` in the household's fixed offset. Household B has 175 distinct activity shapes at 324 civil clock times. Minimal has 238 shapes at 326 times.

On Node v24.22.1, all 53 business tests and all 17 runtime, Mail and image tests passed with these fixtures. The example, the Chromium browser check and the coverage comparison passed. App verification passed 49 of 49 checks, and the repository suite passed 24 of 24 stages.

## App verification

```sh
npm run app:verify -- --app apps/brightwire-home
```

On Node v22.23.4 the command exited 0. The report is for app `brightwire-home` version `1.0.0`, runtime `1.6.0`, Core API `1.2.0`. All 49 checks passed: manifest, business, event example, Agent discovery, published tool schemas, Infra lifecycle, the host clock denial for the Agent, the MCP read, history load, event commit, duplicate event, reset and the unchanged package check.

The same command on Node v18.20.8 exited 0. All 49 checks passed for the same app, runtime and Core versions. The same command on Node v24.22.3 exited 0. All 49 checks passed.

## Repository suite

```sh
npm test
```

`npm test` is `node runtime/tests/run.cjs`. Node v22.23.4, Node v18.20.8 and Node v24.22.3 each passed 24/24 stages. The stages include `brightwire-home` and `brightwire-home-runtime`. Node 18 and Node 24 were the `node` binaries from `npx -p node@18` and `npx -p node@24`.

## App tests

```sh
node --test apps/brightwire-home/tests/business.test.cjs apps/brightwire-home/tests/images.test.cjs apps/brightwire-home/tests/mail-integration.test.cjs apps/brightwire-home/tests/runtime.test.cjs
node apps/brightwire-home/examples/run.cjs
```

Node v22.23.4: 66 passed, 0 failed (`tests/business.test.cjs` 49, `tests/images.test.cjs` 2, `tests/mail-integration.test.cjs` 3, `tests/runtime.test.cjs` 12). Node v18.20.8 and Node v24.22.3: the same 66 passed, 0 failed, through the `brightwire-home` and `brightwire-home-runtime` stages of `npm test`. The copied-package business stage reports 49 tests. `tests/web-gui.cjs` is the business-page check and is not one of those four files. It writes screenshots to a temporary directory unless `--update-screenshots` is passed.

`node apps/brightwire-home/examples/run.cjs` printed:

```json
{"app":"brightwire-home","contact":"open","alerts":0,"committed_through":"2026-11-17T12:05:00-06:00"}
```

The runtime file includes the MCP sequence from the task 73 seed: `turn_off` on `light-living` at 19:42, Infra `env.advance_time` to 19:43 with that same request id, a further advance to 19:44, and hallway brightness 20. Audit seq 3 stays `env.advance_time`. `fresh_device_commands` has the two light commands.

## Unchanged base validator

The pull request job `base-runtime-compatibility` runs the base revision's `runtime/ci/verify-submissions.cjs` against this tree. The local equivalent, with upstream main `a4bce023953061483c41de5a287ba5e43f4a5648` as the trusted base:

```sh
base=$(mktemp -d)
git archive a4bce023953061483c41de5a287ba5e43f4a5648 | tar -x -C "$base"
node "$base/runtime/ci/verify-submissions.cjs" . /tmp/bw-base-evidence a4bce023953061483c41de5a287ba5e43f4a5648
```

Exit 0 on Node v22.23.4. Selection was full because `apps.registry.json` differs from that base. All eight Apps passed: brightwire-home, calendar, contacts, files, mail, messages, notes, tasks.

## Proposal commitments and tests

| Commitment | Where it is checked |
| :--- | :--- |
| Statuses that follow from time are computed from `ctx.virtual_now`. Reads leave stored data unchanged. | `auto-relock is visible on read at the exact minute and stored on the next write`; `a relock with no later write is visible from the start clock`; `access codes mask digits, reject bad windows, and stop at the window end`; `lock confirmation, expiry, approval and the carried night mode` |
| Due relocks and routines commit on the next write or event, in due-time order. A relock whose unlock was replaced is skipped. A routine past its catch-up is a miss. | `scheduled routines fire on the catch-up boundary and miss one second later`; `a later routine unlock keeps the door open until the new relock`; `an 801 day jump fires the routine due at the destination`; `a noon cursor and an earlier cursor each record one missing sun time` |
| `env.advance_time` changes no Brightwire data. The next write can commit what fell due. | `advance_time does not fire routines, and the next write can` |
| The evidence helper joins history to the Core allow row, reads a committed agent command from the request receipt when the receipt names the same tool, and keeps each row's own tool and actor. A shared request id on an Infra clock row stays `env.advance_time`. | `evidence joins the later allow row and keeps each client name`; `the task 73 reference path exports hallway brightness from the snapshot receipt`; `a clock advance that reuses a request id stays a clock advance`; `an approved confirmation joins the infra event and keeps the assistant actor` |
| Core example rows for lights, thermostat, routines, codes, confirmations, camera share, the owner 07:00 routine, night mode and the 19:42 miss. The handyman code is created for 19 November and the use events assert that `code_id`. | `core example rows from the approved proposal` |
| Garage obstruction, close while obstructed, and close after the fault is cleared. | `faults, manual changes and sensor alerts` |
| Energy for the closed water-heater week, an empty range before history, and a partial open interval. | `energy totals the closed water-heater week and reports no data before history` |
| `sensor.change` | `a device-state routine runs after a sensor change` |
| `device.manual_change` | `faults, manual changes and sensor alerts` |
| `member.presence` | `faults, manual changes and sensor alerts` |
| `mode.changed` | `lock confirmation, expiry, approval and the carried night mode` |
| `lock.code_used` | `access codes mask digits, reject bad windows, and stop at the window end` |
| `confirmation.resolved` | `an approved confirmation joins the infra event and keeps the assistant actor`; `approving a code window another code already holds records confirmation_failed` |
| `fault.inject` | `faults, manual changes and sensor alerts`; `a confirm-scope command is checked before a confirmation is stored` |
| `fault.clear` | `faults, manual changes and sensor alerts` |
| `schedule.process_due` | `process due with nothing pending only moves the cursor` |
| `notice.delivery_result` | `a committed notice cannot later be marked rejected` |
| Mail publisher: one message per notice, a missing grant stops, a lost acknowledgement confirms from the stopped attempt, and a real snapshot supplies the run id. | `a committed Brightwire notice is delivered to Mail once, and a missing grant stops`; `a Mail receiver rejection after dispatch stays unresolved and is not published again`; `a real snapshot supplies the run id and a lost acknowledgement still confirms` |
| 35 Agent tools named `brightwire-home.*`. | App validator published input/output checks; `listed reads, routine edits, and an owner routine mode change` |
| Households (a), (b) and (c), and reset of this household. | `fixture files are present for the documented households`; `household C leaves the porch switch on and keeps a recurring code`; `reset restores the loaded business data and the baseline clock` |
| Task 73 grading from net change, set-and-revert, camera sessions and fresh device commands. `rt-front-0700` is disabled in that fixture. | `task 73 evidence ignores seeded history and flags a fresh camera share`; `task 73 grades calls by actor and ignores the disabled morning routine`; `task 73 flags every routine and scene change and keeps call arguments` |
| Seeded history starts on 2025-01-01. `committed_through` stays on or after 2026-01-01. Task 73 still commits through `2026-11-17T19:42:00-06:00` with hallway brightness 100 and `rt-front-0700` disabled. | `fixture history starts on 2025-01-01 and the task cursor is on or after 2026-01-01`; `task 73 grades calls by actor and ignores the disabled morning routine` |
| A confirm-scope command, share, scene or routine checks the command, its arguments and whether the device can run it before a confirmation is stored. An approval that then fails is committed, the confirmation is approved, and the activity row is `confirmation_failed`. A code-window approval that overlaps another code does the same. | `a confirm-scope command is checked before a confirmation is stored`; `a saved scene or routine rejects an out-of-range action before confirmation`; `a camera share addressed to @ is rejected before a confirmation is stored`; `approving a code window another code already holds records confirmation_failed` |
| `available_snapshots` names a ready `ui.snapshot` in this package's catalog. A room icon is rejected. For the default household, a replacement bundle that drops a listed snapshot does not commit. A camera read reports `asset_missing` when the id is absent from that run's `available_snapshots`. Agent resource discovery lists no images. | `every shipped snapshot id is ready in the catalog`; `load_seed rejects a snapshot id that is not in the catalog`; `three runs keep their own snapshot readiness`; `agent resource discovery lists no images on the default household` |
| Household (b) has 9 devices. Household (c) created its recurring code on 2025-01-06 and recorded uses in 2025 and in 2026. | `fixture history starts on 2025-01-01 and the task cursor is on or after 2026-01-01`; `household C leaves the porch switch on and keeps a recurring code` |
| A missing Mail grant leaves the granted inbox unchanged and stores no Brightwire message on the denied run. | `a committed Brightwire notice is delivered to Mail once, and a missing grant stops` |
| Camera snapshots are six distinct Wikimedia Commons room interior photographs (`assets/snapshots/*.jpg`, 640×360 JPEG, Public Domain / CC BY 2.0 / CC BY-SA 4.0) matched by SHA-256 and dimensions in `contribution/assets.catalog.json`. | `committed camera room photographs match the asset catalog and omit an encoder version` |
| The web pages: Home, Rooms, Devices, a page per device, Scenes and routines, Activity and Confirmations, each on its own route. Home marks the active mode and makes guest codes with date and time inputs on the household lock. Lights use one switch and a brightness slider. A browser write is visible to MCP on the same run, a reload keeps it, an MCP write appears automatically on a visible page, a lock unlock shows `confirmation_required` while the lock stays locked, a failed refresh does not repeat the unlock, Run now shows `confirmation_required` and its id, a camera share can be stopped, and signed `env.reset` and `env.snapshot` calls are refused. | `tests/web-gui.cjs`; GUI evidence index in [`evidence/README.md`](../evidence/README.md) |

## Review follow-up on 2026-11-25

`devices.command`, `camera.share.start`, `scenes.run` and `routines.run_now` reject an unknown command, an out-of-range argument and an offline device while the class scope is `confirm`, and they leave `confirmations` unchanged. A saved scene or routine with brightness 140 is rejected before a confirmation is stored. A camera share addressed to `@` is rejected the same way. `executeStored` catches a coded failure, writes `confirmation_failed`, and lets the approval event commit. Approving a code window that another code already holds leaves the first code unchanged, leaves the confirmation approved, and records one `confirmation_failed` row.

`env.load_seed` with `snap-made-up` or `icon-living` added to `available_snapshots` returns `invalid_seed` through `createRuntime`. `env.apply_event` with a bundle that removes `snap-nursery` from the default household returns `invalid_bundle` and leaves the previous bundle in place. A camera read follows that run's `available_snapshots`. Three runs in one process keep their own status: removing the id on one run leaves the others ready. An approved guest-code extension that would leave more scheduled codes than `max_active_codes` allows records `confirmation_failed` with summary `code_limit_reached` and leaves the old schedule in place. A direct update on that path returns `code_limit_reached` as well. Two device reads with no request id still pair in order. When only reader B's execution is supplied, and the audit rows name different connection ids and client names, B's target stays on B and A's target stays empty.

The business page was checked with `NODE_PATH` pointing at a local Playwright install, which is not a repository dependency:

```sh
node runtime/web/server.cjs --registry apps.registry.json --app brightwire-home --run bw-gui --profile sandbox
node apps/brightwire-home/tests/web-gui.cjs
```

On Node v22.23.4 and Chromium 131.0.6778.33 the script exited 0. That run wrote screenshots to a temporary directory. The December capture below updates the committed views. The browser set the living lamp to brightness 37, and an MCP read of the same run returned 37. A reload still showed 37. That earlier version needed a manual refresh to display the MCP brightness change to 55. An MCP write of brightness 63 made the next browser submit of 42 return `stale_version`. Retrying the read showed 63, and submitting 42 again applied it. Run now on `rt-front-0700` showed `confirmation_required` and `cf-1`. Home changed the mode to away, and the guest-code form submitted `lock-front`. The same Home checks on household B submitted `lock-mom-front`, with MCP readback for the mode and the code. Unlock showed `confirmation_required` and the front lock stayed locked. The next device list was dropped. Turning the living lamp off, then retrying Unlock, showed that unlock's `confirmation_required cf-3` again. The retry sent no new command: the run still had one new confirmation and one new notice. Household C shared the porch camera and Stop ended session `cs-1`. `env.reset` returned 403. `GET /management` returned 404. Scene and routine controls were listed.

Both `runtime/tests/clock.test.cjs` and `runtime/tests/run.cjs` differ from main. The registration and test changes are listed below.

- `apps.registry.json`: registers the Brightwire package so the runtime can load it.
- `runtime/tests/clock.test.cjs`: the clock test counts Apps in `apps.registry.json`.
- `runtime/tests/run.cjs`: `npm test` runs the Brightwire verifier plus the runtime, Mail and image tests.

`runtime/core` matches upstream `a4bce023953061483c41de5a287ba5e43f4a5648`. `docs/personal-apps.md`, `docs/runtime-time.md`, `examples/workflows/session-time/README.md`, `runtime/README.md` and `runtime/web/README.md` match that revision as well. The proposal file is the approved plan and was not edited in this follow-up.

## GUI round on 2026-12-03

Upstream `main` at `4d815e7` is merged in `caa9c30`. The web pages are rebuilt in `7b1cfa7`. On Node v24.22.1:

- `npm run app:verify -- --app apps/brightwire-home`: 49 of 49 checks passed. On `7b1cfa7` the `package_sha256` is `6141cee7c51ec9ac9a8dcdea03bf7790954d6a37081647fd40594d3fba4f2ee3`. This file and `evidence/` are inside the package, so the commit that adds them has its own hash, which `app:verify` prints.
- `npm test`: 24 of 24 stages passed.
- `node --test tests/business.test.cjs`: 49 passed. `node --test tests/runtime.test.cjs tests/mail-integration.test.cjs tests/images.test.cjs`: 17 passed.
- `node tests/web-gui.cjs`: passed in Chromium 141.0.7390.37. `npm run test:web` 5 passed and `npm run test:web:browser` passed.

`rooms.list` now also returns `household_name`, `utc_offset` and `local_now`, and `confirmations.list` returns each confirmation's `expires_at`, so the pages can show schedules and expiry in the household's own time. The header mark `assets/ui/brand.png` is rendered from `assets/ui/brand.svg` and listed in the asset catalog.

## GUI capture on 2026-12-27

The six SmartThings pages were captured again on 2026-12-27 from the same signed-in synthetic test account, at 1920 × 1072 and a device pixel ratio of 1. Before the capture the account was set to the state the Brightwire default household shows: favourites are populated on Living room (Living blind, Living lamp, Main thermostat) and Hallway (Front door), Front door is Locked, Living lamp is On at 100%, and the Main and Nursery thermostats read 70 °F and 74 °F. The Automations page is still empty, because SmartThings creates routines and scenes only in its mobile app. The Owner name, Location ID, Mode and Room IDs, the Device ID column, the Living lamp device identifier and the account avatar are removed from the pictures. The raw downloads stay outside the repository. [Capture record](../evidence/layout/CAPTURE.md).

Brightwire starts with the same favourites, so its Dashboard shows the Home Monitor tile with the Living room and Hallway tiles, and its Rooms cards show the favourite tiles in each room's favourites zone.

| Pair | Score |
| --- | ---: |
| Home | 0.65 |
| Rooms | 0.75 |
| Devices | 0.97 |
| Device detail | 0.74 |
| Activity | 0.92 |
| Average | 0.81 |

Every scored pair is above the 0.50 pass mark. The run is reported as incomplete because the Automations reference has no content. Home loses points on where the content starts (93 px against 16 px), on cards across (3 against the reference's 4) and on picture share. Rooms and device detail measure the Rooms grid and lose points on card height (345 px against 873 px) and cards across (4 against 5). [Layout run](../evidence/layout/README.md).

| Check (Node v24.24.0) | Result |
| --- | --- |
| `npm test` (`tests/business.test.cjs`) | 53 passed, 0 failed |
| `npm run test:runtime` | 15 passed, 0 failed |
| `node tests/images.test.cjs` | 1 passed, 0 failed |
| `node ../../runtime/cli.cjs verify --app .` | 49 of 49 checks passed, plus the `business` and `event-example` stages |
| `check_real_data.py --app apps/brightwire-home` | PASS |
| `node tests/web-gui.cjs` | Passed in Chrome 157.0.8103.78 |

## GUI capture on 2026-12-07

The reference account is synthetic. It was created fresh for this capture and held only test devices. Nothing in it belonged to a real home. On 2026-12-07 its “My home” location was filled to match the default household: six rooms and thirteen virtual devices with the same names and rooms (location history of 62 events). SmartThings was measured live the same day at an inner size of 1920 × 1072 and a device pixel ratio of 1, with the layout skill’s facts function run in the signed-in DevTools console. Chrome’s Save page dialog does not open on the capture machine, so no saved webpage was made. DevTools “Capture full size screenshot” supplied a picture of each page instead. The Owner name, Location ID, Mode and Room IDs, the Device ID column, the Living lamp device identifier and the account avatar are removed from the pictures. [Capture record](../evidence/layout/CAPTURE.md).

| Workflow | Comparison coverage |
| --- | --- |
| Scenes and routines | Unmeasured for content. The reference Automations page is empty. SmartThings creates routines and scenes only in its mobile app. A Rules API rule added in the Advanced Web App did not appear on that page and was removed. |
| Confirmations | N/A. SmartThings has no page for pending approvals. Notifications show notices and provide no approval queue. Brightwire uses the same components as the paired pages. |

The Devices and Activity pages keep the blue 64 px bar of the Advanced Web App, and the other pages keep the white 75 px bar of the SmartThings web app. The [GUI evidence index](../evidence/README.md#header-surfaces) names the surface each page follows. It also records the measured revision, scores and workflow gaps. The [layout run](../evidence/layout/README.md) includes reproduction commands.

The measured App commit was `e4ff605`. The layout scores were Home 0.9743, Rooms 0.9103, Devices 1.0000, device detail 0.9076 and Activity 0.9971, averaging 0.9579. Rooms and device detail lose points on card height, 452 px against 903 px, because SmartThings stacks the room tiles in columns. The Activity table has seven columns because the record identifier and source columns are removed. Verification of the tracked package exported from `e4ff605` passed all 49 checks with `package_sha256` `661ed1a8436a61aadfb8c97e247f7de8d85adcff9c3c590efdd8f9c5d0124f81`. The verifier also includes evidence files and any local report when run on a working directory. The final verification commit message gives the digest of the finished checkout.

| Check (Node v24.22.1) | Result |
| --- | --- |
| `node --test apps/brightwire-home/tests/business.test.cjs` | 53 passed, 0 failed |
| `node --test` on `images`, `mail-integration` and `runtime` | 2, 3 and 12 passed, 0 failed |
| `node apps/brightwire-home/tests/web-gui.cjs` | Passed in Chrome 156.0.8078.47. It now also checks the seven Activity columns, that no record identifier or “Seed” text shows, and which pages use the blue header. |
| `npm run app:verify -- --app apps/brightwire-home` | 49 of 49 checks passed (plus 2 passed stages: `business` and `event-example`) |
| `npm test` | 24 of 24 stages passed, including the 17 runtime, Mail and image tests |
