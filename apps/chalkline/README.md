# Chalkline climbing gym portal

Resettable one-gym Environment app modelled on Movement Portland's public
pages: membership plans and freeze/cancel, belay/lead certifications tied to
the published classes, guest passes (one per membership per month, valid
belay certification required), walls/routes named by hold colour and grade,
sends, and a calendar of published events and competitions. The member
records are fictional; the class, plan, event and gym facts are the
published ones, including the public business name, address, phone, email
and link (kept as published per #633; instructor names are invented).

## Revised scope (agreed in PR #357 before collection)

As agreed with the reviewer on 2026-12-17, the real records cover Movement
Portland's published classes, membership plans/prices and published calendar
events, recorded in `contribution/dataset.json` and in the real-data report
under `evidence/data/`. The approved proposal is unchanged. The 2026-12-21
review round added the seven priced products (Monthly $110, Annual $1,210,
30-Day $134, 7 Visit $189, Day Pass $30, Child $21, Student $26, plus the
15-day trial), the published monthly cancellation terms (request at least
5 days before the billing day, effective at close of business on the last
day of the billing cycle, after two full months of dues), the October–
November calendar records (Monster Flash, PACC Climb-A-Thon, Trivia Night,
meet-ups; Sendsgiving is a Nov 20–30 gear sale, not registrable), and the
public business contact details. Generated records now obey the same rules
the App enforces (terms, freeze windows, belay validity, month-end pass
expiry), checked by a business test.

## Data

- Default seed: `dataset/seeds/gym-001.json` (the delivered dataset, not the
  minimal fixture) — 6,285 records: 1 gym, 900 memberships, 700 certifications,
  900 guest passes, 6 walls, 720 routes (278 current: 149 rope + 129
  boulder), 3,000 sends, 40 calendar entries, 10 classes, 8 plans. The seed
  file is under the 2 MiB `env.load_seed` cap.
- Provenance is per record (`evidence/data/labels.json`): published
  classes/plans/events/gym facts are `mixed` (published facts with rewritten
  summaries, invented instructors/capacities and licensed pictures), retired
  route sets and filled competition history are `filled`, private member
  histories are `synthetic`. `evidence/data/real-data-report.md` is the
  `pale-env:env-real-data` report; `check_real_data.py` passes.
- 70 licensed photographs (Wikimedia Commons, CC0/CC BY/CC BY-SA/public
  domain) in `gui/pictures/` with `gui/pictures/manifest.json`; credits are
  shown under each picture and in the GUI footer. 24 one-page PDFs in
  `assets/` (waivers and certificates for the focus member; the catalog
  subject agrees with the seed).

## Dependencies

- Mail 1.3.0 is pinned. Notifications carry the recipient as
  `person_ref:person-member-001` untouched. A business write enqueues the
  notice in the App outbox (`delivery_status: 'pending'`) in the same state
  commit; the infra publisher drains it through the Messaging router via
  `plugin.publishNotifications`, which records the router receipt back on
  the notification. The synchronous handler cannot publish inline (the
  router connection is infra-owned), so pending is not delivered. The
  The certification-expiring notice is queued by the same sweep on every
  write and incoming event, and by the explicit scheduler tick
  `chalkline.certification.expiry_sweep` (an infra `env.apply_event` the
  runner applies when the virtual clock crosses into a certification's
  30-day expiry window; `env.advance_time` itself invokes no handler and
  read tools may not mutate). The dedup key makes re-applying the tick
  queue nothing new. The
  demonstration in `evidence/dependencies/mail-demo.cjs` seeds the Mail
  account for that person and delivers the queued notice kinds that way,
  plus a duplicate-retry and a denied unknown-person case.
- Private records (membership, certifications, guest passes, sends) are
  scoped to the bound member: unscoped lists return only that member's
  records and naming another member is `permission_denied`. Routes,
  classes, plans and competitions are the public catalogue.
- Calendar and Contacts are optional and not delivered as dependencies:
  Chalkline runs without them. If assembled, a Calendar App receives
  `calendar.create` / scenario `calendar.upsert` calls from the agent, and
  Contacts is a pinned read only.

## Run

From this directory: `npm test` (24 tests), `node examples/run.cjs`
(ordered workflow), `node scripts/coverage.cjs`,
`node evidence/dependencies/mail-demo.cjs`.

In a PALE checkout, from the repository root:

```sh
npm run app:verify -- --app apps/chalkline --with examples/apps/mail
node apps/chalkline/scripts/serve-gui.cjs gui-evidence .chalkline-state
```

`app:verify` passes (output in `evidence/validation/app-verify.json`); the
serve script prints the Host access URL for the GUI. The control sweep
(`python3 apps/chalkline/scripts/control-sweep.py`) screenshots every route
and the ordered demonstration into `evidence/captures/` (see
`evidence/demonstration/README.md` for action / expected / observed); the
layout comparison is in `evidence/layout/`.

## Signed-in reference pages (pending)

The four member pages (Membership member panel, Guest Passes,
Certifications, Sends) sit behind Movement's My Account sign-in. Capturing
them needs a new Movement account, which is pending the contributor's
decision on whether to create one and with which email; no account has been
created and those pages are **not** claimed as compared. The public
Memberships & Passes, Climbing Classes, Routesetting and Portland Calendar
pages are paired in `evidence/layout/`; Guest Passes and Sends remain N/A
until the signed-in captures exist.

Regenerate the dataset with `python3 scripts/generate-dataset.py` (writes
only inside this package; set `CHALK_RAW_DIR` to the collected public pages
so the source hashes in the labels stay honest).
