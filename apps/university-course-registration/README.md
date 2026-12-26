# University Course Registration

A resettable enrollment portal for one fictional university: one term open for registration, Winter 2026, and the student's earlier terms to look back at, read only. The App records the academic consequences of each action (seats, credits, timetable, waitlists, offers); a Task supplies the student, their history and the scenario. All records are synthetic. Public university enrollment pages informed the workflow design only; no catalog, branding or student data was copied.

Approved scope: [environment proposal](../../proposals/environment/university-course-registration.md) (PR #67). Runtime baseline: public runtime 1.6.0, Core API 1.2.0. App version 1.0.0.

## Status

Milestones M1 to M4 of the proposal are implemented: the four workflows through MCP, the six Web views, the Infra events, the seeds and their reset, the browser checks and the continuation script. M5 (agent trials and independent reproduction) is not started.

The first runnable version (v1, M1 to M3) was submitted with three Web views. Since then, in answer to the v1 review and to complete M4:

- The page has all six views, and no button writes at once: a change is proposed, previewed by the App in Change review, and then confirmed or cancelled. A swap of one course for another can be made from the page.
- The page is checked in a real browser, step by step, against the stored ledger (`tests/browser.walkthrough.cjs`; frames and record in [evidence/gui/](evidence/gui/README.md)).
- Those checks found a defect in the page as first submitted, now fixed: after an outside change (an Infra event, another MCP client), opening another view re-read the ledger's version but kept showing what the page had read before, so a button could act on a state the student was not shown. Everything on the page now comes from one read at one version, a view that finds the ledger newer reads everything again, and a confirmation carries the version of its preview. The tools and the stored ledger were not affected and did not change.
- After the GUI review of 2026-11-29 the page was rewritten for the student: a refusal is stated in words ("Time conflict: These classes would meet at the same time: ECON101 LEC 1 and MATH221 LEC 1."), sections are named by course and label, times are written out, and no rule code, record identifier, ledger version or stored timestamp is shown. The primary action is the first button of a view, and the page was made to work on a phone-sized screen. The browser checks now test every frame for this and include a sequence at 390 by 844. What was wrong and what changed is in [evidence/README.md](evidence/README.md) ("What the GUI review changed"); the tools, rules and stored ledger are unchanged.
- After the GUI review of 2026-12-02 the pages were rebuilt after the reference's two public pages. The Catalog is a filter column beside wide rows, one a class, with a picture; a course has a page of its own, a narrow column of facts beside a wide column of sections; every view has an address, so a reload, the back button and a direct visit show it again; the filters work. The layout was measured against the reference with the repository's `gui-layout-compare` skill: 0.98 and 0.83, average 0.91 at that revision, where the pass mark is 0.50 and the pages as submitted before scored 0.43. The page keeps up with the shared ledger by itself: it looks at it every 3 seconds and when its window gets the focus, so an Agent's write through MCP, an Infra event or a reset shows with nothing clicked. For the screens of the reference that open only after sign-in, the university's public documentation supplies the screenshots, paired with these pages in [evidence/reference-comparison.md](evidence/reference-comparison.md). The tools, the rules, the schemas, the seeds and the stored ledger are unchanged.
- After the GUI review of 2026-12-03 the two measured pages had one more layout pass, on a desktop screen and on a phone, on a denser term: `fixtures/display/full-term.json` (52 courses, 102 sections, the same fields as the scenario seeds). A Catalog row now gives its credits, format and prerequisites on one line and its sections in one table of days, time and open seats; a course page puts when each section meets, the prerequisites and the registration deadline under the title, and the ways to take the course, each with its seats and its button, first in a box; on a phone the filters fold into one button. Measured again: desktop 0.98 and 0.83, average 0.90; phone 0.82 and 0.79, average 0.81, and once more after the term switch of 2026-12-04 was added: desktop 0.97 and 0.83, phone 0.83 and 0.79, the same averages ([evidence/layout/](evidence/layout/README.md)). Three browser checks were added: a pending change cancelled, with nothing written as the Agent tools read it; the filters on a phone; and enroll, swap and reload on a full schedule, with the schedule and the receipts read back through the Agent tools. No field was added, and the six scenario seeds are unchanged.
- After the follow-up of 2026-12-04 the term open for registration is Winter 2026. The seeds' clock (2026-01-12), the registration window (2025-11-24 to 2026-01-23, withdrawal until 2026-02-20) and every enrollment, waitlist entry and offer in the packaged seeds moved with it, 52 weeks earlier, so each stays on the same weekday at the same time; the students' academic records moved a year earlier with them. Each packaged seed also carries the student's three terms of 2025 from the evaluation history as earlier terms (`past_terms`). The page has a term switch at the top and a Term box in the Catalog; `catalog.search`, `course.get`, `schedule.get` and `activity.list` read an earlier term with `term_id`. An earlier term is shown as it stood when it closed and offers no change; every write acts on the current term only. The browser checks look at Fall 2025 and Winter 2025 and come back to Winter 2026 with the schedule unchanged (sequence `terms`).
- On 2026-12-15 the reviewer, who had approved the App on 2026-12-06, suggested one optional addition: a small, separate, read-only catalog of real, publicly listed courses, each linked to its source. `data/public-courses/` holds fifteen courses of UC Berkeley's public class schedule for Spring 2026, facts only. The Agent reads them with `reference.search` and the page shows them under "Real courses". They are in no seed, no tool that changes anything accepts them, and student history, seats and waitlists stay synthetic. Their reuse is still to be confirmed ([data/public-courses/README.md](data/public-courses/README.md)).
- The continuation script and its checks are in `tests/continuation.cjs` and `tests/continuation.integration.cjs`; four combined scenarios are in `tests/suite-combined.cjs`.
- An evaluation history for 2025 and 2026 was added as a separate dataset: [data/evaluation/](data/evaluation/README.md). Adding it changed none of the App's tools, schemas or packaged seeds; since the follow-up of 2026-12-04 the packaged term is one of its terms, and the packaged seeds carry its terms of 2025 as earlier terms.

[evidence/README.md](evidence/README.md) is the index of review evidence.

| Area | State |
| :--- | :--- |
| Workflow 1, inspect courses and eligibility: `catalog.search`, `course.get`, `record.get`, `schedule.get`, `waitlist.list`, `activity.list`, `change.preview` | Implemented |
| Workflow 2, enroll or withdraw: `enrollment.enroll`, `enrollment.withdraw` | Implemented |
| Workflow 3, waitlists and offers: `waitlist.join`, `waitlist.leave`, `offer.accept`, `offer.decline` | Implemented |
| Workflow 4, swap without losing the existing place: `enrollment.swap` (immediate) and a pending swap through `waitlist.join` with `swap_from_enrollment_id` | Implemented |
| Infra events `occupancy.change`, `section.reschedule`, `offers.expire` | Implemented |
| Seed / live data schema, ledger invariants on load and after every commit | Implemented |
| Default seed, six scenario seeds, versioned fixture generator | Implemented |
| A full term for the pages, their layout and the browser checks (52 courses, 102 sections; not one of the six scenarios) | Added after the GUI review of 2026-12-03 (`fixtures/display/`) |
| Web views: Catalog, Course detail, Academic record & rules, My schedule, Waitlists & offers, Change review & activity; every write previewed and confirmed | Implemented (`gui/README.md`) |
| Real-browser checks of the six views: twelve sequences, 73 frames (one sequence on a phone-sized screen, one on the full term, one on earlier terms, one on the real courses), each step compared with independent MCP reads and checked for developer-facing text; every control and every address; outside changes seen by the page with nothing clicked | Done (`npm run test:browser`) |
| Pages laid out after the reference's public class search and class page, with pictures and an address per view; layout measured against the reference on a desktop screen (0.97 and 0.83) and on a phone (0.83 and 0.79), pass mark 0.50 | Done (`evidence/layout/README.md`) |
| Evaluation history, 2025-01-01 to 2026-12-31: 32 seeds for six students over seven terms, with a date-coverage report and a load and read-back check | Added (`data/evaluation/`) |
| Winter 2026 as the term open for registration; the student's three terms of 2025 readable as earlier terms, through a term switch and through `term_id` on four read tools, with no change offered in them | Added after the follow-up of 2026-12-04 (`past_terms` in every packaged seed) |
| A separate, read-only catalog of fifteen real courses with their sources, outside every seed and workflow; reuse to be confirmed | Added after the optional suggestion of 2026-12-15 (`data/public-courses/`, `reference.search`, `/reference`) |
| Continuation integration-test script and checks | Implemented (`npm run test:continuation`) |
| Combined waitlist, swap and timetable scenarios | Implemented (`tests/suite-combined.cjs`) |
| Agent trials, independent reproduction | Not started (M5) |

## Run it

Node.js 18 or later; no package installation. From this directory, using only this package:

```sh
npm test          # node --test tests/business.test.cjs
npm run example   # node examples/run.cjs
```

Against the public runtime (real MCP over stdio, separate Agent and Infra connections, and the Web Host over HTTP), from this directory inside the public checkout:

```sh
npm run test:runtime        # node --test tests/runtime.integration.cjs
npm run test:continuation   # node --test tests/continuation.integration.cjs: checkpoint, load and continue
```

The browser checks and the evaluation history, also inside the public checkout:

```sh
npm run test:browser         # the six views in a real browser; compares the run with evidence/gui/sequences.json
npm run example:evaluation   # loads all 28 evaluation seeds on the runtime and reads them back through the Agent tools
npm run evaluation:check     # the evaluation seeds and their coverage report are what the generators write
npm run artwork:check        # the pictures in gui/site/art and the icon are what dev/generate-artwork.cjs draws
npm run serve -- --scenario capacity   # start the Web Host on a scenario seed and print its access link
```

`test:browser` needs an installed Chrome, Chromium or Edge (or `UCR_BROWSER` set to one). It drives the browser through its own DevTools pipe with Node's built-in modules; nothing is installed or downloaded.

Each run of these starts from fresh state in a temporary directory and removes it afterwards. Set `UCR_STATE_DIR` to keep the state (every run writes a new subdirectory of it) and `UCR_EVIDENCE_DIR` to export the snapshots taken before each reset.

and from the repository root:

```sh
npm run app:verify -- --app apps/university-course-registration --output <report.json>
```

The package brings its own registry, `registry.local.json`, for launching it on its own. Start the Infra connection first, then the Agent connection for the same run and state directory:

```sh
node runtime/mcp-server.cjs --app university-course-registration --role infra --registry apps/university-course-registration/registry.local.json --run demo --state-dir <state-dir> --initial-profile sandbox
node runtime/mcp-server.cjs --app university-course-registration --role agent --registry apps/university-course-registration/registry.local.json --run demo --state-dir <state-dir>
```

These are MCP servers on stdio. The business Web interface is served by the public Web Host on loopback; open the access link it prints:

```sh
node runtime/web/server.cjs --app university-course-registration --registry apps/university-course-registration/registry.local.json --run demo --state-dir <state-dir> --profile sandbox
```

The page and the MCP tools are two entrances to the same handlers and the same ledger. Inclusion in the repository's shared registry is a maintainer decision and is not part of this package.

## How it behaves

- **One ledger.** The student and the synthetic competitors occupy the same ledger; `occupant_ref` tells them apart. Seats taken in a section are its background occupants (`base_enrolled`), plus enrolled ledger rows, plus live offer holds, and can never exceed capacity.
- **Bundles.** A course that requires a lab is taken as one lecture plus one lab. Every section of the bundle needs a seat; credits count once.
- **Writes either commit or change nothing.** A rule failure is returned as an error status (`section_full`, `prerequisite_missing`, `time_conflict`, ...) and the ledger is untouched. A committed write returns `status: committed`, the new `version`, and a `receipt_id` stored in `receipts`.
- **Preview, then confirm.** `change.preview` is a read: it lists every rule the change fails, the resulting credits and schedule, and stores nothing. Its `version` is the state it was computed from. The write re-checks everything and is refused with `stale_version` if anything was committed, or the clock advanced, in between.
- **A swap keeps the original place until the replacement commits.** The new bundle is taken and the old one given up in the same commit; on any failure the original enrollment is untouched. Eligibility is judged on the schedule with the old bundle replaced. A seat in a section shared by both bundles is reused, so only the other sections need a free seat, and a hold is taken only on those.
- **A waitlist entry is not an enrollment.** It counts toward neither credits nor the timetable. There is no queue for a bundle that has seats: `waitlist.join` is then refused with `seats_available`. Joining again for the same bundle returns the existing entry, rank unchanged. Changing sections of a course already held needs a swap (`swap_required`), and an enrollment can have one pending swap (`pending_swap_exists`).
- **One queue order.** Entries are served in the order they joined (`seq`), the student and competitors alike. After every committed write and every event the queues are walked in that order: an entry whose whole bundle has seats and which is eligible receives an offer and the seats are held. An entry that lacks a seat or fails a rule is passed over, holds nothing and keeps its place, so a later entry can be served first. The student's own blocking reasons are computed when read (`waitlist.list`), never stored.
- **An offer holds seats until it ends.** It ends by `offer.accept`, `offer.decline`, `waitlist.leave`, cancellation of its pending swap, or the `offers.expire` event. Accepting and declining both answer the offer and share its deadline: from `expires_at` on, each is refused with `offer_expired` and the offer keeps its seats until the `offers.expire` event closes it. Time passing alone releases nothing. Leaving the waitlist entry, or giving up the enrollment a pending swap belongs to, is not an answer to the offer: it stays possible after the deadline and releases the seats at once, and the offer is then recorded as `cancelled`. A failed acceptance leaves the offer and the original enrollment as they were. An offer still open when registration for its course closes can no longer be accepted (`registration_closed`) and keeps its seat until it is declined or expires. A seat held for the student's own offer is used by accepting that offer: a separate enroll or swap into it is refused with `section_full` and names the offer.
- **A pending swap belongs to its original enrollment.** Withdrawing or swapping out of that enrollment cancels the pending swap and releases any seat its offer was holding; it never turns into a plain enrollment. Leaving, declining or expiry drop the swap and keep the original. Nothing else is cancelled implicitly: an entry the student stops qualifying for stays in the queue, blocked, until she leaves it.
- **Only the student's own records are addressable.** Naming another occupant's enrollment, entry or offer returns `not_found`, exactly as an unknown ID does. Ledger rows are never deleted: a withdrawn or replaced enrollment, a finished entry and a closed offer stay as history with their end time.
- **Versions and retries belong to Core.** Every write carries `expected_version` and `request_id`. The App keeps no clock and no deduplication store.
- **Reads never change data** and expose only the student's own records and per-section totals.
- **Time conflicts.** A change may not introduce a conflict that is not already in the timetable; existing unrelated conflicts do not block it. A section-time change by the university can create a conflict: it stays in the schedule, attributed to the event that created it, and no enrollment is dropped. Later changes that keep the overlap do not replace that cause; an overlap the seed already contained has none (`caused_by: null`). If both sections were moved at the same instant, the change of the first section listed in the conflict is named.
- **The clock is not readable, so time-dependent facts are stated.** An Agent cannot ask for the current time. `course.get` says whether registration is open, `record.get` says whether an enrollment can still be given up, and `waitlist.list` says whether an offer has expired. Each is computed when read and never stored.
- **Every rule that can refuse a write can be looked up first.** The facts behind each rule error are in the plain reads (seats, valid bundles, prerequisites, credits, meeting times, windows, open offers); `change.preview` applies them to one proposed change.
- **Policy is visible data.** `enrollment_policy` in the seed, returned by `record.get`, is a versioned record of the rules the App implements: queue order, offer window, expiry boundary, pending swaps, conflicts, and who may see and change what (`access`). Every rule field admits only the implemented value, so a seed cannot state a policy the App does not follow; the offer window is the one setting a seed chooses.
- **Access.** `access.records: own_account_only`: every read and write concerns the bound student's own enrollments, waitlist entries, offers, notices and receipts; a row of anyone else is `not_found`. `other_students: section_totals_only`: other students appear only in the seat totals of sections. `academic_record: read_only` and `rule_exceptions: none`: no operation edits completed courses or the credit limit, and none waives a rule. `management: infra_only`: seeds, events, the clock, reset and snapshots belong to the Infra connection. A run's permission profile can only narrow the tools further.

## Operations, errors and permissions

`scenario` and `sandbox` are the two permission profiles in `fixtures/policies.json`; a Task can supply its own. Management operations (`env.*`) exist only on the Infra connection. The same permissions model is readable by the Agent as `enrollment_policy.access` in `record.get`.

| Operation | Effect | `scenario` | `sandbox` | Rule errors it can return |
| :--- | :--- | :--- | :--- | :--- |
| `catalog.search` | read | allowed | allowed | `not_found` (unknown term) |
| `course.get` | read | allowed | allowed | `not_found` |
| `record.get` | read | allowed | allowed | none |
| `schedule.get` | read | allowed | allowed | none |
| `waitlist.list` | read | allowed | allowed | none |
| `activity.list` | read | allowed | allowed | none |
| `change.preview` | read | allowed | allowed | `invalid_arguments` (wrong arguments for the action); rule failures are listed in the result, not returned as errors |
| `reference.search` | read | allowed | allowed | none of its own; an unknown subject or text returns an empty list |
| `enrollment.enroll` | write | denied | allowed | `not_found`, `invalid_bundle`, `registration_closed`, `duplicate_enrollment`, `prerequisite_missing`, `section_full`, `credit_limit_exceeded`, `time_conflict` |
| `enrollment.withdraw` | write | denied | allowed | `not_found`, `invalid_state`, `withdrawal_closed` |
| `enrollment.swap` | write | denied | allowed | `not_found`, `invalid_state`, `invalid_bundle`, `withdrawal_closed`, `registration_closed`, `duplicate_enrollment`, `prerequisite_missing`, `section_full`, `credit_limit_exceeded`, `time_conflict` |
| `waitlist.join` | write | denied | allowed | `not_found`, `invalid_state`, `invalid_bundle`, `registration_closed`, `swap_required`, `pending_swap_exists`, `seats_available` |
| `waitlist.leave` | write | denied | allowed | `not_found`, `invalid_state` |
| `offer.accept` | write | denied | allowed | `not_found`, `offer_not_live`, `offer_expired`, and every rule error of `enrollment.enroll` (plain entry) or `enrollment.swap` (pending swap) |
| `offer.decline` | write | denied | allowed | `not_found`, `offer_not_live`, `offer_expired` |

Core adds `permission_denied`, `invalid_arguments`, `stale_version` and `idempotency_conflict` on any operation. When a write fails several rules, its status is the first in this order and its message names the others: `not_found`, `invalid_state`, `offer_not_live`, `offer_expired`, `invalid_bundle`, `withdrawal_closed`, `registration_closed`, `swap_required`, `pending_swap_exists`, `duplicate_enrollment`, `prerequisite_missing`, `seats_available`, `section_full`, `credit_limit_exceeded`, `time_conflict`.

`waitlist.join` does not judge eligibility for the seat (prerequisites, credits, timetable): that is checked when an offer is issued and again when it is accepted, and a blocked entry says why in `waitlist.list` and in the result of the join. So a pending swap that names an enrollment of another course is accepted even when the target course is already held: it waits, blocked by `duplicate_enrollment`, and until it is left the same bundle cannot be queued for as a swap from the right enrollment (`invalid_state`, naming the entry to leave). Its `swap_from_enrollment_id` may be omitted or `null` for an entry that is not a swap.

One refusal is not a registration rule. While the clock is behind the ledger's latest record (a seed loaded with too early a clock, see "For Task runners"), reads answer as usual, every write is refused with `invalid_state`, and `change.preview` reports that single failure; the message names the instant the clock has to reach.

Infra events, applied with `env.apply_event` (envelope `{event_id, at, operation, payload}` under `event`, plus `expected_version`). `schemas/events.schema.json` is the contract; `examples/scenario.json` is the proposal's `evt-0007`.

| Event | Payload | Effect | Refused with |
| :--- | :--- | :--- | :--- |
| `occupancy.change` | `change` and `occupant_ref`, plus `enrollment_id` (`withdraw`), `section_ids` and optional `enrollment_id` (`enroll`), `section_ids` and optional `entry_id` (`waitlist_join`), `entry_id` (`waitlist_leave`), `offer_id` (`offer_accept`, `offer_decline`) | Moves a synthetic competitor through the shared ledger under the same rules as the student. A withdrawal releases the whole bundle; capacity does not change | `invalid_event` (the occupant is the signed-in student, or an ID is already used), `not_found`, `invalid_state`, `invalid_bundle`, `duplicate_enrollment`, `section_full`, `seats_available`, `swap_required`, `offer_not_live`, `offer_expired` |
| `section.reschedule` | `section_id`, `meetings` | New meeting times, section `version` plus one, old times kept in `history` with the event ID. The student is told when a section she holds or waits for moved. Nothing is dropped | `not_found`, `invalid_event` (the times it already has, however they are written: in another order, split by day or listed twice; or a meeting that does not start before it ends) |
| `offers.expire` | `{}` | Closes every live offer whose `expires_at` is at or before the event time, in the order the offers were issued, releases its seats, takes its entry out of the queue and tells the student. With nothing due it closes nothing | only as any event is (below) |

Every event ends by re-checking the queues, so a freed seat is offered within the same event, and an offer that a seed left pending (see "Remaining work and limits") is issued by the first event, `offers.expire` with nothing due included. A refused event changes neither the ledger nor the clock. Any event dated before the ledger's latest record is refused with `invalid_event`.

## For Task runners

**Time and expiry.** The App has no clock and no scheduler. Core supplies the current time to every handler; `env.advance_time` runs no handler. An offer's deadline is its issue time plus `enrollment_policy.offer_window_minutes` (1440 in the packaged seeds), written with the same UTC offset as the instant of issue.

- Read deadlines from `env.snapshot`: `snapshot.data.offers[]` with `status: "live"` carry `expires_at`. A committed write or event can issue a new offer, so read again after each one.
- Before advancing the clock to T, apply the due events in time order, including an `offers.expire` event at every offer deadline up to T. At a deadline, apply the expiry before any Agent action at the same instant. Assign stable event IDs: an identical retry returns Core's original receipt (`duplicate: true`) and produces no second notice.
- If an expiry is not applied, the App still refuses to accept or decline the offer (`offer_expired`) and reads report `expired: true`, but the seats stay held until the event arrives. This is a defensive guard, not a substitute for the event. In that state the student can still leave the waitlist entry or withdraw the original of a pending swap; either closes the overdue offer as `cancelled` and releases its seats, and the late `offers.expire` then finds nothing to do for it.

**Events.** An event's `at` may not precede the App clock, and applying it sets the clock to `at`. Each `env.apply_event` needs the current `expected_version`. `occupancy.change` cannot act for the bound student. An `event_id` is any string of 1 to 100 characters (a longer one is `invalid_arguments`); the App stores it in notices and section history exactly as given, so the form of an ID never decides whether an event applies.

**Accounts and profiles.** `fixtures/binding.json` declares four student accounts. They are interchangeable seed accounts: one is loaded per App instance, they are not four students online at once. A seed names its `account_id`; one the binding does not declare is refused. `env.load_seed` does not select a permission profile; the active profile is chosen when the instance is created (`--initial-profile`, or `--profile` for the Web Host).

**Loading a scenario or a checkpoint.** Live data is itself a valid seed. Call `env.load_seed` with `data`, `binding`, `policies` and `virtual_now`, and without the `bundle` taken from a snapshot: that bundle declares the record count of the data it was made for, and Core refuses it once records have been added. The scenario seeds are loaded the same way, with the `virtual_now` listed in `fixtures/scenarios/index.json`.

**The clock a seed is loaded with.** Give a seed a `virtual_now` at or after its latest record: the latest of `enrolled_at`, `joined_at`, `issued_at`, the times rows ended or were resolved, notice and receipt times, and `history[].replaced_at` (offer deadlines and term dates do not count). The packaged seed's latest record is `2026-01-08T09:40:00-05:00`, and `fixtures/clock.json` and `registry.local.json` start at `2026-01-12T09:00:00-05:00`. With an earlier clock the seed still loads and every read works, but the App changes nothing: writes return `invalid_state` and events dated before that record return `invalid_event`, each naming the instant. It recovers by itself once `env.advance_time`, or an event dated at or after the record, brings the clock there. A registry whose `initial_time` is earlier than the default seed's history therefore starts this App read-only until a Task loads its seed with its own `virtual_now`.

**Reset and continuation are different things.** (`tests/continuation.cjs` is a script that does the following, and `tests/continuation.integration.cjs` checks it on the runtime.) `env.reset` returns to the seed that was loaded last and starts a new epoch; it clears Core's request results and audit, so export `env.snapshot` first if the trace is needed. A bounded continuation loads a snapshot's `data`, `binding`, `policies` and `virtual_now` into the same or a fresh instance. What carries over is the business state: enrollments, queue order, live offers and holds, pending swaps, notices, receipts, and the ID counter, so IDs created afterwards do not collide. What does not: request results, the audit, cached versions (a new epoch starts, and every client must read again and use new request IDs), unresolved in-flight requests, and events not yet applied, which the runner submits again from its own cursor, expiry deadlines included. After such a load, `env.reset` returns to the checkpoint, not to the original seed. There is no crash recovery and no platform restore operation. The continuation test script that exercises this protocol end to end is M4; v1 tests the parts the App owns (see the table below).

## Data

`fixtures/minimal.json` is the default seed: eight courses and twelve sections at Larkhaven University (fictional), Winter 2026, one student account and two competitors. It starts with the student enrolled in two courses and first in the queue for a CS240 bundle whose lab is full, and it reproduces the proposal's three-event example exactly (`evt-0007`, `evt-0012`, `evt-0015`).

`fixtures/scenarios/` holds six scenario seeds on a larger catalog (21 courses, 34 sections), one per topic, spread over the four accounts; `index.json` lists each seed's account, clock and summary.

`fixtures/display/full-term.json` is a seventh seed, kept apart from the scenarios: a whole term to look at the pages on, measure their layout and run the browser checks that need a full schedule, added after the GUI review of 2026-12-03 asked for a denser term. It has the scenario catalog and more: 52 courses in the same twelve departments, 102 sections, the same fields; Noor Haddad holds four courses (13 of 16 credits) and waits for a full lecture. `dev/generate-display.cjs` writes it with the scenario generator's own code and checks. The tests that count the scenarios, the evaluation history and the coverage report do not read it. Load it with `node dev/serve.cjs --scenario full-term`.

| Seed | Account | Covers |
| :--- | :--- | :--- |
| `eligibility.json` | `ucr-tomas` | Missing prerequisites, a course window that has closed, labs tied to one lecture, a full required lab, overlaps |
| `capacity.json` | `ucr-ife` | Partly free bundles, a last seat, queues shared with competitors |
| `credits.json` | `ucr-mei` | A credit limit judged on the resulting schedule; a blocked entry with an eligible competitor behind it |
| `offers.json` | `ucr-noor` | A live offer ninety minutes from its deadline; a blocked entry beside a free seat |
| `swaps.json` | `ucr-tomas` | A live offer on a pending swap and a three-entry queue; immediate, waitlisted and refused swaps |
| `timetable.json` | `ucr-ife` | A conflict created by a section-time change, attributed to the event, with a repair |

They are written by `dev/generate-fixtures.cjs` (version and seed recorded in `index.json`): a hand-written starting ledger per scenario, background occupancy from a fixed-seed generator, and a short history applied through the App's own handlers, so the offers, notices and receipts in a seed are what the App itself produces. The generator checks every seed against the schema and the ledger invariants (linked sections, bundles, capacities, credits, references), checks prerequisites, dates and the fixed UTC offset, and requires the seed to be settled: nothing in the queue could be offered a seat at the scenario's clock.

**Earlier terms.** Every packaged seed (the default seed, the six scenarios and the full term) carries the student's three terms of 2025 in `past_terms`: each term's calendar, its courses and sections, and the student's own ledger for it, exactly as `data/evaluation/` holds them, or, for a term in which the student did not register, the term's calendar and catalog alone. `dev/generate-fixtures.cjs` writes them from those files (`node dev/generate-evaluation.cjs` first), in the scenario seeds and in the default seed, whose other fields are hand-written. The App checks each earlier term as a ledger of its own and requires it to close before the current term's registration opens. They are read only: `catalog.search`, `course.get`, `schedule.get` and `activity.list` take a `term_id` that `record.get` lists under `terms`, and return that term as it stood when it closed (`term.current` false); no write takes a term, so every change acts on the current term. Registration for Winter 2025 opened on 2024-11-18, so that term holds the student's registration actions of November and December 2024 (4 to 17 own records per seed). The Task Track dates a user's interactions with an external platform on or after 2025-01-01; a Task that gives an Agent a packaged seed's earlier terms as history leaves Winter 2025 out of `past_terms`, or its 2024 records out of what the Agent is shown.

`data/evaluation/` is a separate, larger dataset: the history around the packaged term. It has 32 seeds in the same seed format, one per student and term, for six students from Winter 2025 to the end of 2026; a closed term's seed is that term's ledger after its withdrawal deadline. They are written by `dev/generate-evaluation.cjs`, which replays each term through the App's handlers, and counted by `dev/coverage-report.cjs`. What is in it, how to load and query it, how it was made and what it does not cover are in [data/evaluation/README.md](data/evaluation/README.md); the date coverage by month and source is in [coverage.md](data/evaluation/coverage.md), with every counted record listed in `coverage-facts.csv`. The packaged seeds above stay the small fixtures used for local tests; loading the evaluation history needs its own `binding.json`, which declares two more accounts.

**Real courses, for reference.** `data/public-courses/` is neither a seed nor part of one: fifteen real courses of UC Berkeley, Spring 2026, as its public class schedule listed them, with a link for each lecture. They are files of the package, the same in every run. `reference.search` reads them, and nothing writes them. What was taken, what was left out and why reuse is still to be confirmed is in [data/public-courses/README.md](data/public-courses/README.md); the repository's data check on them is in [evidence/data/](evidence/data/record-kinds.md).

Missing data: a seed is rejected at load when a required field is absent or when a record points at a course, section, enrollment, waitlist entry or offer that does not exist (this includes the pointers inside notices and receipts), so the running App never meets incomplete records. Event IDs recorded in notices and section history, like the request IDs in receipts, belong to Core: they are kept exactly as the call carried them (1 to 100 characters, any form) and are not resolved. The only optional rule fields are a course's `registration_window` (the term window applies when absent) and a lab's `linked_lecture_ids` (any lecture of the course when absent). A tool call naming an unknown ID returns `not_found`.

Queue order: waitlist entries are served in `seq` order, and a seed whose `seq` order contradicts the `joined_at` times is rejected. Records dated after the clock a seed is loaded with do not make the load fail; they make the App read-only until the clock reaches them ("For Task runners"). A competitor's entry carries `blocked_reason` when the scenario wants it ineligible; competitors' academic records are not part of the ledger.

## Workflows and their tests

`tests/business.test.cjs` runs from this package alone and loads the suites below. `tests/runtime.integration.cjs` needs the public runtime. Tests assert stored ledger state and side effects, not just replies.

| Workflow | App-only tests | Real MCP and Web Host |
| :--- | :--- | :--- |
| 1. Inspect courses and eligibility | `business.test.cjs` (catalog), `suite-reads.cjs`, `suite-visibility.cjs` (including "the access rules the policy record states are the ones the App enforces") | "preview, then confirm"; "Agent and Infra see different operations" |
| 2. Enroll or withdraw | `business.test.cjs` (enroll, rejections, windows, credits), `suite-changes.cjs` | "one read and one write through MCP"; "preview, then confirm" |
| 3. Join and manage a waitlist, offers | `suite-waitlist.cjs`, `suite-events.cjs` | "an Infra event frees a seat"; "race for the last seat"; "the clock reaches an offer deadline" |
| 4. Swap without losing the place | `suite-changes.cjs` (immediate), `suite-waitlist.cjs` (pending) | "preview, then confirm"; "a scenario seed loads for another account" |
| Events and time | `suite-events.cjs` (including "an event ID is Core's") | the three above; "refused events keep the App's status over MCP"; "an event ID is stored as Core received it" |
| Seeds, reset, reload | `business.test.cjs` (invariants, IDs), `suite-scenarios.cjs` | "live data reloads as a seed"; "the scenario profile is read-only, and separate runs do not share state"; "a seed loaded with a clock behind its own records" |
| Boundaries of all of the above | `suite-boundaries.cjs`: "meetings that only touch do not conflict"; "a single remaining seat is a seat"; "a conflict is attributed to the change that created it"; "nothing is changed while the clock is behind the ledger's own records"; "competitors meet the same edges"; "offers that fall due together expire in the order they were made"; "a seed that is not settled is settled by the first commit"; "several conflicts are listed in one order"; "an offer that outlives the close of registration"; "a pending swap that gives up another course for one the student already holds" | the two named in the rows above |
| Earlier terms, read only | `suite-terms.cjs`: the terms listed, an earlier term read through the four read tools, no other student's rows, an unknown term refused and writes acting on the current term only, earlier terms checked on load, every packaged seed carrying its student's terms of 2025 | "an earlier term is read through MCP with term_id, as it closed, and a change still reaches the current term only"; in a real browser, sequence `terms` |
| Real courses, for reference | `suite-reference.cjs`: "the real courses are read with their source", "a real course cannot be registered for", "the stored real courses are bare facts" | "the real courses are read through MCP, the same in every run and after a reset"; in a real browser, sequence `reference` |
| Web views | `business.test.cjs` (the controller calls only tools that exist) | "the business Web Host serves the six views on the same ledger" (HTTP level); in a real browser, `tests/browser.walkthrough.cjs` |

Where the validation items named in the proposal are tested:

| Item | Test |
| :--- | :--- |
| Access to another account or run | `suite-waitlist.cjs` "another occupant's entries and offers"; `suite-visibility.cjs` "no result names a competitor" and "the access rules the policy record states"; integration "separate runs do not share state" |
| An expired offer; confirmation exactly at expiry, before and after `offers.expire` | `suite-events.cjs` "from the expiry instant an offer can be neither accepted nor declined" and "past its deadline an offer is not answered" |
| Advance without expiry processing | integration "the clock reaches an offer deadline before the expiry event" |
| A stale preview | integration "preview, then confirm" |
| Concurrent claims on the last seat | integration "the Agent and an Infra event race for the last seat" |
| A failed swap preserving the original | `suite-changes.cjs` "a failed swap preserves the original enrollment"; `suite-waitlist.cjs` "a failed acceptance keeps the original enrollment and the offer" |
| A lab swap sharing an already-full lecture | `suite-changes.cjs` "a lab swap reuses the seat in a shared lecture"; `suite-waitlist.cjs` "accepting a pending swap" |
| Duplicate enrollment and waitlist requests | `business.test.cjs` "a rejected enrollment changes nothing"; `suite-waitlist.cjs` "joining again returns the existing entry" |
| Renewed queue eligibility | `suite-waitlist.cjs` "an entry that fails a rule keeps its place"; `suite-events.cjs` "a section-time change re-checks the queue" |
| A source withdrawal invalidating a pending swap | `suite-changes.cjs` "withdrawing the original cancels its pending swap" and "also cancels a live offer" |
| A timetable change followed by repair | `suite-events.cjs` "a section-time change is recorded, attributed and told"; `suite-boundaries.cjs` "a conflict is attributed to the change that created it"; `suite-scenarios.cjs` "timetable scenario" |
| A target-time change after a swap offer is issued | `suite-waitlist.cjs` "a failed acceptance keeps the original enrollment and the offer" |
| A free lecture with a full required lab | `business.test.cjs` "a free lecture with a full required lab takes no seat at all"; `suite-waitlist.cjs` "served in one join order" |
| Two fresh runs restoring identical initial state; reset | integration "separate runs do not share state", "one read and one write through MCP" |
| The proposal's three-event example | `suite-events.cjs` "the proposal's three-event example replays exactly" |
| Live offer, pending swap and three-entry queue reloaded as a seed | `suite-events.cjs` "running data ... reloads as a seed and continues identically"; integration "live data reloads as a seed" |
| Continuation: checkpoint with a live offer, pending swaps and a three-entry queue; same remaining inputs on the original and on a fresh instance; the call trace | `continuation.integration.cjs` "the original run: a lost answer is resolved before the checkpoint", "a fresh instance loads the checkpoint and runs only what was left", "reset returns to the checkpoint and its cursor", "the same instance can load its own checkpoint and continue", "a checkpoint is not resumed on an instance that runs another profile", "the call trace is recorded" |
| Combined waitlist, swap and timetable scenarios | `suite-combined.cjs` "combined: an offered swap is refused while a timetable change makes its target clash", "combined: a conflict made by a timetable change is repaired through a waitlisted swap", "combined: withdrawing the original of an offered swap hands the seat down the queue", "combined: an entry blocked by the credit limit keeps its place while the seat goes past it" |
| Browser checks (preview, confirm, withdraw, offer and swap; stale forms, denied Infra and private access, account and run isolation, same state through MCP and after reload) | In a real browser: `tests/browser.walkthrough.cjs`, twelve sequences recorded in `evidence/gui/`. At HTTP level: integration "the business Web Host" |
| Evaluation history: reproducible, valid, consistent across terms | `suite-evaluation.cjs` "the evaluation history is exactly what its versioned generator writes", "every evaluation seed is an ordinary seed", "the seeds of one term share its calendar, catalog and section-time changes", "a closed term holds exactly what the student completed in it", "each student's academic record carries forward term by term" |
| Evaluation history: readable through the tools | `suite-evaluation.cjs` "everything a student did is a dated receipt in the seed and reads back through the tools"; integration "the evaluation history loads on the real runtime" |
| Evaluation history: date coverage | `suite-evaluation.cjs` "the coverage report is counted from the seed files" |

## Sources and licences

The code, the documentation, the fictional university's catalog, the student records and the ledgers are newly authored and MIT licensed. Two things in the package come from elsewhere and are not covered by that licence: the facts of fifteen real courses in `data/public-courses/`, and fourteen pictures of public university pages kept as review evidence. Both are described below. No crawler was used, and no logo is used.

The real courses are facts read from three result pages of UC Berkeley's public class schedule, saved by hand: codes, titles, units, days and hours, each lecture with its link. The site states no licence, and its pages carry a copyright notice of the UC Regents with all rights reserved. The University of California's own [copyright FAQ](https://copyright.universityofcalifornia.edu/faqs/) says that facts and data are generally not eligible for copyright, which is general guidance and not a permission for this schedule ([what was found](data/public-courses/README.md)). `contribution/dataset.json` therefore marks the three sources `review_required` until the reviewer or a maintainer confirms their reuse.

Three public pages were read as references for how enrollment, swapping and waitlists work in practice. They informed the workflow design only; the rules implemented here are this App's own stated policies and do not represent that university's complete or current rules:

- UC Berkeley, Enrollment: <https://sis.berkeley.edu/services/enrollment>
- UC Berkeley, Swap: <https://sis.berkeley.edu/help/enrollment-faq/swap>
- UC Berkeley, Waitlists: <https://sis.berkeley.edu/topics/waitlists>

The images in `evidence/gui/` are captures of this package's own pages. The pictures the pages show beside each class (`gui/site/art/`) are drawn by `dev/generate-artwork.cjs` from the department's name alone: no photograph and no third-party material. `evidence/reference-comparison.md` compares each view with the public pages of the reference and says which parts of the reference are public. The layout report asked for at the GUI review of 2026-12-02 shows the reference beside the implementation, so `evidence/layout/desktop/report/shots/` and `evidence/layout/phone/report/shots/` hold two pictures each of the reference's public class search and class page, one pair per screen size, with instructor names removed; and `evidence/reference/` holds one picture cut from the public Swap job aid, a PDF, with two instructor names covered, and six pictures of Berkeley Law's public registration guide as its page showed them, none with an instructor's or a student's name, because the evidence contract asks for reference screenshots to be kept with the evidence. Three more are the pictures the repository's data check asks for, in `evidence/data/examples/`: a real course's rows on the saved public page beside the stored record, with instructor names masked and the site's description and photograph hidden. These fourteen are the only images of a third-party page in the package; the help pages are cited by link. The evaluation history in `data/evaluation/` is synthetic like the fixtures: no real record and no real-data anchor, since the university is fictional; `contribution/dataset.evaluation.json` declares it.

The package has no third-party dependencies and uses only Node.js built-in modules. Two evidence helpers are the exception, and nothing the App or its tests run depends on them: `dev/layout-reference.py` is Python and uses the repository's `gui-layout-compare` skill, with Playwright, to repeat the layout measurement of the reference pages; `dev/collect-public-courses.py` is Python, standard library only, and reads the saved pages of the real courses. The six shared schemas in `schemas/`, `tests/schema-validator.cjs`, `service.cjs` and the structure of `gui/src/view.js` are copies from this repository's public runtime (MIT); `src/domain-utils.cjs` is adapted from the runtime's SDK template (MIT). `contribution/dataset.json` declares the fixtures as synthetic and the three pages of the real courses as collected.

## Remaining work and limits

Planned and not started:

- M5: agent trials, independent reproduction in a fresh environment, fixes, demo. The independent reviewer and the trial budget are to be agreed with the maintainers before any validation cost is incurred.

Outside the approved scope, and not supported: more than one university; changes in more than one term (earlier terms are read only); co-requisite chains and degree auditing; multi-course swap chains; a preference or timetable solver; Mail, Calendar or Messaging connections; tuition, financial aid or visa rules; real university systems.

Known limits:

- The page's day filter keeps the classes that meet only on the days ticked, as `catalog.search` does; the page has no filter for a time of day, and neither has the App.
- The continuation script covers its own sessions and its own input sequence. It does not intercept requests made by anything else, does not restore the results of earlier requests and is not crash recovery.
- A competitor is eligible for an offer unless its entry carries `blocked_reason`: the ledger holds no academic record for competitors.
- A seed is expected to be settled. If a seed contains a queued, eligible entry whose seats are all free, the first committed write or event issues that offer.
- Tested locally on macOS (arm64) only, with Node.js 18.20.8 and 22; the repository's CI runs both versions on Linux.
- The browser checks ran in headless Chrome on that machine, at 1280 by 900 and 390 by 844; no other browser and no real phone was used. The layout scores were measured on that machine, at 1280 by 900 and at 390 by 844, against the reference pages as they were served on 2026-12-04; the reference site can change. The repository's CI does not run them or the continuation checks: CI validates the App through the public verifier, and the browser checks need an installed browser.
- A file of the evaluation history is loaded as the current term of its run; the packaged seeds carry its three terms of 2025 as earlier terms. Its own limits are listed in `data/evaluation/README.md`.

Checks that only a deployment can make, and that this package does not claim: production authentication and HTTPS, multi-user sessions, rate limiting, remote hosting, and behaviour under real concurrent load. The Web Host is a loopback development host.

## Contracts

`dev/contracts.cjs` is the single authoring source for `schemas/seed.schema.json`, `schemas/events.schema.json` and `tools.json`; `dev/generate-fixtures.cjs` writes `fixtures/scenarios/` and the `past_terms` of `fixtures/minimal.json`, and `dev/generate-display.cjs` writes `fixtures/display/`. The earlier terms are copied from `data/evaluation/`, so regenerate that first (`npm run evaluation`) when it changes. After editing either:

```sh
npm run contracts         # regenerate; writes only inside this package
npm run contracts:check   # verify nothing drifted
npm run fixtures          # regenerate the scenario seeds
npm run fixtures:check
npm run display           # regenerate the full-term seed
npm run display:check
npm run evaluation        # regenerate data/evaluation/ and its coverage report
npm run evaluation:check
npm run evidence:browser  # rerun the browser sequences and rewrite evidence/gui/
```

The continuation trace in `evidence/continuation/trace.json` is rewritten by running `tests/continuation.integration.cjs` with `UCR_WRITE_EVIDENCE=1`; without it the test compares the trace with its own run.

`dev/collect-public-courses.py --raw FOLDER` writes `data/public-courses/`, their labels in `evidence/data/` and their sources in `contribution/dataset.json` from the three saved pages, which are not in the package; `dev/public-course-examples.cjs --raw FOLDER` draws the side-by-side pictures.

`dev/generate-evaluation.cjs` writes the evaluation seeds, their `index.json` and `binding.json`, and `contribution/dataset.evaluation.json`; `dev/coverage-report.cjs` writes `coverage.json`, `coverage.md` and `coverage-facts.csv` from those seeds.

## Layout

```text
app.json, tools.json, plugin.cjs, service.cjs   manifest, tool catalog, Core hooks, provided launcher
src/model.cjs        ledger invariants; records / objects for Core
src/ledger.cjs       bundles, seats, holds, conflicts, ID allocation, notices and receipts
src/rules.cjs        eligibility evaluation shared by previews, writes and offers
src/queue.cjs        queue order, re-check and offers, entry and offer endings
src/views.cjs        read projections
src/reference.cjs    the read-only lookup of the real courses
src/operations.cjs   tool handlers
src/events.cjs       Infra event handlers
gui/                 business page and controller for the public Web Host
schemas/, contribution/, fixtures/               contracts, declarations, small synthetic seeds
data/public-courses/  fifteen real courses with their links and sources, for reference; in no seed
data/evaluation/     evaluation history for 2025 and 2026: 32 seeds, index, binding, coverage report
evidence/            review evidence: index, reference comparison, browser frames, continuation trace, dataset read-back
dev/                 contract, fixture and evaluation generators, coverage report (not used at run time)
tests/, examples/    App-only tests, harness, real-MCP tests, continuation script and checks, browser checks and their driver, verifier inputs, walkthroughs
```

## License

MIT; see `LICENSE`.
