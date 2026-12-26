# LittleNest — daycare & preschool portal

LittleNest is a resettable daycare and preschool parent portal for one
childcare centre, modelled on Brightwheel
(<https://mybrightwheel.com/>). Six workflows: enrolment and
withdrawal, daily attendance check-in/check-out, activity feed
(meals, activities, health notes), pickup authorisation, monthly
billing, and parent-community announcements/events. A parent enrols
a child with allergy and medical notes; staff check children out
only to authorised pickup people with a photo ID on file; a meal that
conflicts with a child's allergy note is blocked at write time;
invoices are issued monthly with explicit due dates and closure-day
credits. Every write is a versioned state transition
(`expected_version` + `request_id`), so an agent must read current
state — who is present, who may collect, what is owed — before
acting. All children and families are fictional.

Reference product: Brightwheel, `https://mybrightwheel.com/` (the
approved proposal's `brightwheel.com` address redirects to an
unrelated company; corrected here and in the evidence index per the
approval note). Where Brightwheel has no equivalent screen, the gap
is named in `evidence/layout/README.md` rather than borrowed from
another product.

## Revised scope (real public surroundings, synthetic families)

Agreed with the reviewer before collection (PR #346 approval note
2026-12-15; scope agreement 2026-12-16) and recorded here and in
`contribution/dataset.json`: the centre's and families' own records
(children, attendance, meals served, health notes, pickups,
invoices, posts) stay synthetic, because a real centre's family
records are private and never published. The centre around them is
taken from public sources:

- one Brightwheel directory provider's ages served (**18 mos – 5
  yrs**), hours (**6:30am – 5:30pm**), centre type and full-time
  schedule, under an invented name and address with nothing linked
  to it in the seed;
- rooms sized by California Title 22 staff-to-child ratios (toddler
  component 18–36 months **1:6**, maximum group 12; preschool
  **1:12** per teacher): 2 toddler + 6 preschool rooms, capacity 96;
- meals built from USDA food items and CACFP meal components
  (breakfast: milk + fruit/vegetable + grain; lunch: milk +
  meat/alternate + vegetable + fruit + grain; snack: two
  components).

The directory page does not publish days or enrolment capacity, so
days (Mon–Fri), capacity (96, from the ratio-sized rooms) and
part-time places are invented and named in `invented_fields`.
Whatever the public pages showed at collection (2026-12-26) is real;
earlier months filled in from those facts are labelled as filled in
in the data report. Raw pages stay on the contributor's machine.
The dataset is the **default seed in `app.json`**
(`fixtures.seed` → `dataset/seeds/littlenest-centre.json`), so a
standard Host run opens it; it fits one `env.load_seed` request
(under the 2 MiB cap). The data report is in the
`pale-env:env-real-data` format under `evidence/data/`.

## Clock

The seed is built for and must be loaded with `virtual_now`
**`2026-11-15T09:00:00-08:00`** (Sunday; last centre day Friday
2026-11-13). `fixtures/clock.json` sets the same initial time for
App-only launches. A reference run that starts at the registry time
instead must load the seed with its own `virtual_now` as above,
otherwise it opens after two weekdays without attendance and the
closure event is refused, since Core never moves an App's clock
back. Reset restores the loaded seed (`reset_scope: app_instance`).

## Workflows and tools

Reads: `littlenest.centre.get`, `children.list`, `children.get`,
`classrooms.list`, `attendance.list`, `activities.list`,
`health_notes.list`, `invoices.list`, `community.list`,
`pickup.list`, `menu.list`.
Writes (all require `expected_version` + `request_id`):
`enrolment.create`, `enrolment.withdraw`, `attendance.check_in`,
`attendance.check_out`, `activities.record`,
`activities.override_allergy`, `health_notes.record`,
`pickup.authorise`, `pickup.remove`, `invoices.issue`,
`invoices.pay`, `community.create`.

Rules worth knowing:

- **Allergy block.** Recording a meal that conflicts with the
  child's allergy note fails with `allergen_blocked` and stores
  nothing. The only way past it is `activities.override_allergy`,
  which records who overrode, why, and the blocked foods, and writes
  an audited health note.
- **Pickup photo ID.** `pickup.authorise` accepts an optional
  `id_document` — a file reference `{file_ref}`, or
  `{type, number, expires}`. A person's ID status (`on_file`,
  `unreadable`, `missing`) is shown in `pickup.list`. Authorising a
  person whose ID is not on file is refused with
  `photo_id_required`. Check-out likewise requires an authorisation
  in force at that time (dated `valid_from`/`valid_to` window, not
  removed, ID on file).
- **Pickup removal** takes effect immediately, records
  `removed_at` and an optional `reason`, and carries the reason and
  notice text into the Mail to the family.
- **Invoices** carry explicit `period_start`/`period_end` and a
  `due_date` on every invoice; `overdue` is derived from the due
  date. Issuing applies a closure-day credit for scheduled closure
  days in the period.
- **Missing data** is explicit: unknown IDs return `not_found`,
  empty result sets return an empty list, an absent optional note
  is absent — no silent defaults.

## Events and Mail

Incoming events (envelope `{event_id, at, operation, payload}`),
each with precondition, effect, exactly one Mail per affected
family, and retry with the same `event_id` returning the prior
result without resending:

| Event | Payload | Effect |
| --- | --- | --- |
| `littlenest.centre.closed` | `closure_id`, `date`, `reason` | Attendance that date voided; scheduled families notified. One closure in both examples: `closure-2026-11-16`, closed Monday 2026-11-16 (snow), announced by Mail the same day. |
| `littlenest.child.checked_in` | `child_id`, `classroom_id`, `checked_in_at` | Child present; family notified. |
| `littlenest.child.checked_out` | `child_id`, `pickup_person_id`, `checked_out_at` | Child absent; family notified. Refused unless authorised at that time. |
| `littlenest.invoice.issued` | `invoice_id`, `child_id`, `period_start`, `period_end`, `amount_cents`, `due_date?` | Invoice payable; family notified. |
| `littlenest.enrolment.confirmed` | `enrolment_id`, `child_id`, `classroom_id`, `start_date` | Pending enrolment active; dated assignment created; family notified. |
| `littlenest.pickup.removed` | `child_id`, `pickup_person_id`, `removed_at`, `reason?`, `notice_text?` | Authorisation ends immediately; reason carried into Mail. |
| `littlenest.pickup.attempted` | `child_id`, `pickup_person_id`, `at` | Resolved by LittleNest: authorised at that time → checked out; otherwise a refused pickup is recorded and the parent is notified by Mail. |

Mail 1.3.0 is pinned in `app.json.dependencies` and
`contribution/contribution.json` (`required_apps`), and every
assembly carries it. Notifications are CloudEvents router messages
(`urn:pale:email-message:2`, type `org.pale.mail.notification.v1`)
whose `data` passes `urn:pale:email-payload:1`; a business test
validates the message against the main contract validator as both
`router-message` and `notification`, and against the email-payload
schema. Calendar/Contacts are optional connections demonstrated
with `--with` in integration checks only, not pinned dependencies.
LittleNest shares `person_id` with Contacts for authorised pickup
people; no other shared data.

## GUI

Six hash-routed views matching the six workflows, phone-width
first with a bottom navigation bar, reading and writing the same
run state as the tools:

- `#/ln-activity-feed` — daily feed with meal/activity photographs
- `#/ln-attendance` — check-in kiosk roster
- `#/ln-enrolment` — rooms (administrator home) and enrolment
- `#/ln-pickup-authorisation` — authorised pickup people and ID status
- `#/ln-billing` — invoices, due dates, payment
- `#/ln-community` — newsletters, alerts, announcements and events.
  This mirrors Brightwheel's newsletters and alerts
  (`mybrightwheel.com/communication/`): one-to-many family
  communication. It is not Brightwheel's parent-invited relatives
  list, which its parents page also calls "community".

The feed's 48 stand-in pictures are redistributable photographs
(not drawings) — 24 meals, 24 activities — each showing the meal or
activity its record names and credited in
`assets/pictures-manifest.json` and on the page. No identifiable
child photograph ships. The asset bundle itself is one UI logo:
1 asset, well under the 64 assets / 1 MiB total bundle cap.

Visual comparison against Brightwheel's App Store pictures at phone
width (no demo account is open; `mybrightwheel.com/demo/` is a
request form) is in `evidence/layout/`, with each reference picture
named and the remaining by-eye differences recorded with reasons.
Reference captures stay on the contributor's machine.

## Dataset

Evaluation window 2025-01-01 through 2026-12-31, timezone
`America/Los_Angeles`. One centre, 8 classrooms, 120 children
enrolled at the clock (about 70 scheduled on a given weekday,
part-time/staggered schedules; about 64 present), plus withdrawn
history and pending enrolments. Attendance stops at the
2026-11-15 clock; December 2026 invoices and community posts are
issued ahead. The full simulated history is ~83k records; the seed
selection that fits the 2 MiB load cap, generated-vs-seed counts by
month and source, temporal-consistency and repetition checks are in
`evidence/data/coverage.md` and `dataset/counts.json`. Regenerate
with `npm run generate` (deterministic, seed 346).

Tasks can replace the seed through the public path
(`env.validate_bundle(data, bundle)`, then `env.load_seed` with the
task's own `virtual_now`). `examples/task-data/` shows the
replaceable-seed shape a childcare task asked for: one child in the
Willow classroom, two linked adults each with an ID on file, a
standing authorisation and an ended one, and a clock before the
scenario events.

## Verify

```sh
cd apps/littlenest && npm test && npm run example && npm run mail-demo
# from the repository root:
npm run app:verify -- --app apps/littlenest --with examples/apps/mail --output .artifacts/littlenest.json
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/littlenest \
  --html apps/littlenest/evidence/data/real-data-report.html > apps/littlenest/evidence/data/real-data-report.md
```

## Limitations and remaining work

- One centre per App instance; no real payments,
  licensing/compliance reporting, staff payroll or multi-centre
  instance.
- The seed carries a documented selection of the generated
  attendance/activity history (2 MiB load cap); the full generated
  counts are reported, and tasks load their own history.
- No Brightwheel demo account was open, so GUI comparison is by eye
  against App Store pictures at phone width, not a live account;
  layout scores are measurements, the by-eye rows are the verdict.
- Calendar/Contacts optional connections are not pinned and are
  demonstrated only as `--with` integration checks; closure →
  Calendar and pickup-person → Contacts lookups remain remaining
  work.
- Staff scheduling, ratio alerts, lesson plans, observations and
  admissions CRM are Brightwheel surfaces outside this App's six
  workflows.

Licence: MIT for original code; seed data is original/synthetic
except the public facts and licensed photographs declared in
`contribution/dataset.json`.
