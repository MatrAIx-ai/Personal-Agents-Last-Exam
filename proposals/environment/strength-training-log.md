# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Wanying Dou (@WdouNU)
- **Reference app or website / URL (required):** Strength Training Log, an independently implemented App following the [openGym web demo](https://opengym.ch/demo/).
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** A lifter can record each set, correct a past entry and see which saved workouts depend on it. The log keeps different gyms, machines and load conventions separate.

For example, a lifter advances from 8 to 9 kg per hand on dumbbell rows only after two sets of 12 independent reps. They save a 9 kg card after logging 12 and 12. A later check reveals two assisted reps in the second set. Correcting that set changes its independent count from 12 to 10. This lifter would keep 8 kg. A different agreement may lead to a different target. The App shows the source sets and flags the affected plan. Only an explicit save can change the target.

### Workflows and observable outcomes

A **card** is a saved plan for the next workout. Each exercise line records a target, a specific equipment setup and, when based on previous performance, the exact set revisions used. One account may own multiple cards.

| Workflow | Actions and persisted result | Boundary case |
| --- | --- | --- |
| Find comparable history | Search movements by name or filter by equipment. Select a gym and station, then inspect past sets in training order. Show the original unit, amount, load convention, independent and assisted reps, and warm-up or work designation. | Two gyms have a leg press. A 30 kg display reading at A gives no previous result at B. An empty history stays empty. |
| Prepare the next visit | Select movements and available loads, review the prior sets and save a card. Editing supersedes the old revision under the same card ID. Abandoning an unsaved edit leaves the saved version unchanged. Cancelling retires an open card. | Reject a source from another station, a superseded set revision or a target between available machine settings. A manual target needs an explicit manual flag. |
| Log what happened | Start from the current card or enter a past workout directly. Confirm a dated session with the actual sets. The App commits them together and marks a linked card used. Discarding the form writes nothing. | One completed set out of three creates one set. Empty or future sessions fail atomically. A skipped movement earns no reps. A second use of the same card fails. A different station can be logged independently. |
| Correct and follow through | Open a saved session, select one set and confirm the amended counts or load with a reason. Keep the old value, edit time and source revision. Show affected open cards as needing review, including through a previously saved link. | The 12-to-10 correction blocks use of the 9 kg card. The lifter can review the corrected record and explicitly save a replacement or cancel. A correction to an unrelated set leaves that card usable. Completed workouts retain their original plan links. |

Task authors can also ask an agent to prepare for a move between gyms or reconcile a partial session. Tasks supply the preferences. The App enforces data integrity and records decisions.

### Related work

Checked the [proposal index](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/9d24daf9f1ba745c4884ba8ccd8e1e9f72ec6af4/proposals/proposal-list.md) and open and closed PRs on 2026-12-13. [#32](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/32) records [whole-workout metrics](https://github.com/nassimberrada/Personal-Agents-Last-Exam/blob/f058e0af28124b2438fa9b2bae87d1cf5026de7a/apps/health-hub/tools.json#L111-L156). [#243](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/243) accepts strength as an [activity type](https://github.com/smsnobin77/Personal-Agents-Last-Exam/blob/7d41c535cd6795212936cffe4c9763f8f653d94c/apps/tarnloop/tools.json#L2515-L2600). Neither inspected write interface identifies a set and its equipment-specific load or tracks which plan referenced an amended set. [#300](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/300) covers club membership and training appointments. [#468](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/468) covers nutrition and exercise expenditure. [Task #206](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/206) illustrates the need for per-hand weights and machine readings. It remains independent.

## 3. Potential app connections

- **Internal personal apps (required):** None in v1. A future task may separately give an agent Notes or Calendar access. All four workflows run without them.
- **Other apps and websites (required):** No live connections. The demo is a design reference. Catalogue facts and licensed photographs will be packaged locally.

### Integration details

- **Operations and access (required):** Proposed package `apps/strength-training-log/`. The agent uses stdio MCP. V1 offers no agent CUA surface. A reviewer uses the interactive web App on the [PALE Web Host](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/ee1be4bf7f991443a531f49180a6b27f900ba746/runtime/web). Both use the same business operations, permissions and persisted state. The browser has no management console. All names below carry the `strength-training-log.` prefix.

| Access | Operations | Result |
| --- | --- | --- |
| Read | `exercises.search`, `equipment.list` | Paged catalogue, filters, gym and station identities, units and valid load choices |
| Read | `sessions.list`, `sessions.get` | Filtered history, performed sets, current and earlier revisions with reasons |
| Read | `cards.list`, `cards.get` | Open and past plans, source links and current validity, including the changed set |
| Write | `cards.save`, `cards.cancel` | New or revised plan with validated references, or a terminal cancellation |
| Write | `sessions.log`, `sets.correct` | One completed session or one appended set revision and the IDs of affected cards |

- **State and lifecycle (required):** The trusted binding fixes the account for each App/run. Loadable history includes the catalogue, gyms, station profiles, sessions, sets, amendments and card versions. The server assigns IDs. Validate all links within that account. Compare only equal exercise, gym, setup, unit and load basis (per hand, total or machine display). Store integer thousandths of the stated kg or lb unit. Never infer a conversion, resistance or compatibility from a name or photo.
  - Only a current card can be edited, used or cancelled. Superseded, used or cancelled revisions are terminal. A current card with any outdated source is blocked until revised against current evidence or cancelled. Its old URL still resolves with a warning and a link to any replacement. Historical links identify the revision originally seen. A correction appends a revision to an existing set, preserving its exercise, station and performed time. Validate nonnegative load, a positive rep total and disjoint assisted and independent counts. Discarding a correction leaves the log and plans intact. Derive the affected status from references on read and recheck at commit. Only a change to a referenced set blocks a card. New sessions and unrelated fixes leave it valid. Manual targets carry no inferred dependencies.
  - Each write requires `request_id` and Core `expected_version` (epoch and revision). Successful receipts include object IDs, business revision and Core version. Retry identical arguments after a lost response. Reusing a committed ID with different arguments conflicts. After a stale write, reload and reconfirm with a new ID. A validation error or denial leaves business data unchanged. Reads have no business side effects. For both clients, the server checks the exact displayed card revision on edit, cancellation and linked logging, and the set revision on correction. A fresh Core version cannot make an obsolete link valid. To resolve a blocked line, explicitly rebind the source or mark the target manual. Omission fails. The reviewed target may stay or change.
  - Infra alone may use `env.load_seed` with a matched binding, clock and bundle, `env.advance_time`, `env.snapshot` and `env.reset`. Reject cross-account links, future completions and inconsistent revision chains. Reset only this App instance (`reset_scope: app_instance`) to the loaded data, assets and clock, advancing the epoch. Export the snapshot, audit and trace before reset. Snapshots are for inspection. There is no arbitrary restore operation.
- **Events and notifications (required):** None. No incoming event types, outbound messaging, scheduler or business expiry. `env.apply_event` is reserved for Infra and has no declared business event here. The task controls the timeline. Use virtual time for edits and an explicit account time zone for local training dates.
- **Shared data and dependencies (required):** Standalone on public runtime 1.6.0, Core API 1.2.0, Node.js 18+. No dependent App, external account or private receiver. The GUI reads local JPEGs by catalogue ID. No new agent file access, uploads or resource grants. All business records use validated JSON.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | ---: |
| Web / app construction | Original business handlers, schemas, ten MCP operations and a responsive GUI. Reuse the public Host, bridge, test patterns and evidence format used in [#221](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7665977183). | Demonstrate all four workflows across browser and MCP. Compare populated pages against the same product and record each discrepancy. | 4 |
| Data and image collection | Rebuild the scoped 362-movement catalogue and verify nine distinct local photos. Preserve pinned source and license metadata. | Reconcile IDs and filter counts via paginated reads. Verify byte hashes, decode each JPEG, check subject and credit in the browser. | 1.5 |
| Synthetic data and assets | Deterministic private history across 2025-01-01 through 2026-12-31, plus small, separate edge-case seeds. | Rebuild from fixed inputs, load and read back every month. Reject dangling links, future records and inconsistent totals. | 1.5 |
| App integrations | No other Apps, deliveries or remote services in scope. Host work is included above. | No receiver mock. Verify standalone startup and operation without external requests. | 0 |
| Validation and reset | Business tests, real Agent and Infra clients, browser automation, reset and replay. | Reproduce on an unchanged public base. Publish the evidence index, coverage, errors, commands and versioned reports. | 2 |

### Sources and sample size

On December 13, 2026 I compared five Free Exercise DB snapshots. The [January 2024](https://github.com/yuhonas/free-exercise-db/blob/5197c055b356498944328bd00178b64a5e9f422c/dist/exercises.json) and [April 2025](https://github.com/yuhonas/free-exercise-db/blob/acd61f751fe15d618862ee3084f27e839222a28f/dist/exercises.json) files share a digest. I also checked [September 2026](https://github.com/yuhonas/free-exercise-db/blob/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/dist/exercises.json), [December 6](https://github.com/yuhonas/free-exercise-db/blob/1932bd844ae839ec2d9bcdc95be43f49636ee0d4/dist/exercises.json) and [the delivery source](https://github.com/yuhonas/free-exercise-db/blob/9f98d8fa016e0a548eeb90bc241c4c8db92d07eb/dist/exercises.json). Filter `category = strength` and equipment in machine, dumbbell, barbell or cable. The same 362 distinct IDs, names, categories, equipment and muscle fields occur in all five. The September 27 snapshot supplies the November 2026 catalogue baseline, cross-checked against December. The [November 28 equipment vocabulary](https://github.com/openexercise/open-exercise/blob/d7a597e9148e9c54d4fe3cf792464105a2b44788/vocab/v0/equipment.json) provides a separate terminology check only. A catalogue date cannot establish when anyone trained.

| Kind | Planned count | Provenance and use |
| --- | ---: | --- |
| Movement definitions | 362 | Public facts, counted once. 57 machine, 120 dumbbell, 104 barbell and 81 cable. Searchable in both interfaces. Retain original fields in local provenance. Mark changed or anonymized fields as mixed. Equipment tags aid discovery. Only an explicit setup establishes comparability. |
| Gyms and equipment profiles | 2 + 8 | Synthetic private inventories. Each setup fixes its gym, load convention, unit and selectable settings. A changed calibration gets a new ID. Photos illustrate equipment types, with no assertion about a real venue. |
| Sessions and performed sets | 48 + 192 | Synthetic private logs. Vary weekly gaps, movement choices, set counts, warm-ups, partial sessions and reported assistance. Include training in each of the 24 months. |
| Amendments, card revisions and target lines | 8 + 24 + 36 | Synthetic private decisions and edits. Replay in save order, including plans used, cancelled, revised or invalidated. Some sessions are logged without a plan. |

Each gym has a leg press, a dumbbell rack, a barbell setup and a cable station. The bench and plates belong to the same barbell setup. An explicit list of compatible movement IDs belongs to each profile, including `Leg_Press` at both gyms, `One-Arm_Dumbbell_Row` at both racks and `Seated_Cable_Rows` on the row station. Other catalogue matches remain searchable with their availability shown. Reject an unsupported movement and setup pair. An equipment tag alone cannot establish compatibility.

The planning estimate is 362 public-origin definitions and 318 private records (680 total, about 53% public-origin). Recount the delivered data including every additional record kind and revision. Report real, mixed, filled and synthetic shares separately, including each set, amendment and target line once. Report photos separately. Keep raw ID mappings outside the seed. Strip personal identifiers, give the fictional gyms local IDs and mark edited public labels as mixed.

Keep definitions undated and count them once. Use `2026-12-31T23:59:59-06:00` in `America/Chicago`. Mark all generated activity, including dates after collection, synthetic. Earlier task clocks require a matching truncated history with valid references. Publish selection code, source revisions and hashes, collection dates, per-record labels, month-by-kind and source counts, distinct dates and gaps. Run [env-real-data](../../skills/env/skills/env-real-data/SKILL.md) and explain any advisory flags. Reload the bundle with `env.load_seed` and verify the same counts and sample histories through the tools.

### Photo rights and GUI evidence

On December 13 I checked nine Wikimedia Commons JPEGs locally. All decode and have distinct hashes. They total 877,774 bytes, within the [64-asset, 1 MiB profile](../../docs/app-contribution.md#data-media-and-history). In the implementation, bind each photo to its equipment profile. Include creator, title, source page and file revision, license link, changes, byte count and SHA-256 in the asset catalogue and linked credits.

- [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) covers Aliva Sahoo's [leg press](https://commons.wikimedia.org/wiki/File:Gym_Leg_Press_Machine.jpg) and [bench station](https://commons.wikimedia.org/wiki/File:Bench_press_Machine.jpg), Teemeah's [second leg press](https://commons.wikimedia.org/wiki/File:Leg_press_machine.jpg), Santeri Viinamäki's [dumbbells](https://commons.wikimedia.org/wiki/File:Dumbbells_on_rack_20180112.jpg), [plates](https://commons.wikimedia.org/wiki/File:Weight_plates_in_gym_20180112.jpg) and [pulldown](https://commons.wikimedia.org/wiki/File:Lat_pulldown_machine_20180112.jpg), and Ser Amantio di Nicolao's [second dumbbell set](https://commons.wikimedia.org/wiki/File:Colorful_dumbbells_of_various_sizes.jpg).
- Tomáš Pilík's [Olympic barbell](https://commons.wikimedia.org/wiki/File:Olympic_barbell.jpg) uses [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). San Francisco Foghorn's [cable and row station](https://commons.wikimedia.org/wiki/File:Multifunctional_cable_and_row_machines_in_a_gym.jpg) uses [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Keep each photo's terms and apply the corresponding share-alike terms to adaptations where applicable. Missing images show a text label and fail delivery QA.

I inspected the public demo on December 12–13, 2026. Settings displayed v1.4.5. These are reference observations. Layout scores and interaction traces will come from the implementation.

| Reference state | Matching candidate state |
| --- | --- |
| [Equipment](https://opengym.ch/demo/#/settings/equipment) and [Exercises](https://opengym.ch/demo/#/library) with an equipment filter | Setup list and filtered movement search. Use station photos for the equipment view and compact text for the movement picker. |
| [Plan](https://opengym.ch/demo/#/plan) → Routines → selected routine | Saved cards and a populated editor with exercise, sets and targets |
| Open a workout from a routine | Actual set entry and confirmation, with planned and performed amounts separate |
| [History](https://opengym.ch/demo/#/history) → Leg Day → Edit workout | History, session detail and set correction. Show the affected card after reload. |

At delivery, score eight separate pairs (equipment, filtered library, routines, editor, active workout, history, detail, correction) with the official [gui-layout-compare](../../skills/env/skills/gui-layout-compare/SKILL.md) at 1440 × 1000 using a clean demo profile and the full evaluation seed. Record URL, build, capture date, time zone, browser, commit, run, viewport and click sequence. Select an explicit routine since demo history varies by day. Reach editors through real controls. Use Compact and [Exercise animations → Hidden](https://github.com/DuarteSantos8/openGym/blob/2d70e026effc6602f513555166a97443520f0572/frontend/src/views/Settings.jsx#L740-L748) for workouts. The library can still show [restricted media](https://github.com/DuarteSantos8/openGym/blob/2d70e026effc6602f513555166a97443520f0572/NOTICE.md#L47-L65). Use media-free demo records where possible. Agree any screenshot redactions with the reviewer before capture, leave the measured DOM intact and publish no restricted artwork. Keep failed comparisons visible. Obtain reviewer agreement on an alternative for any genuinely inaccessible state.

Commit matched screenshots, facts, scores and HTML in `evidence/layout/`. Require all expected pairs scored and mean ≥0.50. Include dated full-page captures and ordered start → action → confirmation → outcome sequences in `evidence/README.md`, including stale warnings and revision links. Test every control, mobile width, reload, back, deep links and browser errors. Pair a GUI correction with independent MCP read-back, then change a card through MCP and verify it after refresh. Correct a source shared by two open cards. Both must block even under a fresh Core version, while a third independent card and completed sessions remain unchanged. Test stale saves, cancellation, invalid loads, denial and retries. Join supplied calls, arguments, results and caller identity to App IDs, revisions and Core audit outcomes. Verify the old and new values and any denial. Count replayed receipts once.

- **Milestones, owners and dependencies (required):** Wanying Dou owns all streams. After initial approval, days 1–3 freeze sources and build the seed and schemas, days 4–7 implement business operations and the web views, days 8–11 test and submit a runnable v1 with reset and reproduction evidence in this PR, within 14 calendar days. Reserve days 12–14 for reproduction and fixes. Reviewer turnaround is separate.
- **Resources and total effort (required):** 9 person-days, one CPU laptop, Node 18/22, Python, Playwright and Chrome. Estimate under 2 GB of local scratch space, no GPU, paid APIs or collection fees. Target a serialized seed request below 2 MiB.
- **Scope boundary and open questions (required):** No gym bookings, coaching, automatic load prescriptions, wearables, dietary records, messaging or real user imports. Please review the proposed public/private split and the compact movement picker in place of restricted animations. Confirm these before freezing the dataset and GUI baseline. Record material changes for re-review.
- **License and external dependencies (required):** MIT for original code and fixtures. Retain the [Free Exercise DB Unlicense](https://github.com/yuhonas/free-exercise-db/blob/9f98d8fa016e0a548eeb90bc241c4c8db92d07eb/LICENSE.md) for catalogue facts. Exclude exercise prose and [images of uncertain origin](https://github.com/yuhonas/free-exercise-db/issues/2#issuecomment-1609681281). No openGym code, branding, animations or exercise images will ship. All packaged content works offline.

At delivery, link `apps/strength-training-log/evidence/README.md` in the PR Evidence field and submission comment. Include exact versions, setup and test commands, per-workflow results, source and media checks and remaining human review. Run `npm test` in the App, `npm run app:verify -- --app apps/strength-training-log` from the repository root and the unmodified base verifier on the same package. Check fresh and replacement seeds, isolation across runs and accounts, rejection of stale pre-reset writes and exact restoration of the loaded clock and data. Maintainers independently verify workflow fidelity, provenance and final acceptance.
