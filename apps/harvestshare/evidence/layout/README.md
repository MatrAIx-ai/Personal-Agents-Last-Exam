# Layout evidence: HarvestShare beside the reference shop

Approval condition: pages pass **by eye**, not by score; the score is the
measurement and this file records what still differs by eye, with reasons.

## Pairs

| Pair | HarvestShare | Reference | Result |
| --- | --- | --- | --- |
| hs-box-preview | `#/hs-box-preview` (Featured) | https://www.harvie.farm/farm/harvie/products/featured | scored 0.25; eye comparison below |
| hs-swap | `#/hs-swap` (Swap & add-ons) | https://www.harvie.farm/farm/harvie/products/produce | scored 0.36; eye comparison below |
| hs-share | `#/hs-share` | member account pages | **N/A** — behind sign-in on the reference, no demo/test account; no deep path invented |
| hs-pickup | `#/hs-pickup` | member account pages | **N/A** — same reason |
| hs-credits | `#/hs-credits` | member account pages | **N/A** — same reason |

Unmeasured workflows on the N/A screens: update share size, vacation hold,
donate, cancel, subscribe/renew, pickup-site change, credit ledger. They are
covered by business tests and the control sweep
(`../captures/captures.json`), not by layout pairs.

## How measured (2026-12-14)

- Viewport 1440×900 both sides, settle 25 s reference / 15 s candidate,
  headless Chromium 141 (Playwright build) via the gui-layout-compare
  `FACTS` measurement; candidate served by `scripts/serve-evidence.cjs`
  (farm-001 seed through Core, sandbox profile, synthetic member account).
- `reference.json`, `candidate.json`, `layout-compare.txt`,
  `report/index.html`, `shots-ref/`, `shots-app/`.
- Average **0.30**, pass mark 0.50 → **fail as a score**. The score is
  dominated by one capture-environment fact: the reference product grid did
  not populate in this environment (the catalogue is served by a third-party
  search index that did not answer through the egress proxy), so the
  reference side has no cards/columns for the comparison and every card fact
  agrees 0%. The reference header, category nav, hero banner, left category
  rail and footer did render and are in `shots-ref/`.

## Eye comparison (what matches, what still differs, why)

Matches by eye: white header with wordmark left and search right; category
nav row under the header in the same order (Featured, New & Seasonal,
Produce, Meat & Seafood, Dairy & Eggs, Prepared Foods, Frozen, Bakery,
Pantry, Drinks, Holiday, Deals & Sale) with a green underline on the active
category; full-width hero banner with an uppercase category title over a
produce photograph; centred ~1180 px content column; left category rail;
product card grid with picture, name, producer, price/unit and sale marking.

Still differs, with reasons:

1. Header right side: reference has PRODUCTS / HELP / LOGIN and a cart;
   HarvestShare has member nav (My share, Box preview, Swap & add-ons,
   Pickup, Credits) and Refresh — the member workflows are the App, and
   there is no cart/checkout in v1.
2. Hero: reference banner is a plain category title over a photo;
   HarvestShare adds next-box facts (date, items, pickup site) because the
   box preview is a member page, not a public catalogue.
3. Rail: reference rail lists top categories with expanders; HarvestShare
   lists top categories plus Produce subcategories flat, and the active item
   is a filled pill instead of green text.
4. Cards: reference cards (from the public catalogue pages) carry producer
   place and add-to-cart; HarvestShare cards carry anonymised producer,
   stock, and swap/add actions where relevant. Pictures are licensed library
   images matched by term, not the shop's product photos, so individual card
   imagery differs by design.
5. Catalogue breadth: reference is a full store (1,500+ claimed products);
   HarvestShare carries 110 CSA-relevant products (see
   `../data/record-kinds.md` for the deferred full collection).
6. No footer: the reference has a large green footer; HarvestShare has none
   in v1 (reviewer surface, no marketing/legal pages).
7. Branding, colours and type are HarvestShare's own; structure, not trade
   dress, is what was mirrored.
