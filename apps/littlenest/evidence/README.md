# LittleNest evidence index

Environment v1 for PR #346. Reference product: Brightwheel,
<https://mybrightwheel.com/>. Seed clock
`2026-11-15T09:00:00-08:00`; dataset is the default seed in
`app.json`. All children and families are fictional; raw reference
pages and App Store screenshots stay on the contributor's machine.

## Workflows

| Workflow | Brightwheel reference | Implemented | Layout | Tests |
| --- | --- | --- | ---: | --- |
| Enrolment / rooms | https://mybrightwheel.com/childcare-enrollment-registration/ + App Store "Complete solution to manage your center" | `captures/littlenest-ln-enrolment-phone.png`, `-desktop.png` | 0.61 | enrolment capacity, withdrawal, pending confirmation |
| Attendance check-in/out | https://mybrightwheel.com/child-care-attendance-tracking/ + App Store "Manage fast and secure check-in" | `captures/littlenest-ln-attendance-phone.png`, `-desktop.png` (Sunday clock: closed banner, last centre day) | 0.23 | check-in/out, closure/weekend refusal, unauthorised/expired/ID-not-on-file pickup refusal |
| Activity feed | https://mybrightwheel.com/preschool-daily-report/ + App Store "#1 early education platform" | `captures/littlenest-ln-activity-feed-phone.png`, `-desktop.png` | 0.60 | allergen block at write time, explicit override audit |
| Pickup authorisation | https://mybrightwheel.com/solutions/parents/ (no authorised-pickup list is published; gap named) | `captures/littlenest-ln-pickup-authorisation-phone.png`, `-desktop.png` | 0.64 | photo ID required, `id_document` file-ref and type/number/expires, ID status in list, removal reason into Mail, `pickup.attempted` resolved by LittleNest |
| Billing | https://mybrightwheel.com/features/billing/ + App Store "Automate billing and payments" | `captures/littlenest-ln-billing-phone.png`, `-desktop.png` | 0.65 | due date on every invoice, overdue derived, closure credit, pay once |
| Community messages | https://mybrightwheel.com/communication/ + App Store "Engage and inform parents" | `captures/littlenest-ln-community-phone.png`, `-desktop.png` | 0.61 | community create; newsletters/alerts correspondence explained in `layout/README.md` |

Layout measurement and by-eye differences: `layout/README.md`,
`layout/layout-compare.txt`, `layout/report/index.html` (average
0.56 over 6 pairs at 390×844; score is measurement only).
Control sweep: `interaction-report.json` — 33 checks over every
navigation item, filter, form, button and pagination control, plus
reload, back/forward and direct route visits, no console or network
errors. Reproduce with
`node apps/littlenest/scripts/gui-evidence.cjs` from the repo root.

## Data

- `data/record-kinds.md` — every record kind, public/private,
  sources, collected vs seed counts, real/mixed/filled/synthetic.
- `data/coverage.md` — generated vs seed by kind and month,
  seed-selection rule, temporal-consistency and repetition checks,
  proposal estimates against actuals.
- `data/real-data.json` + `data/labels.json` — manifest and one
  label per seed record; `data/real-data-report.md` /
  `data/real-data-report.html` — `pale-env:env-real-data` check,
  PASS. Drawn examples: `data/examples/menu-020.png`,
  `menu-027.png`, `menu-032.png`.
- Seed: `../dataset/seeds/littlenest-centre.json`, 1,975,762 bytes
  under the 2 MiB single-load cap; `../dataset/counts.json`,
  `../dataset/manifest.json`.

## Mail and events

Mail 1.3.0 pinned. A business test validates a sent notification
against the router-message and notification contracts and
`urn:pale:email-payload:1`; `examples/mail-demo.cjs` delivers
through the real Mail App and Messaging router (receipt committed,
duplicate publish deduplicated). One closure in both examples:
`closure-2026-11-16`, closed Monday 2026-11-16, announced by Mail
with the same ID and date. All seven events are tested with
preconditions and exactly-once retry.

## Verify

```sh
cd apps/littlenest && npm test && npm run example && npm run mail-demo
npm run app:verify -- --app apps/littlenest --with examples/apps/mail \
  --output .artifacts/littlenest.json   # from the repository root
python3 skills/env/skills/env-real-data/scripts/check_real_data.py \
  --app apps/littlenest \
  --html apps/littlenest/evidence/data/real-data-report.html \
  > apps/littlenest/evidence/data/real-data-report.md
```

## Remaining work / deferred

- No Brightwheel demo account was open; GUI comparison is by eye
  against public pages and App Store pictures at phone width.
- Attendance is a staff roster, not Brightwheel's QR/PIN kiosk; no
  door credential is modelled.
- The directory page does not publish days or capacity; days,
  capacity and part-time places are invented and named.
- Generated attendance/activities are below proposal estimates
  (enrolment ramp-up); actuals are reported in `data/coverage.md`.
  The seed samples attendance/activities under the 2 MiB cap.
- Calendar/Contacts optional connections are not pinned;
  closure → Calendar and pickup-person → Contacts lookups remain.
- Staff scheduling, ratio alerts, lesson plans, observations,
  admissions CRM, real payments and multi-centre instances are
  outside v1.
