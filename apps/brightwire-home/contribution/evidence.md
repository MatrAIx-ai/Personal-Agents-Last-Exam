# Brightwire Home v1 evidence

The current results are under [Review round on 2027-01-02](#review-round-on-2027-01-02). Later sections keep the record of earlier rounds. Public runtime 1.6.0, Core API 1.2.0, Brightwire Home 1.0.0. Mail used by the integration tests is the packaged Mail 1.3.0. `npm run app:verify -- --app apps/brightwire-home` prints `package_sha256`.

`runtime/core` matches upstream main `a4bce023953061483c41de5a287ba5e43f4a5648`. Snapshot ids are checked in `src/model.cjs` against this package's `contribution/assets.catalog.json`. Each id in `available_snapshots` must be a ready `ui.snapshot`. A room icon is not accepted. The six snapshots name `bw-household-morales`. Icons, floor plans and snapshots stay on the reviewer surface. For that household, `assetReferences` requires each listed id, so `env.apply_event` cannot commit a bundle that drops one. A camera read reports `asset_missing` when the id is absent from that run's `available_snapshots`. When the media is missing, remove the id from `available_snapshots`. Households (b) and (c) list the same six ids. Agent resource discovery lists no images on the default household.

## Review round on 2027-01-02

This round answers the review of 2027-01-01. It changes only `apps/brightwire-home/` and the proposal file.

| Check (Node v24.24.0) | Result |
| --- | --- |
| `node --test tests/business.test.cjs` | 73 passed, 0 failed (53 earlier tests and 20 in `tests/home-cases.cjs`) |
| `npm run test:runtime` | 18 passed, 0 failed (15 runtime, 3 Mail) |
| `node tests/images.test.cjs` | 1 passed, 0 failed |
| `node scripts/count.cjs --check` and `node examples/run.cjs` | Passed |
| `npm run app:verify -- --app apps/brightwire-home` | 67 of 67 checks passed, plus the `business` and `event-example` stages |
| The same verifier and tests on Node v18.20.8 | Passed |
| `runtime/ci/verify-submissions.cjs` from upstream `main` `43bb3f3` | All nine Apps passed |
| `npm test` at the repository root | 24 of 24 stages passed |
| `npm run test:web` and `npm run test:web:browser` | 5 passed; browser checks passed |
| `node tests/web-gui.cjs` | Passed in Chromium 141.0.7390.37 |
| `check_real_data.py --app apps/brightwire-home` (upstream `main`) | PASS |
| Layout comparison | 1.00 on each of five pairs, up from an average of 0.81 |

| Commitment | Where it is checked |
| --- | --- |
| Every seed starts signed out. Wrong passwords and unknown accounts are refused. Sign up, password reset and sign out work. | `every seed starts signed out and only the right password signs in`; `sign up opens an empty home and keeps the other home intact`; `a forgotten password is reset with a verification code`; `a seed can require sign-in before any other call`; `a read-only visitor can sign in but cannot change the home` |
| Owner access applies only to accounts the seed marks. | `a signed-in owner acts with owner access; other accounts keep the assistant scopes` |
| Devices are added from the catalog with that model's functions, and any device can be renamed, moved and removed. | `the catalog searches, filters and pages, and models differ in their functions`; `devices are added from the catalog, renamed, moved and removed`; `removing a seeded device clears it from automations, favorites and codes` |
| Rooms, modes, favorites, groups, hubs, Home Monitor, members and locations are App state. | The tests for each in `tests/home-cases.cjs`; `home management state lives in the App and env.reset clears it` |
| Routines take the new triggers, conditions and actions. | `routines take weekday, security and notification steps`; `actions can be tried before a routine is saved, and an owner can delete a mode they left` |
| 100 generated households with activity in 2025 and 2026, each seed under 2 MiB. | `one hundred generated households load, sign in, run their automations and cover 2025 and 2026`; `a generated seed passes the schema and opens each account in its own home`; `each generated household seed fits one load request and loads` |
| Every product has a picture, and pictures can come from a configured address. | `every catalog product has a bundled picture, and pictures can come from a configured address` |
| Grading still sees a removed device. | `grading sees a removed device and follows the starting home` |
| `invitation.accepted` | `members are invited, join, change role and leave` |

[Data report](../evidence/data/record-kinds.md) · [Real data check](../evidence/data/real-data-report.html) · [GUI evidence](../evidence/README.md) · [Remaining differences](../evidence/differences.md)

## Dataset coverage

From the repository root, run `node apps/brightwire-home/scripts/count.cjs` for the readable summary. Use `--json` for the full report or `--check` to compare it byte for byte with the expected report. It records fixture SHA-256 hashes, record keys, authoritative date fields, monthly distinct dates, clock times, shapes and gaps. All rows in the fixtures are synthetic. The product catalog is counted in the [data report](../evidence/data/record-kinds.md). [Expected report](coverage.json)

| Fixture | Rows with solar | Dates with solar | Rows without solar | Dates without solar | Months without solar |
| --- | ---: | ---: | ---: | ---: | ---: |
| minimal | 1,208 | 730 | 478 | 241 | 23 |
| household-b | 1,155 | 730 | 425 | 234 | 23 |
| household-c | 1,321 | 730 | 591 | 269 | 24 |
| task-73 | 1,213 | 730 | 483 | 241 | 23 |
| households/households-01 | 2,574 | 730 | 1,844 | 481 | 24 |
| households/households-02 | 2,425 | 730 | 1,695 | 484 | 24 |
| households/households-03 | 2,611 | 730 | 1,881 | 501 | 24 |
| households/households-04 | 2,493 | 730 | 1,763 | 489 | 24 |
| households/households-05 | 2,444 | 730 | 1,714 | 487 | 24 |
| households/households-06 | 2,305 | 730 | 1,575 | 499 | 24 |
| households/households-07 | 2,636 | 730 | 1,906 | 497 | 24 |
| households/households-08 | 2,280 | 730 | 1,550 | 466 | 24 |
| households/households-09 | 2,336 | 730 | 1,606 | 487 | 24 |
| households/households-10 | 2,372 | 730 | 1,642 | 461 | 24 |
| All fixtures | 29,373 | 730 | 19,153 | 716 | 24 |

| Collection across fixtures | Rows | Distinct Chicago dates |
| --- | ---: | ---: |
| Activity | 16,927 | 716 |
| Routine firings | 4 | 1 |
| Code uses | 238 | 187 |
| Access codes | 84 | 62 |
| Switch energy intervals | 654 | 419 |
| Owner notices | 100 | 74 |
| Alerts | 23 | 23 |
| Home Monitor history | 1,123 | 397 |
| Solar rows | 10,220 | 730 |
| Confirmations, sessions and announcements | 0 each | 0 each |

The bounds are 2025-01-01 and 2026-12-31 with either selection. Rows count each fixture as delivered, including the shared Morales history and every home in a generated seed. Dates count once across fixtures. No rows were excluded. Without solar rows the longest global gap was two days, November 29 and 30, 2025. December 2026 falls after the Morales and Adler cursors. The Chen history and the generated households cover that month. Solar rows use the NOAA equations and supply schedule data for all 730 days, with 180 distinct sunrise minutes and 183 distinct sunset minutes on the fixed household clock. All timestamped counts use America/Chicago civil time.

Load the household and its binding with `env.load_seed` at its `committed_through`, as shown in the README. In household B, `brightwire-home.devices.history` for `thermo-mom` returns Ruth switching to cooling at `2025-05-05T06:11:00-06:00` (`act-72`). In minimal, `brightwire-home.activity.list` includes Mateo opening the living blind to 100 at `2025-12-26T07:52:00-06:00` (`act-207`). In household C, `use-39` records a cleaner arriving five minutes before the code window on December 16, 2026. The front lock history shows the denial. In any fixture, `brightwire-home.rooms.list` with `{"date":"2025-06-21"}` returns sunrise `04:15` and sunset `19:29` in the household's fixed offset. Household B has 175 distinct activity shapes at 324 civil clock times. Minimal has 238 shapes at 326 times.

## Earlier rounds

The sections below record the results at the time they were written.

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
| 86 Agent tools named `brightwire-home.*`. | App validator published input/output checks; `listed reads, routine edits, and an owner routine mode change` |
| Households (a), (b) and (c), and reset of this household. | `fixture files are present for the documented households`; `household C leaves the porch switch on and keeps a recurring code`; `reset restores the loaded business data and the baseline clock` |
| Task 73 grading from net change, set-and-revert, camera sessions and fresh device commands. `rt-front-0700` is disabled in that fixture. | `task 73 evidence ignores seeded history and flags a fresh camera share`; `task 73 grades calls by actor and ignores the disabled morning routine`; `task 73 flags every routine and scene change and keeps call arguments` |
| Seeded history starts on 2025-01-01. `committed_through` stays on or after 2026-01-01. Task 73 still commits through `2026-11-17T19:42:00-06:00` with hallway brightness 100 and `rt-front-0700` disabled. | `fixture history starts on 2025-01-01 and the task cursor is on or after 2026-01-01`; `task 73 grades calls by actor and ignores the disabled morning routine` |
| A confirm-scope command, share, scene or routine checks the command, its arguments and whether the device can run it before a confirmation is stored. An approval that then fails is committed, the confirmation is approved, and the activity row is `confirmation_failed`. A code-window approval that overlaps another code does the same. | `a confirm-scope command is checked before a confirmation is stored`; `a saved scene or routine rejects an out-of-range action before confirmation`; `a camera share addressed to @ is rejected before a confirmation is stored`; `approving a code window another code already holds records confirmation_failed` |
| `available_snapshots` names a ready `ui.snapshot` in this package's catalog. A room icon is rejected. For the default household, a replacement bundle that drops a listed snapshot does not commit. A camera read reports `asset_missing` when the id is absent from that run's `available_snapshots`. Agent resource discovery lists no images. | `every shipped snapshot id is ready in the catalog`; `load_seed rejects a snapshot id that is not in the catalog`; `three runs keep their own snapshot readiness`; `agent resource discovery lists no images on the default household` |
| Household (b) has 9 devices. Household (c) created its recurring code on 2025-01-06 and recorded uses in 2025 and in 2026. | `fixture history starts on 2025-01-01 and the task cursor is on or after 2026-01-01`; `household C leaves the porch switch on and keeps a recurring code` |
| A missing Mail grant leaves the granted inbox unchanged and stores no Brightwire message on the denied run. | `a committed Brightwire notice is delivered to Mail once, and a missing grant stops` |
| Camera snapshots are six distinct Wikimedia Commons room interior photographs (`assets/snapshots/*.jpg`, 640×360 JPEG, CC BY 2.0 / CC BY-SA 4.0) matched by SHA-256 and dimensions in `contribution/assets.catalog.json`. | `committed camera room photographs match the asset catalog and omit an encoder version` |
| The web pages, each on its own route, over the same state as MCP. A browser write is visible to MCP, an MCP write appears on a visible page, a lost write is not repeated, a lock unlock on a limited account asks for approval, and `env.reset` is refused. | `tests/web-gui.cjs`; GUI evidence index in [`evidence/README.md`](../evidence/README.md) |

## Review follow-up on 2026-11-25

`devices.command`, `camera.share.start`, `scenes.run` and `routines.run_now` reject an unknown command, an out-of-range argument and an offline device while the class scope is `confirm`, and they leave `confirmations` unchanged. A saved scene or routine with brightness 140 is rejected before a confirmation is stored. A camera share addressed to `@` is rejected the same way. `executeStored` catches a coded failure, writes `confirmation_failed`, and lets the approval event commit. Approving a code window that another code already holds leaves the first code unchanged, leaves the confirmation approved, and records one `confirmation_failed` row.

`env.load_seed` with `snap-made-up` or `icon-living` added to `available_snapshots` returns `invalid_seed` through `createRuntime`. `env.apply_event` with a bundle that removes `snap-nursery` from the default household returns `invalid_bundle` and leaves the previous bundle in place. A camera read follows that run's `available_snapshots`. Three runs in one process keep their own status: removing the id on one run leaves the others ready. An approved guest-code extension that would leave more scheduled codes than `max_active_codes` allows records `confirmation_failed` with summary `code_limit_reached` and leaves the old schedule in place. A direct update on that path returns `code_limit_reached` as well. Two device reads with no request id still pair in order. When only reader B's execution is supplied, and the audit rows name different connection ids and client names, B's target stays on B and A's target stays empty.

The business page was checked with `NODE_PATH` pointing at a local Playwright install, which is not a repository dependency:

```sh
node runtime/web/server.cjs --registry apps/brightwire-home/registry.json --app brightwire-home --run bw-gui --profile sandbox
node apps/brightwire-home/tests/web-gui.cjs
```

On Node v22.23.4 and Chromium 131.0.6778.33 the script exited 0. That run wrote screenshots to a temporary directory. The December capture below updates the committed views. The browser set the living lamp to brightness 37, and an MCP read of the same run returned 37. A reload still showed 37. That earlier version needed a manual refresh to display the MCP brightness change to 55. An MCP write of brightness 63 made the next browser submit of 42 return `stale_version`. Retrying the read showed 63, and submitting 42 again applied it. Run now on `rt-front-0700` showed `confirmation_required` and `cf-1`. Home changed the mode to away, and the guest-code form submitted `lock-front`. The same Home checks on household B submitted `lock-mom-front`, with MCP readback for the mode and the code. Unlock showed `confirmation_required` and the front lock stayed locked. The next device list was dropped. Turning the living lamp off, then retrying Unlock, showed that unlock's `confirmation_required cf-3` again. The retry sent no new command: the run still had one new confirmation and one new notice. Household C shared the porch camera and Stop ended session `cs-1`. `env.reset` returned 403. `GET /management` returned 404. Scene and routine controls were listed.

At the time of that run, both `runtime/tests/clock.test.cjs` and `runtime/tests/run.cjs` differed from main. Those changes have since moved into the App, as described in the last section of this file.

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

## App-owned registry

Upstream `main` at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` is merged. `apps.registry.json`, `runtime/tests/clock.test.cjs` and `runtime/tests/run.cjs` match that revision. Brightwire is registered in `apps/brightwire-home/registry.json`, with the same initial time. The App now has its own clock test in `tests/clock.test.cjs`. Run `node apps/brightwire-home/scripts/verify.cjs` from the repository root to verify the package and run the runtime, Mail, image and clock tests.

## SmartThings web captures on 2027-01-01

Eleven captures were taken from the synthetic test account, cropped to 1920 × 1072, and saved under [`evidence/smartthings/`](../evidence/smartthings/rooms.jpg) after covering device identifiers and the account avatar. The [evidence index](../evidence/README.md#smartthings-device-dialogs-and-automations) pairs them with Brightwire. They are visual references; the layout scores still come from the 2026-12-27 measurements.
