# Snowline ski resort portal

Resettable one-resort Environment App modelled on the Epic Pass lift-pass,
lesson and rental workflow: buy and manage season/dated passes, book group and
private lessons against a covering pass, reserve equipment by size, and check
lift/trail status and storm warnings that can force rescheduling. Moving a
lesson flags its linked rental `needs_move` (the agent moves it with the atomic
`snowline.rentals.move`); a weather warning sends exactly one Mail per affected
guest, keyed on `(warning_id, guest_id)` in the sent-notification record.

**Revised scope (agreed with the reviewer before collection, PR #344):** real
anonymised records are primary for public kinds — pass types and prices, lesson
and rental offerings and prices, lifts, trails and snow reports collected
2026-12-14 from public pages, with invented resort/product/lift/trail names and
no links to the real pages in the seed. A guest's own passes, lessons and
rentals are synthetic, for that reason. Earlier snow reports are filled in from
the collected anchor and labelled `filled`. Raw pages stay on the contributor's
machine. See `evidence/data/record-kinds.md` and
`evidence/data/real-data-report.md` (real share by kind and month, local
collection, leak scan: 0 hits).

Mail 1.3.0 is pinned in `app.json` and `contribution/contribution.json`; every
assembly carries it. Notifications are CloudEvents 1.0 with
`dataschema: urn:pale:email-payload:1` on `channel.email`
(`urn:pale:email-message:2` is only `messaging.publishes.schema_id`).
Documents are business fields on records; the catalog sample is 18 assets
(6 pass PDFs, 6 lesson confirmations, 6 rental receipts, under 1 MiB, within
the 64 cap). 60 original generated pictures live under `gui/public/img/`
(manifest `gui/public/pictures.json`, MIT).

The seed is built for `virtual_now` `2026-11-15T09:00:00-08:00`, which Infra
passes to `env.load_seed` and reset restores; `fixtures/clock.json` serves
App-only launches. Dataset: `dataset/seeds/resort-001.json` (40 guests,
20 pass products, 8 lesson offerings, 12 rental offerings, 12 lifts, 30 trails,
27 snow reports, 80 passes, 120 lessons, 90 rentals), coverage
2025-01-01..2026-12-31 with forward bookings into 2027 and a reasoned May–Oct
seasonal gap for lessons/rentals.

## Run

```sh
cd apps/snowline && npm test && node examples/run.cjs && node scripts/coverage.cjs
# in a PALE checkout:
npm run app:verify -- --app apps/snowline --with examples/apps/mail --output .artifacts/snowline.json
node apps/snowline/examples/mail-demo.cjs
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/snowline \
  --html apps/snowline/evidence/data/real-data-report.html
```

GUI: six hash views (`sl-pass-list`, `sl-lesson-book`, `sl-rental-reserve`,
`sl-lift-status`, `sl-lesson-manage`, `sl-weather-warning`) in `gui/`, wired to
the same run state/clock through the paleBridge; a labelled demo-data fallback
renders the pages standalone. See `evidence/README.md` for the evidence index,
including what is **not** done yet (layout measurement against live reference
pages, reference screenshots).
