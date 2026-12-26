# Visitwise

Visitwise is a resettable doctor search and booking App for the PALE Environment Track. An agent finds providers by specialty, visit reason, place, language, insurance plan and time, reads profiles, availability and reviews, holds a slot for ten minutes and books it for someone in the household. Every booking checks the patient, the visit reason, new-patient rules, the coverage in effect on the visit date and the intake answers in a fixed order, so a task's outcome can be checked from the final state. Every booking also produces one notice that reaches the person's Mail inbox through the shared Messaging Router.

Visitwise is an independently branded App. [Zocdoc](https://www.zocdoc.com/) is its layout and workflow reference. Since the [review of 2026-12-21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7909494753), Zocdoc is also the source of the public facts it publishes about providers: photographs, ratings, review counts, reviewer labels, accepted plans, languages and profile details. These are taken from pages saved from the author's own browser session. Review and About texts are reworded. The App uses no Zocdoc logo or colours, and its own wording is checked against Zocdoc's pages (see [Data](#data) and [`gui/README.md`](gui/README.md#wording)). The saved pages stay on the author's machine. Redacted full-page pictures of the five reference pages are in [`evidence/layout/shots-ref/`](evidence/layout/shots-ref/) as review evidence (see [Licences](#licences)).

- **Approved plan:** [`proposals/environment/visitwise.md`](../../proposals/environment/visitwise.md), PR [#470](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470)
- **Version:** App 2.0.0 · Core API 1.2.0 · public runtime 1.6.0 · depends on Mail 1.3.0
- **Evidence index:** [`evidence/README.md`](evidence/README.md)

## Run it

You need Node.js 18 or newer. The App, its tests and the Host need no `npm install`.

```sh
# App-only tests and the walkthrough (from this directory)
npm test                 # 76 business tests, no runtime needed
npm run check:tools      # tools.json and the seed, events and state schemas match tools/build-tools.cjs
npm run build:tools      # regenerates them after a change to tools/build-tools.cjs
npm run example          # search, hold, book for Mia, the notice, and the three example events with their effects
npm run test:perf        # timings on a generated full-size seed, written to /tmp and never committed
npm run test:zocdoc      # the Zocdoc capture parsers; without the local captures, the group that needs them is skipped
npm run test:mcp         # the MCP tests below, run from this directory

# From the repository root: contracts, real Core verification with Mail, and the 13 MCP tests
npm run contracts:check
npm run app:verify -- --app apps/visitwise --with examples/apps/mail --output .artifacts/visitwise.json
node --test apps/visitwise/tests/mcp/core.test.cjs apps/visitwise/tests/mcp/mail.test.cjs

# The Visitwise → Mail delivery demo: allowed, plan_changed, or the refused no_grant, mail_absent, unknown_ack, incompatible_contract
node apps/visitwise/examples/deliver-to-mail.cjs allowed
node apps/visitwise/examples/deliver-to-mail.cjs plan_changed

# The GUI on the shared Web Host with seed 1 loaded through Infra (prints an access link; 127.0.0.1 only)
node apps/visitwise/gui/serve.cjs

# The browser tests, inside the Playwright image (evidence/runs/README.md has the docker command)
node --test --test-reporter=spec apps/visitwise/tests/browser/gui.test.cjs

# The bare Host, which starts on the smoke fixture
node runtime/web/server.cjs --app visitwise --registry visitwise.registry.json --run vw-dev --profile sandbox
```

`gui/serve.cjs` starts the same public Host, loads seed 1 with Infra's `env.load_seed`, closes the Infra connection and prints the link to open. `--seed minimal` loads `fixtures/minimal.json`, and `--seed <file>` loads any seed file ([`gui/README.md`](gui/README.md#running-it)).

`visitwise.registry.json` sits at the repository root. It registers Visitwise 2.0.0 and Mail 1.3.0, with the registry clock `2026-12-19T09:00:00-08:00`. That is also the dev seed's `virtual_now` and the value in `fixtures/clock.json`.

The registry can't live in `apps/`. Core only accepts package paths inside the registry's own folder, so `../examples/apps/mail` is refused there, and a registry without Mail fails the pinned dependency. `apps.registry.json` is left unchanged, because its runtime test counts exactly seven Apps.

Always pass `--registry visitwise.registry.json`. Without it, `service.cjs` prepares Visitwise without Mail and refuses to start.

## What is in v2

v2 keeps the M1 workflows of the approved plan: search, profiles, availability, hold and book, saved providers and the booking notice. It moves them onto the data model of the revised scope (see [Deviations](#deviations-from-the-approved-plan)). The catalog is now what Zocdoc's listing and profile pages publish, and only the office hours and closures, practice policies, intake questions and the household are synthetic. v2 also adds the plan-drop event from M3.

- **Seed shape.** Seeds use `visitwise.seed.v2`, and a v1 seed is refused with `invalid_seed`. Specialty ids are Zocdoc's 72 specialty slugs, for example `pediatricians` and `family-physicians`.
- **Multi-seed.** The catalog is split across seeds:
  - Seeds are `seeds/seed-<n>.json`, numbered from 1 without gaps.
  - Each seed validates on its own and stays under the 2 MiB `env.load_seed` cap.
  - Its `seed_id` is the file name.
  - `household.get` returns `seed_id` and `seed_schema`, and the search diagnostics name the seed.
  - So far only seed 1, the dev seed, exists.
- **Version.** The App is 2.0.0, because seeds and tool results changed incompatibly (see [Versions](#versions)).

| Workflow | Tools | Notes |
| :--- | :--- | :--- |
| Search | `search`, `specialties.list`, `specialties.get`, `plans.list` | <ul><li>**Filters:** specialty, visit reason or words (`query`), ZIP and distance, a date range of up to 14 days, language, gender, visit type, plan and new patients.</li><li>**Results:** one result list feeds both the list and the map pins. Each result has `next_open`, the provider's `photo` and the `accepts` line.</li><li>**`include_later: true`:** also lists a provider whose first open time falls after the range, within 90 days of `date_from`, with `next_open: null` and `next_available` set for the "Next available" button.</li><li>**`language_options`:** the provider count per spoken language for the same search without its language filter, so every option offered finds someone.</li><li>**Specialties:** `specialties.list` returns the 72 specialties and each visit reason with its `ages`.</li></ul> |
| Profile | `providers.get`, `providers.availability`, `practices.get`, `reviews.list` | <ul><li>**Provider:** name and credentials, `photo`, NPI, and the facts as published (highlights, board certifications, hospital affiliations, education, awards).</li><li>**Locations and plans:** locations, and accepted plans by date. `from` and `to` are null where no date is published.</li><li>**Insurance:** the `accepts` line and its `source`, with the listing's `accepted_carriers` and `insurance_more_count`.</li><li>**Practice and patients:** new-patient status, and the practice (CMS group, size band, policies, intake questions).</li><li>**Reviews:** the published review summary and the reviews.</li><li>**Discovery-only:** a `discovery_only` provider is known only from a listing page, and offers its specialties' visit reasons.</li></ul> |
| Book | `slots.hold`, `slots.release`, `holds.get`, `appointments.book` | <ul><li>**Hold:** a 10-minute hold in virtual time, then the checks below. `slots.hold` takes an optional `patient_id` and `visit_reason_id`; with both, it checks the reason's age rule as booking does (`patient_not_eligible`).</li><li>**Hold status:** `holds.get` reads a hold as `active`, `expired`, `released` or `booked`, with its `appointment_id`.</li><li>**Notice:** one `booking_confirmed` notice per booking.</li></ul> |
| Household | `household.get`, `appointments.list`, `appointments.get`, `notices.list`, `notices.outbound`, `saved.add`, `saved.remove` | <ul><li>**Household:** patients, coverages by date, guardians, active holds, the virtual time and local date, the region's cities, `seed_id` and `seed_schema`.</li><li>**Appointments:** `appointments.list` takes `when` (`upcoming`, `past` or `all`). Each appointment carries the provider's `photo`, `out_of_network_after_change`, and its history.</li><li>**History rows:** each row has a label, who acted, and a sentence such as "Reminder sent by Visitwise".</li><li>**Also:** notices and saved providers.</li></ul> |

All tools are prefixed `visitwise.`. Writes carry `request_id` and `expected_version`.

Core returns these statuses:
- `invalid_arguments`
- `permission_denied`
- `stale_version`
- `idempotency_conflict`
- `duplicate: true` for a repeated `request_id`

Infra-only operations are not available to the Agent or the browser: `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle` and `env.advance_time`.

**Fields new in v2:**
- **`photo`** is `null` or `{src, width, height, bytes, sha256}`, everywhere it appears. `src` is a path the Web Host serves from `gui/public/photos/`.
- **Reviews** keep Zocdoc's `date_label` as shown, with `verified` for a confirmed patient.
- **`submitted_at`** is null when the page gives no date. The `newest` sort puts undated reviews after the dated ones, in page order.
- **The review summary** is the published `{count, overall, bedside, wait}`.

### Booking checks

`visitwise.appointments.book` runs these checks in order. The first one that fails is returned, and nothing is written.

| Order | Check | Error |
| :--- | :--- | :--- |
| 1 | The hold exists and was not already booked or released | `not_found` |
| 2 | The hold has not expired | `hold_expired` |
| 3 | The slot is still open | `slot_unavailable`, with alternatives |
| 4 | The patient is in the household | `not_found` |
| 5 | The visit reason is valid for this provider and patient, and the patient's age fits it on the visit date | `not_found` (unknown id); `invalid_visit_reason` (not offered, needs an in-person visit, or returning patients only); `patient_not_eligible` (the reason names an age or life stage the patient is outside; see [Rules](#rules)) |
| 6 | A new patient needs a provider accepting new patients | `not_accepting_new_patients` |
| 7 | Coverage on the visit date | `invalid_arguments` (`self_pay` and `coverage_id` together); `not_found` (plan not on file); `coverage_inactive`; `coverage_required` (no plan on that date: use `self_pay`); `out_of_network` |
| 8 | Intake answers | `invalid_intake_answer` (unknown question, wrong type, not an option); `intake_required` |

`slots.hold` checks a few things before it writes anything:
- The slot id, provider and location exist (`not_found`).
- The patient and the visit reason exist, when given (`not_found`).
- With both a patient and a visit reason, the same age rule as step 5 applies (`patient_not_eligible`). This check comes before the open-slot check, so a refusal for age doesn't depend on who holds the time.
- The slot is open (`slot_unavailable`).

Core's coded errors carry only a status and a message. A `slot_unavailable` message therefore always ends with a JSON array of up to three open slots, for example `Alternatives: ["slot:prv-001:loc-003:in_person:20261220T0930", …]`:
- These are the same provider's open slots with the same visit type, soonest first, from the requested date (or today) through the next 14 days.
- An empty array means there is no open time in that window.
- Before the alternatives, the message names the cause as `Reason: <code>.`. The code is `taken`, `blocked_by_practice`, `booked_by_household`, `held_by_household` or `started`.
- `holds.get` reports the same code as `slot_unavailable_reason`.

Other read errors:
- `not_found`: an unknown id, or a ZIP outside Los Angeles County.
- `invalid_date_range`: the range is reversed, or longer than 14 days.
- `already_saved`.

### Rules

- **Slots.**
  - Slot ids are `slot:<provider>:<location>:<in_person|video>:<YYYYMMDD>T<HHMM>`, in Los Angeles local time.
  - Slots come from weekly templates, minus `closed` exceptions, plus `extra` blocks and `slot.opened` events, minus `slot.closed` events.
  - Slots that have started don't exist.
  - A household booking or live hold also blocks overlapping slots of the same provider.
- **Other patients' bookings are computed, not stored.** A template slot is taken when `fnv1a32(slot_id) / 2^32 < fill_rate × lead_factor`, where `lead_factor = 1 − 0.65 · min(days ahead, 14) / 14`. The same seed and clock always give the same open slots.
- **Holds** last 10 minutes of virtual time. An expired hold stays on record but is ignored, so its slot reads `open` again.
- **Versions.**
  - `expected_version` is the run's version.
  - Every Infra event raises it: `slot.closed`, `slot.opened`, `provider.plan_dropped` and `env.advance_time`.
  - A page that was open when a slot was taken or a hold expired therefore gets `stale_version` first. The GUI then reloads and shows the actual cause: the time was taken (with alternatives), or the hold ended.
- **Network.**
  - A provider is in network on a date when one of its `accepted_plans` entries covers it. A null `from` or `to` is open-ended. Zocdoc publishes which plans a provider takes but not since when, so seed plans are undated. A dated end only comes from the `provider.plan_dropped` event.
  - The patient's plan is the coverage active on the visit date.
  - A returning patient has a completed visit at the same practice before the slot.
- **The "Accepts" line.**
  - `accepts` is `{carriers, more_count, carrier_count, source}`, where `carriers` holds at most three names.
  - When a provider has `accepted_carriers` (the listing's carriers, set where the plan list is partial), the line lists the carriers active on the date and adds `insurance_more_count`. Its `source` is `listing`.
  - Otherwise the line lists the carriers of the plans accepted on the date, in name order, with `source: plans`.
  - Network checks always use the plans.
- **Age rules** ([`src/eligibility.cjs`](src/eligibility.cjs)).
  - Only a visit reason whose label names an age or life stage has a rule, and the first matching rule wins:
    - `<n> Day/Week/Month Well-Baby Checkup` runs from that age until the next checkup in the series. The last checkup, at 30 months, runs until 3 years, and "3-7 Day" covers 3 to 7 days.
    - "newborn" means under 28 days.
    - "infant" means under 12 months.
    - "adolescent" or "teen" means 10 to 19 years.
    - "pediatric" or "child" (also "child's" and "childhood") means under 18 years.
  - Other reasons have no age rule.
  - The patient's age is taken from the date of birth on the visit's local date.
  - Each reason's range is its `ages` field. The refusal reads `"<label>" is for <range>; the patient is <n> <days|months|years> old on <YYYY-MM-DD>.`
- **Languages.** Each language has one display name, and seeds' spellings and ISO codes map to it (Persian and `fa` both read as Farsi). The filter's options and matches therefore agree with the profiles.
- **Time.**
  - All dates and times are `America/Los_Angeles`, and business time comes from Core's virtual clock.
  - On the spring-forward day the skipped hour has no slots. On the fall-back day a repeated wall time means its first occurrence.
- **Notices.**
  - Each booking produces one `booking_confirmed` notice. A plan drop produces one `plan_changed` notice per affected visit.
  - A notice goes to the guardian for a dependent, otherwise to the account holder.
  - A notice never contains the visit reason or intake answers.
  - Its deep link is `{app_id: visitwise, route_id: vw-appointments, object_id: <appointment id>}`, as in the approved wire example.

### Versions

App 2.0.0 replaces the 1.0.0 submitted with v1. PALE's docs set no numbering rule, but they pin exact versions:
- Core refuses a registry whose pinned version differs from the package's.
- Core refuses a stored run state from another package version.

The bump follows semantic versioning. Mail 1.3.0 was a minor version because it added attachment tools and kept its existing tool schemas ([`examples/apps/mail/README.md`](../../examples/apps/mail/README.md)). v2 instead breaks callers:
- v1 seeds are refused.
- Specialty ids changed.
- Some result fields were removed, such as the review's `visit_month` and the provider's `grad_year_band`.
- Some fields became nullable.

A v1 run state is therefore refused by version instead of failing schema checks.

### Events

Events are Infra only and arrive through `env.apply_event`. Core applies each one at its `at` time.

- **`visitwise.slot.opened`** (`{slot_id, provider_id, location_id, start, visit_type}`) makes a slot read `open`, which also covers extra hours.
- **`visitwise.slot.closed`** (`{slot_id, reason: taken | blocked}`) removes a slot from availability. A household hold on it is lost, so the next booking attempt returns `slot_unavailable`.
- **`visitwise.provider.plan_dropped`** (`{provider_id, plan_id, effective_from}`) means the provider stops taking the plan from that local date:
  - The accepted-plan entry ends on that date. An entry that would only start on that date is removed.
  - From that date, search and booking treat the plan as out of network, so a booking under it is refused with `out_of_network`.
  - Each of the household's booked visits under that plan, from that date on, stays booked. It is flagged `out_of_network_after_change: true`, gets a `plan_changed` history row ("Plan no longer in network (simulated change)", recorded by Visitwise), and gets one `plan_changed` notice.
- **Simulated events.** Scenario events about real providers are simulated and labelled synthetic:
  - Seed events come from the seed generator, which is a `synthetic` source in [`contribution/dataset.json`](contribution/dataset.json).
  - Nothing Visitwise writes for them puts words in a practice's mouth. The history row attributes the change to no one.
  - The `plan_changed` notice speaks in Visitwise's own voice. Its title is "Plan change for an upcoming visit", and its body reads like "In this simulation, Aetna PPO is no longer in network for Dr. … from December 27, 2026. Leo's visit on … stays booked; check the coverage before the visit." It names no visit reason.
- **Errors:**
  - `invalid_event` covers these cases:
    - For slots: the id disagrees with the payload or the local start, the visit type isn't offered, or the start is at or before the event time.
    - For a plan drop: `effective_from` is not a date or is before the event's own local date, or the provider doesn't take the plan on that date.
  - `not_found`: an unknown provider, location, slot or plan.
  - `slot_booked`: the household has booked that slot. A practice cancellation is an appointment event, which comes in M2.
- A refused event changes nothing and doesn't move the clock.

`examples/scenario.json` holds the one event the public verifier applies. `examples/events.json` holds one event of each kind, and `npm run example` applies all three.

### Mail

Mail 1.3.0 is a required dependency (`app.json` `dependencies`; `contribution.json` `required_apps: ["mail"]`).

- **How a notice is sent.**
  - The booking or event commits locally. For an event, Infra first brings Mail's clock to the event time (`env.advance_time`), so Mail receives the notice when Visitwise wrote it.
  - The trusted Infra harness then reads the CloudEvent with `visitwise.notices.outbound` over the Visitwise business (Agent-role) connection. It uses that connection because Core gives an Infra connection only the `env.*` operations.
  - The harness publishes the event with `router.publish` under the fixed publisher identity `urn:pale:app:visitwise:account:acct-patient-001`.
- **What is sent.**
  - Event type: `org.pale.mail.notification.v1`.
  - Channel `channel.email`, message schema `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`.
  - Event id: `evt-vw-<notice id>-<8-hex content digest>`.
  - The two notice kinds, `booking_confirmed` and `plan_changed`, use the same message shape.
- **Retries.** A retry keeps the same id, and an id reused after `env.reset` can't collide with an earlier one.
- **Schema checks.** `schemas/router-message.schema.json` is a byte-for-byte copy of Mail's. `tests/mcp/mail.test.cjs` checks three things:
  - the copy still matches Mail's;
  - the fixture's booking notices validate against Mail's wire schema;
  - the `plan_changed` notice that the example plan drop writes validates too.
- **Evidence.** [`evidence/dependencies/mail-booking.md`](evidence/dependencies/mail-booking.md) holds the six delivery cases of `examples/deliver-to-mail.cjs`:
  - `allowed`: a booking notice, with the duplicate and conflict retries;
  - `plan_changed`: seed 1's `plan_dropped` event flags one booked visit, and its `plan_changed` notice reaches the guardian's inbox once. Neither the message nor Mail's copy names the visit reason or an intake answer;
  - the refused cases: `recipient_not_authorized`, `recipient_unavailable`, `incompatible_contract`, and an unconfirmed acknowledgement.

  `tests/mcp/mail.test.cjs` runs all six.
- **Refusals.** In every refused case Mail is unchanged and the booking stays booked.

## Data

- **Dev seed.** [`seeds/seed-1.json`](seeds/seed-1.json), 365,095 B, sha256 `70373e9e5a55d1562a49c899ad345064ba2d24d96eb5d840bca14372dec6992a`. Its clock is `2026-12-19T09:00:00-08:00`, the day after the latest capture was saved, so every published review and profile state lies before the run. Its zone is `America/Los_Angeles`. The clock lives in one file, [`data/clock.json`](data/clock.json), and every seed, [`contribution/dataset.json`](contribution/dataset.json), the registry and `fixtures/clock.json` take it from there. The metro is `la-county` (all of Los Angeles County; the household's home ZIP is 90034).
  - 606 records: 25 providers, 15 practices, 18 locations, 5 carriers, 1 plan, 50 reviews, 38 weekly-hours templates, 360 closures and extra hours, 4 household people, 29 visits, 1 fee and 60 notices.
  - [`seeds/seed-1.events.json`](seeds/seed-1.events.json) holds 6 scheduled events. In one, a simulated change, the household's plan (Aetna PPO) is no longer in network for Dr. Parisa Khorsandi from 2026-12-27, before a booked visit (`provider.plan_dropped`). The real practice announced no such change. The other five open or close a slot.
  - [`seeds/seed-1.provenance.json`](seeds/seed-1.provenance.json) records the inputs by SHA-256, the CMS joins, what was left out and why, the household roles, and the rewrite and map checks below.
  - This is a development build. The county-wide region seeds, each under the 2 MiB `env.load_seed` cap, are built once the reviewer settles the collection method ([Remaining work](#remaining-work)).
- **How it was built.** `node tools/build-seeds.cjs --dev --single` builds the seed from two local inputs. It uses Node built-ins only, makes no network request and gives the same bytes on every run.
  - **Zocdoc pages:** five pages saved in the author's own browser session on 2026-12-18, not signed in: the home page, one search result list, one provider profile, the specialty directory and the pediatricians-in-Los-Angeles directory page. `npm run zocdoc:parse` parses them into records.
  - **CMS:** the CMS Doctors and Clinicians National Downloadable File, release 2026-12-04 (public domain). It gives a provider's NPI, gender and the first release that lists them, where the page shows none. 14 providers join by name and office ZIP, 1 has an NPI that is not in the file, 1 is a facility rather than a clinician, and 9 have no match.
  - **Raw files:** the saved pages and the CMS files stay on the contributor's machine, outside the repository ([`data/PROVENANCE.md`](data/PROVENANCE.md)).
  - **Selection:** every provider on the saved pages with an office in Los Angeles County and one of Zocdoc's 72 specialties is kept. Left out: 3 video-only listings without an office address and 11 providers with no office in the county. 1 video-only listing is merged into its in-person twin.
- **Labels.** Every record carries a label in [`evidence/data/labels.json`](evidence/data/labels.json): 24 `real`, 90 `mixed` and 492 `synthetic`.
  - **`real`:** the 18 locations, 5 carriers and 1 plan, as published.
  - **`mixed` providers (25):** the About text is rewritten and the fill rate generated. NPI, gender and listing date come from CMS where the page shows none.
  - **`mixed` practices (15):** the mark, cancellation policy and intake questions are generated. A practice the pages don't name takes the clinician's CMS group, or else is the clinician's own office.
  - **`mixed` reviews (50):** the text is rewritten.
  - **`synthetic`:** weekly hours and closures, which Zocdoc's pages don't publish, and the household's people, visits, fees and notices. Each provider's fill rate is calibrated to the open-slot counts per day the pages show.
- **Public and identifying fields.** `public_fields` in [`evidence/data/real-data.json`](evidence/data/real-data.json) lists the fields kept exactly as published:
  - providers: `zocdoc_slug`, `npi`, `first_name`, `middle_name`, `last_name`, `suffix`, `display_name`, `credential`, `specialty_label`, `highlights` (Zocdoc's badge titles), `photo.src` and `photo.sha256`;
  - practices: `name`, `phone`, `cms_group_name` and `org_pac_id`;
  - locations: `name`, `street`, `suite`, `city`, `state`, `zip` and `phone`;
  - carriers and plans: `name`;
  - reviews: `author_label` and `date_label`, as displayed.

  `identifying_fields` is empty for every kind. Every published field above is a public business fact, and the household is invented.
- **Rewrite policy.** Review texts and About texts are rewritten with the same meaning (`text_policy: rewritten`, env-real-data rule 10). Ratings, dates, reviewer labels and visit types are kept as displayed. The rewrites are kept in the local raw folder. Each is used only while the SHA-256 of its original still matches the saved page, so a changed review goes back on the rewrite queue. Two checks guard the wording:
  - **Against its original:** the build refuses a rewrite that shares 5 or more words in a row with its own original. Case and punctuation are ignored, and proper names such as a school or hospital are left out. 23 About texts and 50 reviews were checked; the longest shared run is 4 words.
  - **Against every saved page:** the wording audit ([`evidence/layout/wording-audit.py`](evidence/layout/wording-audit.py), given the rendered pages and the seed) finds no run of 4 words that a rendered review text, About text or notice shares with any of the five saved pages. Published facts are exempt.
- **Photos.** [`gui/public/photos/`](gui/public/photos/) holds 25 provider portraits, 57.7 KiB in all, as published on the providers' Zocdoc profiles and cards. They are cropped square and resized to 140 px WebP ([`NOTICE.md`](gui/public/photos/NOTICE.md)). Each provider's `photo` gives its file's size and SHA-256.
  - The portraits are not openly licensed; whether they may ship is part of the collection question.
  - Practice and carrier marks are generated drawings.
- **County map.** [`gui/src/geo/la-county.js`](gui/src/geo/la-county.js), 164,750 B, is built by `tools/build-geo.cjs` from the Census TIGER/Line 2026 and Gazetteer files ([`data/NOTICE-census.md`](data/NOTICE-census.md)). It holds the county mainland's land, 37 water areas, 129 roads and 192 place labels, without ZIP outlines. The seed build checks that all 18 offices lie on land inside the map.
- **Household roles.** The household is Hui (the account holder), her partner Haoran and their children Mia and Leo. 3 of the 13 provider roles are filled:
  - `pedA`: Dr. Parisa Khorsandi, the children's pediatrician;
  - `pcpHui` and `pcpHaoran`: two family physicians.

  The other 10 roles have no provider of their specialty on the saved pages: dentist, OB-GYN, physical therapist, therapist, allergist, optometrist, dermatologist, ENT, orthopedist and gastroenterologist. Their visits are left out until the real capture. The table is in [`evidence/data/record-kinds.md`](evidence/data/record-kinds.md).
- **Card-only providers.** 24 of the 25 providers, including both family physicians, have no saved profile and are known only from a directory or results card (`discovery_only`). A card shows no languages, full plan list or visit reasons, so those fields are left empty, not invented. It shows no NPI or gender either; those come from the CMS file for the 14 that join it and are empty for the other 10. The final seeds will hold only providers with a saved profile.
- **Held sources.** Neither source is downloaded until the reviewer answers.
  - **NPPES NPI Registry (CMS):** would give NPIs and practice addresses for providers who are not in the CMS file.
  - **U.S. Census Bureau Geocoder:** would give a map point for an office whose page shows none. Every office in this seed has its map point from its page.
- **Checks.** Run from `apps/visitwise`. `<raw>` is the contributor's local raw folder, which the first two commands and the leak check need.

  | Command | Result |
  | --- | --- |
  | `node tools/build-seeds.cjs --raw <raw> --dev --single --check` | The seed, its events and sidecar, the specialty, visit-reason and region files and the photos rebuild byte for byte. The clock is the same in every file. |
  | `node tools/build-geo.cjs --census <raw>/census --check` | The base maps (`gui/src/geo/la-county.js` and v1's `la-westside.js`), `data/zcta.json` and `data/slices.json` rebuild byte for byte. |
  | `node tools/coverage.cjs --check` | 31/31 cross-checks pass; Core loads 606 records, the seed's count ([`evidence/coverage/seed-1.md`](evidence/coverage/seed-1.md)). |
  | `node tools/real-data.cjs --check` | `check_real_data: PASS`; no report is stale ([`evidence/data/real-data-report.md`](evidence/data/real-data-report.md), [HTML](evidence/data/real-data-report.html)). |
  | `node tools/leak-check.cjs --raw <raw>` | 0 hits. It finds no real person in the household, no 8-word run of a saved review or About text, and no session value or local path. |
- **Smoke fixture.** [`fixtures/minimal.json`](fixtures/minimal.json) holds 63 hand-authored records for the public verifier. It is not the evaluation seed.

## Deviations from the approved plan

- **Revised scope (2026-12-21).** In the [implementation review of 2026-12-21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7909494753) the reviewer applied the rule merged in #633: public business facts are kept as published and only private records are synthetic. The reviewer declined our [proposal of 2026-12-18](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7837119360) to keep reviews, hours, closures and plans synthetic, and asked for a catalog in the thousands. We [agreed to that scale](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7911833395) and asked how the data may be collected. This version follows the review, except for the two departures listed below:
  - **Catalog:** thousands of providers across Los Angeles County, covering its cities, specialties, genders and visit types. It is split across seeds, each under the 2 MiB `env.load_seed` cap, and the data report says how each seed's records were chosen.
  - **Public business facts as published:** real clinician names, practice names, street addresses, map points and practice phones. No invented names, groupings or 555 numbers for practices.
  - **What Zocdoc publishes about each provider:** the photograph, rating and sub-ratings, review count, accepted plans and languages, and each review's rating, date and reviewer exactly as displayed.
  - **Synthetic, as the review says:** open times, and the household's appointments, holds, intake answers, fees and notices.
  - **Two departures from the review, not agreed yet:**
    - **Office hours and closures are synthetic.** The review asks for each practice's real ones. The saved Zocdoc pages show none, and we have no other source yet, so they are generated and labelled `synthetic` with that reason.
    - **Review text and the About text are reworded.** The review asks for the real review text. Env-real-data rule 10 treats prose as expression, to be rewritten or shipped under a licence, and we have no licence. The meaning is kept (`text_policy: rewritten`).
  - **Not yet settled:** how the Zocdoc-published fields may be collected. We asked the reviewer which method PALE accepts, and collection waits for the answer.

  The approved plan text is unchanged; this README and [`contribution/dataset.json`](contribution/dataset.json) record it (`docs/review/proposal-lifecycle.md:34`). This version delivers the data model, pages and checks for that scope on a dev seed built from the five pages saved on 2026-12-18 (see [Data](#data)). The county-wide region seeds follow once the collection method is settled ([Remaining work](#remaining-work)).
- **Seed counts.** The plan estimated about 140 providers per seed. The revised scope asks for thousands across the county, in region seeds. This version's dev seed holds the 25 providers on the saved pages; see [Remaining work](#remaining-work).
- **Plan drops.** The plan put plan drops in M3. This version adds the Infra event `visitwise.provider.plan_dropped`, because Zocdoc publishes no plan dates and the approved "acceptance ends next month" case needs one. The insurance-change tools stay in M3.
- **Routes.** The plan names hash routes. Visitwise uses the path routes declared in [`contribution/gui.json`](contribution/gui.json) (`/search`, `/doctor/<id>` and so on; see [`gui/README.md`](gui/README.md#pages)), and deep links go through the Host's `/open`. The plan's `vw-confirm` is the confirmation on `vw-appointment` (`?booked=1`). `vw-specialties`, the A to Z list, is added. `vw-household` and `vw-review` come with insurance changes and review writing in M3.
- **Registry location.** The registry is `visitwise.registry.json` at the repository root, not under `apps/`, for the reason given in [Run it](#run-it).
- **Speed through Core.** Measured in v1 on a full-size seed that was not committed. On it, the App's own worst-case 14-day search takes about 61 ms. Through real Core over MCP the same call takes about 450–500 ms, and a 1 ms read takes about 400 ms, because Core reads, validates and rewrites the whole run state (about 3.7 MB) on every call. Through the Web Host a page's call cost about 0.8 s on the v1 seed, because the Host also runs `tools/list` before each `tools/call` (`runtime/web/server.cjs`), and calls are served one at a time. So a page that needed four reads took about 3 s to become ready. The dev seed is much smaller and its pages are ready sooner; the times are in [`evidence/runs/README.md`](evidence/runs/README.md). Large region seeds will be nearer the v1 figures. These costs belong to the Host and Core, not to the App.

## Remaining work

Open review decisions:

- **Collection method.** Which method PALE accepts for the Zocdoc-published fields: photographs, ratings, reviews and accepted plans ([question of 2026-12-21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7911833395)). The county-wide seeds are built once it is settled.
- **Hours and wording.** Whether synthetic hours and closures and reworded review and About texts are acceptable, or which source or licence to use instead (see [Deviations](#deviations-from-the-approved-plan)).

Waiting on the collection method:

- **The county catalog.** Thousands of profile-backed providers across Los Angeles County, in region seeds under the 2 MiB cap, with the report saying how each was chosen. The page parsers and the seed builder are ready (`tools/zocdoc-*.cjs`, `tools/build-seeds.cjs`). The browser test "every seed" is marked `todo` until there is more than one seed.
- **Gaps of the dev seed that the catalog closes:**
  - 24 of its 25 providers come from a listing page only, without a saved profile, so they have no languages, full plan list or visit reasons of their own. 10 of them also have no NPI or gender, because they don't join the CMS file.
  - 10 of the household's 13 care roles have no provider yet.
  - The captures hold one plan, so Mia's plan change is left out.
  - No clinician is closed to new patients. The browser test's `not_accepting_new_patients` step is skipped, and the business test covers it.
  - The searches are at most 3 pages long, so no page shows the pager's gap mark ("1 2 3 … 5"). A business test covers its page numbers.
- **Held sources:** the NPPES registry, for clinicians not in the CMS file, and the Census geocoder, for offices without a map point on the page. Neither has been downloaded.

Later milestones of the approved plan:

- **M2:** reschedule, the cancellation policy and fees, practice-side events such as a practice cancelling a visit, reminders and their notices.
- **M3:** insurance changes (`insurance.set`, `patients.update`), writing reviews, ICS export, seeds 2 and 3 (a single parent with a teenager; a couple with an infant), and the optional Calendar, Contacts and Files demonstrations.
- **M4:** validation evidence and the control sweep for the M2 and M3 pages, and a fresh-checkout reproduction of the full plan.

## Licences

Code: MIT ([`LICENSE`](LICENSE)). Synthetic data and App-drawn SVG: CC0-1.0. Provider photographs ([`gui/public/photos/`](gui/public/photos/NOTICE.md)) and the facts Zocdoc publishes (ratings, review counts, reviewer labels, plans, badge titles and profile details) are as shown on zocdoc.com. They are included as public listing facts under the revised scope. They are not under this package's licences, and we will remove them on request. The reworded review and About texts restate published content in new words. CMS Doctors and Clinicians data: public domain, credited to CMS. CMS does not endorse Visitwise ([`data/NOTICE-cms.md`](data/NOTICE-cms.md)). Census TIGER/Line® and Gazetteer data: public domain, credited to the U.S. Census Bureau. TIGER/Line® is a registered trademark of the U.S. Census Bureau ([`data/NOTICE-census.md`](data/NOTICE-census.md)). The pictures in [`evidence/layout/shots-ref/`](evidence/layout/shots-ref/) are screenshots of zocdoc.com, © Zocdoc, Inc. They are redacted and included only as review evidence for the layout comparison. They are not licensed for reuse and not under this package's licences, and we will remove them on request.
