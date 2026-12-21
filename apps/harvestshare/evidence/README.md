# HarvestShare delivery evidence index

PR #358, Environment v1. Revised scope (real anonymised public records as
the bulk, member records synthetic) was agreed on the PR before collection
and is recorded in the App README and `contribution/dataset.json`. The
approved proposal file is unchanged.

| Claim | Evidence | Verdict |
| --- | --- | --- |
| Business workflows: subscribe/update/renew, hold/donate/cancel, swap (incl. out-of-stock refusal), add-on order with credit + cancel/reissue, pickup change (incl. full-site refusal), cutoff refusals, not_found | `tests/business.test.cjs` — `cd apps/harvestshare && npm test` | **11/11 pass** (2026-12-14) |
| Events: box.ready, harvest.short (one 90-day credit, duplicate retry issues no second), pickup.changed; exactly one Mail per transition | same tests; `examples/interaction-evidence.cjs` → `interaction-report.json` | **pass** |
| Mail dependency: real MCP delivery to Mail, exactly once under retry, receiver readback | `npm run mail-demo`; interaction report `mail_delivery_retry_deduplicated` | **pass** |
| Core load of the shipping seed + bundle validation + separate-connection readback | interaction report (`validate_bundle`, `load_seed`, `separate_connection_read_back`) | **pass** |
| Package verification with Mail | `npm run app:verify -- --app apps/harvestshare --with examples/apps/mail` | **passed: true** |
| GUI: five views render populated, desktop + narrow | `captures/` (10 PNGs + `captures.json`), `scripts/capture-gui-evidence.cjs` | **pass**, 0 console errors, 0 failed requests |
| Controls: nav, category rail + category nav, search, sort, swap-out select, hold dialog open/cancel, pickup radio, refresh, reload/back/forward/direct route | `captures/captures.json` control_sweep (17 steps) | **pass** |
| Layout beside the reference (eye pass; score is measurement) | `layout/README.md`, `layout/layout-compare.txt`, `layout/report/index.html`, `layout/shots-ref/`, `layout/shots-app/` | **eye: structure matches** (header, category nav, hero banner, rail, card grid); **score 0.30 fail** — reference grid did not populate in the capture environment (third-party search index unreachable through the egress proxy), so card facts agree 0%; remaining eye differences listed with reasons in `layout/README.md`. Member screens justified N/A (sign-in, no demo account) |
| Real data: record kinds, labels per record, local collection, leak scan, real share by kind/month | `data/record-kinds.md`, `data/real-data.json`, `data/labels.json`, `data/real-data-report.md` (+ HTML), `data/examples/` | **check PASS**; categories 150/150 real, products 110 mixed, share options 8 mixed, pickup sites + member kinds synthetic by approved scope; leak scan 18 values, 0 hits |
| Dataset coverage by month/source, seasonality | `data/coverage.md` (`scripts/coverage.cjs`) | **pass**; seed 1,681,034 bytes < 2 MiB |
| Pictures: 60 distinct licensed images, no reference-shop photos | `data/pictures.json` (source, creator, licence, attribution, hash per picture), `gui/public/img/pic-01.jpg`…`pic-60.jpg` | **pass**; CC0/BY/BY-SA via Openverse, collected 2026-12-14 |

## Known gaps / remaining work

- Full-catalogue collection for all 150 categories: taxonomy and fruit
  catalogue are whole; other categories are CSA-relevant samples from public
  pages (110 products vs the store's claimed 1,500+). Collecting every
  category whole needs a follow-up collection step against the rendered
  catalogue's search index, which still needs approval; per-category
  reference counts are reported beside ours where obtainable
  (`data/record-kinds.md`).
- Layout score fail for the capture-environment reason above; re-measure
  where the reference grid loads.
- Member-screen layout pairs N/A until a demo account exists.
- Calendar/Contacts, real payments, delivery logistics, wholesale,
  multi-farm: out of v1 scope by design.

## Platform deviations from the proposal text

- `app.json` follows the runtime manifest schema (required `fixtures`
  declaration, no unknown fields); `contract_revision: 0.4.0` is in
  `contribution/contribution.json`, default seed documented in the README.
- Mail notice `source` is `urn:pale:app:harvestshare:account:<account_id>`
  (the router rejects the proposal example's share-scoped source with
  `source_identity_mismatch`); subject/recipient/payload are as approved.
- GUI declaration `status: declared`, audience reviewer-only, per the
  runtime contribution checks; the implemented GUI is the pale.web
  extension in `contribution/gui.json`.
