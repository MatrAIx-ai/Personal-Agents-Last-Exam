# Chalkline climbing gym portal

Resettable one-gym Environment app modelled on Movement Portland's public
pages: membership plans and freeze/cancel, belay/lead certifications tied to
the published classes, guest passes (one per membership per month, valid
belay certification required), walls/routes named by hold colour and grade,
sends, and a calendar of published events and competitions. The member
records are fictional; the class, plan, event and gym facts are the
published ones, anonymised (the business name in the seed is the fictional
"Chalkline", with no address, link or real instructor names).

## Revised scope (agreed in PR #357 before collection)

As agreed with the reviewer on 2026-12-17, the real records cover Movement
Portland's published classes, membership plans/prices ($110/month plus
initiation, free monthly guest pass) and published calendar events, recorded
in `contribution/dataset.json` and in the real-data report under
`evidence/data/`. The approved proposal is unchanged.

## Data

- Default seed: `dataset/seeds/gym-001.json` (the delivered dataset, not the
  minimal fixture) — 6,276 records: 900 memberships, 700 certifications,
  900 guest passes, 6 walls, 720 routes (278 current: 149 rope + 129
  boulder), 3,000 sends, 36 calendar entries, 10 classes, 4 plans. The seed
  file is under the 2 MiB `env.load_seed` cap.
- Provenance is per record (`evidence/data/labels.json`): published
  classes/plans/events/gym facts are `mixed` (published facts with rewritten
  summaries, invented instructors/capacities and licensed pictures), retired
  route sets and filled competition history are `filled`, private member
  histories are `synthetic`. `evidence/data/real-data-report.md` is the
  `pale-env:env-real-data` report; `check_real_data.py` passes.
- 48 licensed photographs (Wikimedia Commons, CC0/CC BY/CC BY-SA/public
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

From this directory: `npm test` (18 tests), `node examples/run.cjs`
(ordered workflow), `node scripts/coverage.cjs`,
`node evidence/dependencies/mail-demo.cjs`.

In a PALE checkout, from the repository root:

```sh
npm run app:verify -- --app apps/chalkline --with examples/apps/mail
node apps/chalkline/scripts/serve-gui.cjs gui-evidence .chalkline-state
```

`app:verify` passes (output in `evidence/validation/app-verify.json`); the
serve script prints the Host access URL for the GUI. The control sweep
(`python3 apps/chalkline/scripts/control-sweep.py`, 24/24 steps, no console
errors) screenshots every route into `evidence/captures/`; the layout
comparison is in `evidence/layout/`.

Regenerate the dataset with `python3 scripts/generate-dataset.py` (writes
only inside this package; set `CHALK_RAW_DIR` to the collected public pages
so the source hashes in the labels stay honest).
