# Visitwise

Visitwise is a resettable doctor search and booking App for the PALE Environment Track. An agent finds providers by specialty, visit reason, place, language, insurance plan and time, reads profiles, availability and reviews, holds a slot for ten minutes and books it for someone in the household. Every booking checks the patient, the visit reason, new-patient rules, the coverage in effect on the visit date and the intake answers in a fixed order, so a task's outcome can be checked from the final state. Every booking also produces one notice that reaches the person's Mail inbox through the shared Messaging Router.

Visitwise is an independently branded synthetic App. [Zocdoc](https://www.zocdoc.com/) is the layout and workflow reference only. The App and its seed use no Zocdoc brand asset, page text, picture, review, availability or count, and Zocdoc's Terms of Use forbid collecting them (see [Data](#data)). Five public Zocdoc pages were saved for the layout comparison only. Redacted pictures of them are in [`evidence/layout/shots-ref/`](evidence/layout/shots-ref/) as review evidence (see [Licences](#licences)).

- **Approved plan:** [`proposals/environment/visitwise.md`](../../proposals/environment/visitwise.md), PR [#470](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470)
- **Version:** App 1.0.0 · Core API 1.2.0 · public runtime 1.6.0 · depends on Mail 1.3.0
- **Evidence index:** [`evidence/README.md`](evidence/README.md)

## Run it

Node.js 18 or newer. No `npm install` is needed for the App, its tests or the Host.

```sh
# App-only business tests and the walkthrough (from this directory)
npm test                 # 61 business tests, no runtime needed
npm run example          # search, hold, book for Mia, the notice and both example events
npm run check:tools      # tools.json and the seed, events and state schemas match tools/build-tools.cjs

# From the repository root: contracts, real Core verification with Mail, and the MCP tests
npm run contracts:check
npm run app:verify -- --app apps/visitwise --with examples/apps/mail --output .artifacts/visitwise.json
node --test apps/visitwise/tests/mcp/core.test.cjs apps/visitwise/tests/mcp/mail.test.cjs

# The Visitwise → Mail delivery demo (allowed, and the four refused or unconfirmed cases)
node apps/visitwise/examples/deliver-to-mail.cjs allowed

# The GUI on the shared Web Host with seed 1 loaded through Infra (prints an access link; 127.0.0.1 only)
node apps/visitwise/gui/serve.cjs

# The bare Host, which starts on the smoke fixture
node runtime/web/server.cjs --app visitwise --registry visitwise.registry.json --run vw-dev --profile sandbox
```

`gui/serve.cjs` starts the same public Host, loads seed 1 with Infra's `env.load_seed`, closes the Infra connection and prints the link to open. `--seed minimal` or `--seed <file>` loads another seed ([`gui/README.md`](gui/README.md#running-it)).

`visitwise.registry.json` sits at the repository root and registers Visitwise 1.0.0 and Mail 1.3.0, with the registry clock `2026-11-18T09:00:00-08:00`. It can't live in `apps/`. Core only accepts package paths inside the registry's own folder, so `../examples/apps/mail` is refused there, and a registry without Mail fails the pinned dependency. `apps.registry.json` is left unchanged, because its runtime test counts exactly seven Apps. Always pass `--registry visitwise.registry.json`: without it, `service.cjs` prepares Visitwise without Mail and refuses to start.

## What is in v1

v1 is milestone M1 of the approved plan: search, profiles, availability, hold and book, saved providers and the booking notice.

| Workflow | Tools | Notes |
| :--- | :--- | :--- |
| Search | `search`, `specialties.list`, `specialties.get`, `plans.list` | Specialty or visit reason, ZIP and distance, date range up to 14 days, language, gender, visit type, plan, new patients. One result list feeds both the list and the map pins. |
| Profile | `providers.get`, `providers.availability`, `practices.get`, `reviews.list` | Locations, accepted plans by date, new-patient status, the practice size band, policies, intake questions, detailed reviews and the all-time summary |
| Book | `slots.hold`, `slots.release`, `holds.get`, `appointments.book` | A 10-minute hold in virtual time, then the checks below. `holds.get` reads a hold as `active`, `expired`, `released` or `booked` (with its `appointment_id`). One `booking_confirmed` notice per booking. |
| Household | `household.get`, `appointments.list`, `appointments.get`, `notices.list`, `notices.outbound`, `saved.add`, `saved.remove` | Patients, coverages by date, guardians, active holds, the virtual time and local date, appointments (with the provider's gender and portrait seed), notices and saved providers |

All tools are prefixed `visitwise.`. Writes carry `request_id` and `expected_version`. Core returns `invalid_arguments`, `permission_denied`, `stale_version`, `idempotency_conflict`, and `duplicate: true` for a repeated `request_id`. Infra-only operations (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`, `env.advance_time`) are not available to the Agent or the browser.

### Booking checks

`visitwise.appointments.book` runs these checks in order. The first one that fails is returned, and nothing is written.

| Order | Check | Error |
| :--- | :--- | :--- |
| 1 | The hold exists and was not already booked or released | `not_found` |
| 2 | The hold has not expired | `hold_expired` |
| 3 | The slot is still open | `slot_unavailable`, with alternatives |
| 4 | The patient is in the household | `not_found` |
| 5 | The visit reason is valid for this provider and patient | `not_found` (unknown id), `invalid_visit_reason` (not offered, needs an in-person visit, or returning patients only) |
| 6 | A new patient needs a provider accepting new patients | `not_accepting_new_patients` |
| 7 | Coverage on the visit date | `invalid_arguments` (`self_pay` and `coverage_id` together), `not_found` (plan not on file), `coverage_inactive`, `coverage_required` (no plan on that date: use `self_pay`), `out_of_network` |
| 8 | Intake answers | `invalid_intake_answer` (unknown question, wrong type, not an option), `intake_required` |

Core's coded errors carry only a status and a message. A `slot_unavailable` message therefore always ends with a JSON array of up to three open slots, for example `Alternatives: ["slot:prv-003:loc-001:in_person:20261120T0930", …]`. These are the same provider's open slots with the same visit type, soonest first, from the requested date (or today) through the next 14 days. An empty array means there is no open time in that window. Before the alternatives, the message names the cause as `Reason: <code>.`: `taken`, `blocked_by_practice`, `booked_by_household`, `held_by_household` or `started`. `holds.get` reports the same code as `slot_unavailable_reason`.

Other read errors: `not_found` (unknown id, or a ZIP outside Los Angeles County), `invalid_date_range` (reversed, or more than 14 days), and `already_saved`.

### Rules

- **Slots.**
  - Slot ids are `slot:<provider>:<location>:<in_person|video>:<YYYYMMDD>T<HHMM>`, in Los Angeles local time.
  - Slots come from weekly templates, minus `closed` exceptions, plus `extra` blocks and `slot.opened` events, minus `slot.closed` events.
  - Slots that have started don't exist.
  - A household booking or live hold also blocks overlapping slots of the same provider.
- **Other patients' bookings are computed, not stored.** A template slot is taken when `fnv1a32(slot_id) / 2^32 < fill_rate × lead_factor`, where `lead_factor = 1 − 0.65 · min(days ahead, 14) / 14`. The same seed and clock always give the same open slots.
- **Holds** last 10 minutes of virtual time. An expired hold stays on record but is ignored, so its slot reads `open` again.
- **Versions.** `expected_version` is the run's version, and every Infra event (`slot.closed`, `slot.opened`, `env.advance_time`) raises it. A page that was open when a slot was taken or a hold expired therefore gets `stale_version` first. The GUI then reloads and shows the actual cause: the time was taken (with alternatives) or the hold ended.
- **Network.**
  - A provider is in network on a date when one of its `accepted_plans` entries covers it.
  - The patient's plan is the coverage active on the visit date.
  - A returning patient has a completed visit at the same practice before the slot.
- **Time.**
  - All dates and times are `America/Los_Angeles`, and business time comes from Core's virtual clock.
  - On the spring-forward day the skipped hour has no slots. On the fall-back day a repeated wall time means its first occurrence.
- **Notice.**
  - Each booking produces one notice. It goes to the guardian for a dependent, otherwise to the account holder.
  - The notice never contains the visit reason or intake answers.
  - Its deep link is `{app_id: visitwise, route_id: vw-appointments, object_id: <appointment id>}`, as in the approved wire example.

### Events

Events are Infra only and arrive through `env.apply_event`. Core applies each one at its `at` time.

- `visitwise.slot.opened` (`{slot_id, provider_id, location_id, start, visit_type}`) makes a slot read `open`, which also covers extra hours.
- `visitwise.slot.closed` (`{slot_id, reason: taken | blocked}`) removes a slot from availability. A household hold on it is lost, so the next booking attempt returns `slot_unavailable`.
- Errors:
  - `invalid_event`: the id disagrees with the payload or local start, the visit type isn't offered, or the start is at or before the event time.
  - `not_found`: unknown provider, location or slot.
  - `slot_booked`: the household has booked that slot. A practice cancellation is an appointment event, which comes in M2.
- A refused event changes nothing and doesn't move the clock.

`examples/scenario.json` is the one event the public verifier applies. `examples/events.json` holds both kinds.

### Mail

Mail 1.3.0 is a required dependency (`app.json` `dependencies`; `contribution.json` `required_apps: ["mail"]`).

- **How a notice is sent.** The booking commits locally. The trusted Infra harness then reads the CloudEvent with `visitwise.notices.outbound` over the Visitwise business (Agent-role) connection, because Core gives an Infra connection only the `env.*` operations. It publishes the event with `router.publish` under the fixed publisher identity `urn:pale:app:visitwise:account:acct-patient-001`.
- **What is sent.**
  - Event type: `org.pale.mail.notification.v1`.
  - Channel `channel.email`, message schema `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`.
  - Event id: `evt-vw-<notice id>-<8-hex content digest>`.
- **Retries.** A retry keeps the same id, and an id reused after `env.reset` can't collide with an earlier one.
- **Schema copy.** `schemas/router-message.schema.json` is a byte-for-byte copy of Mail's. `tests/mcp/mail.test.cjs` checks that it still matches.
- **Evidence.** The allowed delivery, the duplicate and conflict retries, and the refused cases (`recipient_not_authorized`, `recipient_unavailable`, `incompatible_contract`, and an unconfirmed acknowledgement) are in [`evidence/dependencies/mail-booking.md`](evidence/dependencies/mail-booking.md).
- **Refusals.** In every refused case Mail is unchanged and the booking stays booked.

## Data

- **Delivered seed:** [`seeds/seed-1.json`](seeds/seed-1.json), 1,590,912 B, sha256 `c9a0391fd04d679ec99e8efe6b3ce8f073ecbb8cc57fae4c5d51912f97b00e15`. Its clock is `2026-11-18T09:00:00-08:00` and its zone is `America/Los_Angeles`. Its history runs from 2025-01-01 to 2026-12-31. It is one metro slice, `la-westside`: 28 ZIPs around Palms (90034).
  - 285 providers in 149 practices at 315 locations. All 25 specialties have at least 5 providers.
  - 581 weekly-hours templates and 1,432 dated closures or extra hours.
  - 12 fictional carriers with 36 plans, and 1,973 provider-plan acceptance rows with dates.
  - 1,359 dated reviews.
  - The household has four people: Hui (the account holder), a partner, and two children including Mia, whose plan changes on 2026-01-01. They have 77 visits across all 24 months, 4 fees and 171 notices.
  - Every month of the window has dated records.
  - [`seeds/seed-1.events.json`](seeds/seed-1.events.json) holds the scheduled `slot.opened` and `slot.closed` events. With the local raw files present, `node tools/generate-seeds.cjs --seed 1 --check` rebuilds the seed byte for byte and runs the realism checks below. In a public checkout, without the raw files, it runs only the checks that need none and names the ones it skipped (byte identity, k ≥ 3, the roster rule, the leak check and the wording audit):
    - no cloned month;
    - no review before its visit;
    - no overlapping visits;
    - no out-of-network visit without self-pay;
    - name and bio variety;
    - the leak check;
    - the wording audit;
    - the k-anonymity rule below.
- **Real records, de-identified.** 283 providers, with the ZIPs and cities of their offices, come from the CMS Doctors and Clinicians National Downloadable File (release of 2026-12-04, public domain). Each one is one real Los Angeles County clinician. The facts shown are kept as published, or coarsened as described below:
  - specialty;
  - credential;
  - gender;
  - video visits (CMS telehealth);
  - ZIP and mailing city of each office;
  - graduation year, shown only as a five- or ten-year band;
  - group size, shown only as a band;
  - for 10 providers, the CMS release that first lists them ("Listed on Visitwise since"); for the others that date is filled, drawn only from the shown graduation band.

  Every provider and practice has an invented name, and every street address is invented: in the campus ZIP 90095 it is a campus street name with an invented building number, and none matches a CMS address line. NPIs, PAC and enrollment ids, medical schools, group names and phones are dropped.

  A CMS clinician is seeded only when, replaying the published fallback rule (`tools/generate-seeds.cjs`) for every eligible clinician of the slice, at least 3 distinct Los Angeles County clinicians get exactly the same page (k ≥ 3 under the rule): the same shown specialty set, credential class, gender, shown graduation band, ZIP and mailing city of every shown address (and how many), practice-size band, video yes/no and, where shown, the CMS release that first lists them. The fallbacks, in order: a listing date drawn before 2025 from the shown band instead of the release, primary specialty only, a ten-year band, no band; each with two addresses, then one. Video status and ZIPs never change. A clinician whose class stays under 3 is replaced by another of the same specialty. No file records which fallback a provider took: every CMS-derived provider has the same label, the provenance sidecar holds only that label, and only totals are given. Only what the page itself shows, such as a decade band or no band, is visible. k is a count: the selection prefers clinicians who need fewer fallbacks, so the k matching clinicians are not equally likely to be the one shown.

  Practices do not reproduce real rosters. A practice showing two or more providers of one CMS group must match, under the same rule, at least 3 county groups of the same size band with addresses at every shown ZIP and city, each holding a distinct clinician with every member's full page; otherwise the group is split. Providers left on their own are combined into composite practices, invented groupings with at most one provider per CMS group, labelled `synthetic`. In seed 1 the smallest k is 3 and the smallest roster k is 3. With the raw files, `generate-seeds --check` recomputes both from the finished records, and fails if any committed file or example picture carries a per-provider fact beyond what the page shows; k on the union of all committed files is also 3.
- **Synthetic by necessity.** Reviews, hours, closures, insurance plans and their acceptance, the household, its visits, fees and notices are generated from hand-authored banks in our own words. Zocdoc's Terms of Use (§1, §7.2, §11, §12) forbid collecting reviews, availability and insurance content, so none was collected. Zocdoc's own result counts are left out for the same reason; the CMS count per specialty stands in. This is the change we proposed to the reviewer, who declined it on 2026-12-21 (see [Deviations](#deviations-from-the-approved-plan)); the v2 seeds replace these kinds.
- **Labels and checks.**
  - Every record carries a label in [`evidence/data/labels.json`](evidence/data/labels.json): 669 `mixed` and 3,756 `synthetic`.
  - Real-derived (`mixed`) shares: providers 283 of 285 (99.3%), locations 313 of 315 (99.4%), practices 73 of 149 (49.0%). The other practices are composite groupings of single providers, labelled `synthetic`, and the 2 invented dentists' practices. Across the three directory kinds it is 669 of 749 (89.3%).
  - [`evidence/data/real-data-report.md`](evidence/data/real-data-report.md) ([HTML](evidence/data/real-data-report.html)) is the `env-real-data` check, with the local collection statistics and the selection rule.
  - [`evidence/coverage/seed-1.md`](evidence/coverage/seed-1.md) counts the records Core actually loads, through the App's read tools: 29 cross-checks against the seed file. It also compares the seed's counts with the approved plan's.
  - `node tools/coverage.cjs --check` and `node tools/real-data.cjs --check` reproduce both reports.
- **Smoke fixture.** [`fixtures/minimal.json`](fixtures/minimal.json) holds 63 hand-authored records for the public verifier. It is not the evaluation seed.

## Deviations from the approved plan

- **Revised scope (agreed 2026-12-21).** In the [implementation review of 2026-12-21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7909494753) the reviewer applied the rule merged in #633: public business facts are kept as published and only private records are synthetic. The reviewer declined our [proposal of 2026-12-18](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7837119360) to keep reviews, hours, closures and plans synthetic, and asked for a catalog in the thousands. We [agreed](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7911833395). The revised scope:
  - **Catalog:** thousands of providers across Los Angeles County, covering its cities, specialties, genders and visit types. It is split across seeds, each under the 2 MiB `env.load_seed` cap, and the data report says how each seed's records were chosen.
  - **Public business facts as published:** real clinician names, practice names, street addresses, map points and practice phones. No invented names, groupings or 555 numbers for practices.
  - **What Zocdoc publishes about each provider:** the photograph, rating and sub-ratings, review count, accepted plans and languages, and each review's rating, date and reviewer exactly as displayed. Review text and the About text are rewritten with the same meaning (`text_policy: rewritten`, env-real-data rule 10), unless the reviewer asks for them verbatim.
  - **Synthetic:** office hours and closures, which Zocdoc's pages don't publish, and the open times generated inside them, all labelled `synthetic` with that reason. The household's appointments, holds, intake answers, fees and notices also stay synthetic.
  - **Not yet settled:** how the Zocdoc-published fields may be collected. We asked the reviewer which method PALE accepts, and collection waits for the answer.

  The approved plan text is unchanged; this README and [`contribution/dataset.json`](contribution/dataset.json) record the revised scope (`docs/review/proposal-lifecycle.md:34`). Until the new seeds are built, seed 1 below is still the v1 seed.
- **Seed counts.** The plan estimated about 140 providers, 55 practices and 65 locations per seed. Seed 1 holds 285, 149 and 315: at least 5 providers per specialty filter across 25 specialties, the k ≥ 3 rule, the roster rule (which splits real groups into smaller composite practices) and one location per practice per ZIP and city need them. It is still well under the 2 MiB cap. The approved plan text gives labels of `real` for the specialty list and geometry and `mixed` for specialty density. Under the scope we proposed, the providers, practices and locations themselves are `mixed`.
- **Routes.** The plan names hash routes. v1 uses the path routes declared in [`contribution/gui.json`](contribution/gui.json) (`/search`, `/doctor/<id>` and so on; see [`gui/README.md`](gui/README.md#pages)), and deep links go through the Host's `/open`. The plan's `vw-confirm` is the confirmation on `vw-appointment` (`?booked=1`). `vw-specialties`, the A to Z list, is added. `vw-household` and `vw-review` come with insurance changes and review writing in M3.
- **Registry location.** The registry is `visitwise.registry.json` at the repository root, not under `apps/`, for the reason given in [Run it](#run-it).
- **Speed through Core.** A full-size seed was generated for this measurement and not committed. On it, the App's own worst-case 14-day search takes about 61 ms. Through real Core over MCP the same call takes about 450–500 ms, and a 1 ms read takes about 400 ms, because Core reads, validates and rewrites the whole run state (about 3.7 MB) on every call. Through the Web Host a page's call costs about 0.8 s on seed 1, because the Host also runs `tools/list` before each `tools/call` (`runtime/web/server.cjs`), and calls are served one at a time. So a page that needs four reads takes about 3 s to become ready. These costs belong to the Host and Core, not to the App.

## Remaining work

Open review decision:

- **Collection method.** Which method PALE accepts for the Zocdoc-published fields: photographs, ratings, reviews and accepted plans ([question of 2026-12-21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7911833395)). The county-wide seeds are built once it is settled.

These are later milestones of the approved plan, not part of v1:

- **M2:** reschedule, the cancellation policy and fees, practice-side events such as a practice cancelling a visit, reminders and their notices.
- **M3:** insurance changes and plan drops (`insurance.set`, `patients.update`), writing reviews, ICS export, seeds 2 and 3 (a single parent with a teenager; a couple with an infant), and the optional Calendar, Contacts and Files demonstrations.
- **M4:** validation evidence and the control sweep for the M2 and M3 pages, and a fresh-checkout reproduction of the full plan.

## Licences

Code: MIT ([`LICENSE`](LICENSE)). Synthetic data and App-drawn SVG: CC0-1.0. CMS Doctors and Clinicians data: public domain, credited to CMS. CMS does not endorse Visitwise ([`data/NOTICE-cms.md`](data/NOTICE-cms.md)). Census TIGER/Line® and Gazetteer data: public domain, credited to the U.S. Census Bureau. TIGER/Line® is a registered trademark of the U.S. Census Bureau ([`data/NOTICE-census.md`](data/NOTICE-census.md)). The pictures in [`evidence/layout/shots-ref/`](evidence/layout/shots-ref/) are screenshots of zocdoc.com, © Zocdoc, Inc. They are redacted and included only as review evidence for the layout comparison. They are not licensed for reuse and not under this package's licences, and we will remove them on request.
