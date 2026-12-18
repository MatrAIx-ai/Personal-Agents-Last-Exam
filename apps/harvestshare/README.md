# HarvestShare — CSA farm-share portal

A resettable CSA farm-share Environment for one anonymised farm, modelled on
the reference shop named in the approved proposal
(`proposals/environment/harvestshare-csa.md`, PR #358): subscribe to a
seasonal share size, choose a pickup site and day, preview the week's box,
swap items within the farm's rules, place a vacation hold or donate a box,
buy add-ons (applying harvest-shortfall credit first), and track credits when
weather shortens a harvest. Every graded outcome is stored state with a
receipt; promised notifications go through pinned Mail 1.3.0
(`channel.email`, `urn:pale:email-payload:1`).

## Revised scope (agreed before collection)

The approval note changed the approved scope, and the author agreed on the PR
before collecting anything: **real anonymised records are the bulk of every
public record kind, not a sample.** The store category taxonomy is taken
whole (150 categories) and the fruit catalogue whole (48 products);
vegetables, herbs, dairy/eggs, meat, bakery, pantry and prepared-foods
products, share options/sizes/prices and seasonal items come from real public
pages, with the farm, producers, people and addresses anonymised and no link
to a real listing in the seed. Earlier catalogue months are filled in from
the collected records and labelled `filled`. Households, shares, boxes,
holds, credits and pickup sites are the member's own records and stay
synthetic. This revised scope is recorded here and in
`contribution/dataset.json`; the approved proposal file is unchanged. The
data report follows `pale-env:env-real-data`: `evidence/data/record-kinds.md`,
`evidence/data/real-data.json`, `evidence/data/labels.json`,
`evidence/data/real-data-report.md` (+ HTML).

Pages pass by eye beside the reference, not by the layout score: the score is
the measurement, and `evidence/layout/README.md` records what still differs
by eye, with reasons.

## Run it

Node.js 18+, no package installation, from the repository root:

```sh
cd apps/harvestshare && npm test && npm run example && npm run mail-demo
npm run app:verify -- --app apps/harvestshare --with examples/apps/mail --output .artifacts/harvestshare.json
node apps/harvestshare/examples/interaction-evidence.cjs
node apps/harvestshare/scripts/coverage.cjs
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/harvestshare \
  --html apps/harvestshare/evidence/data/real-data-report.html
```

GUI: serve through the shared Web Host with a registry containing
HarvestShare and Mail (see `scripts/capture-gui-evidence.cjs` for the exact
assembly); five hash routes `hs-share`, `hs-box-preview`, `hs-swap`,
`hs-pickup`, `hs-credits` share the Core run state with the tools.

## Data

One shipping seed bundle, `dataset/seeds/farm-001.json` (under the 2 MiB
`env.load_seed` cap), built for `virtual_now`
`2026-11-15T09:00:00-08:00` and loaded with that clock; reset restores it
(`reset_scope: app_instance`). `fixtures/minimal.json` is the smoke fixture,
`fixtures/clock.json` serves App-only launches, and
`fixtures/binding.json` is the source of the member `person_id`
(`person-member-001`) named in every notice. Counts: 150 categories, 110
products, 8 share options, 8 pickup sites, 400 households, 500 shares,
6,000 boxes, 1,800 add-on orders, 600 credits, 24 catalog document assets
(12 share agreements, 12 credit statements, under 1 MiB). Month-by-source
coverage: `evidence/data/coverage.md` (regenerate with
`node scripts/coverage.cjs`). Pictures: 60 explicitly licensed library
images under `gui/public/img/`, each with source, licence, collection date
and basis in `evidence/data/pictures.json`; no reference-shop photographs
ship, because no reuse terms for them could be cited.

Platform note: the proposal said `app.json` would declare
`contract_revision` and no `fixtures`/`clock` fields. The public runtime's
manifest schema (`runtime/core/schemas/app.schema.json`) requires the
`fixtures` declaration and rejects unknown fields, so `app.json` follows the
runtime schema; `contract_revision: 0.4.0` is declared in
`contribution/contribution.json`, and the default seed is
`dataset/seeds/farm-001.json` as documented above. The seed clock and
binding behaviour are exactly as approved.

## Workflows and notifications

Tools (`harvestshare.*`): reads `shares.list`, `boxes.list`, `boxes.get`,
`pickup_sites.list`, `addons.list`, `credits.list` (plus `products.list`,
`categories.list`, `share_options.list`, `addon_orders.list`,
`households.get` for the catalogue GUI); writes `shares.subscribe`,
`shares.update_size`, `shares.hold`, `shares.donate`, `shares.cancel`,
`boxes.swap`, `addons.order`, `addons.cancel`, `pickup.change_site`. Every
write requires `expected_version` and `request_id`. Unknown IDs return
`not_found`; swapping to an out-of-stock item, holding/donating/swapping/
changing site after the Wednesday 17:00 cutoff, and moving to a full site
are refused with the prior state unchanged.

Incoming events (only these three): `harvestshare.box.ready`,
`harvestshare.harvest.short` (issues a 90-day credit), and
`harvestshare.pickup.changed`. Promised Mail: box-ready, hold-confirmed,
credit-issued, share-renewal, pickup-change — exactly one per transition,
measured in the receiver mailbox. There is no outbox/cross-App atomicity: if
the business write commits and publish does not, the state stands, the notice
stays `pending`, and retry republishes without re-applying the transition;
denied/missing Mail leaves it pending and reported undelivered, an
incompatible version is surfaced unsent, and an unknown acknowledgement is
checked by receiver readback before any resend.

## Evidence

`evidence/README.md` is the delivery evidence index: GUI captures and layout
comparison, control sweep, business/MCP tests, Mail dependency
demonstration, dataset coverage and the real-data report, each with its
verdict and remaining gap.

## Remaining work (not in v1)

- Full-catalogue local collection for every one of the 150 categories: v1
  takes the taxonomy and the fruit catalogue whole and collects the other
  CSA-relevant categories from public product pages; the remaining
  categories' product records, with the reference count beside ours per
  category, are the first follow-up. The seed selection rule and the local
  collection statistics are in `evidence/data/real-data.json`.
- Member screens (`hs-share`, `hs-pickup`, `hs-credits`) are justified N/A
  layout pairs (behind sign-in on the reference, no demo account); they
  become scored pairs if a demo account becomes available.
- Calendar/Contacts connections (dropped from v1 by design), real payments,
  delivery logistics, wholesale sales and multi-farm instances are out of
  scope.

## License

Code MIT (`LICENSE`). Catalogue facts are as published by the source with
producers/places anonymised; pictures carry their per-picture CC licences in
`evidence/data/pictures.json`; all member records are synthetic.
