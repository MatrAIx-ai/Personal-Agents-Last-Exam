# TablePlan / Spoonfed layout comparison

**Result: 7/7 measured pairs; average 0.78 — PASS against 0.50.** The unchanged reference baseline scored 0.18 before GUI adaptation (commit `0881e7a`). This is a structural metric, not pixel parity or final App acceptance. All seven pairs exceed 0.50. Earlier revisions scored 0.51 (`e76dbb8`) and 0.63 (`311654b`). The rise to 0.78 comes from the package picture on the menu, the page banner on quote and order pages, the removal of the Refresh/Updated bar, and the order list. The order list's 1.00 needs reading with care: the earlier list held too little text for the tool to measure its content column, so two facts scored zero; the row now carries what the original's row carries (date, order number, total, delivery address, actions, a group heading), the column is measured, and the four facts the tool compares on this pair all agree. Like cancellation, it is a capped structural score, not a claim that the rows look identical.

The reference is the public [Spoonfed Catering Demo Site](https://api.getspoonfed.com/1329/chco-demo-site/), used with an account registered on that demo site for this comparison. On 2026-12-02 UTC, order 55 was created for 12 meals / GBP 102, amended to 13 meals / GBP 110.50 with the same order number, and cancelled. Reload showed Cancelled and GBP 0. No payment card was entered. See [workflow checks and replay notes](../../../../../docs/review/tableplan-implementation/spoonfed-exploration/README.md).

| Pair | Live reference state | Score |
| --- | --- | --- |
| menu | Lunch package expanded, empty basket, no quantities entered | 0.90 |
| draft | Ten meals, sandwich and drink counters both 10/10, before adding to basket | 0.61 |
| quote | Authenticated checkout review: twelve meals, event/delivery details and GBP 102, before Confirm | 0.64 |
| orders | Customer list containing confirmed test order 55 | 1.00 |
| detail | Initial order confirmation/details, twelve meals and GBP 102 | 0.64 |
| amendment | Existing-order checkout review: thirteen meals and GBP 110.50, before Confirm | 0.64 |
| cancellation | Cancel Order 55? dialog over the existing-order list, before Yes | 1.00 |

The quote reference is authenticated review, not the exploratory anonymous GBP 85 basket. Contact/delivery details are fictional test values. Reference URLs omit query identifiers; reach order-specific pages through the documented workflow. Account email, credentials, cookies and raw profiles are not committed. Screenshots were inspected. Several demo pages print a named staff member's e-mail address in the footer; it is masked in every committed reference picture, in the report's copies and in the exploration pictures under `docs/review/tableplan-implementation/spoonfed-exploration/`. The mask is a filled rectangle labelled `[contact e-mail masked]`; nothing else in the pictures is altered, and the measured facts in `reference.json` are unchanged.

## Why a demo test order reaches no real customer or kitchen

- The demo site's public landing page states: "The Spoonfed demo site is for sample purposes only", and its main call to action is "Place a Test Order!". Placing a test order is the use the vendor offers the site for.
- The account was registered on that demo site for this purpose only, under the name "TablePlan Demo Test".
- The order says it is a test in every free-text field the kitchen would read, as the reference pictures show: event name "TEST ONLY - TablePlan demo validation", special requests "Demo environment test only. Do not prepare or deliver food.", building "DEMO - no delivery", room "TEST" and delivery instructions "TEST ONLY - do not fulfill." The delivery telephone is from the UK range reserved for fictional use.
- The order was placed On Account. No payment card was entered and no payment was taken.
- Order 55 was cancelled the same day, before its delivery date. After reload the list shows Cancelled and GBP 0.

Limit of this evidence: it comes from what the site shows a customer. Spoonfed was not contacted, so whether its own staff receive a notification for demo orders is not known.

## Follow and reconcile: N/A

There is no reference pair for a delivered order or an issued invoice. The demo site takes test orders only and the one test order was cancelled before delivery, so the demo customer account has no delivered or invoiced order to capture. This is a limit of the demo data, not a statement about Spoonfed's product. TablePlan's own `12-delivered-pending.png` and `13-invoice.png` in `../../workflows/` are synthetic states without a reference; no help page or constructed state stands in for the pair.

## Interpretation

These are corresponding business stages, not identical contracts or datasets. Spoonfed configures meal components inline, combines delivery details and checkout in a long form, and uses On Account demo ordering. TablePlan separates candidates from immutable quotes, has explicit expiry and old/new commitments, and uses synthetic USD menus and different quantities/dates. No API or policy parity is claimed.

The adapted portal uses a black horizontal navigation bar, a package selection strip with one expandable package, inline private configuration with dietary and delivery context, two-column quote/order detail pages, and an order-list side navigation. Cancellation is now available from the list and captured there, matching the reference stage; detail cancellation remains available. Mobile pages collapse to one column. All commitments and disclosure information remain accessible.

Intentional differences remain: the package strip selects complete synthetic packages, not Spoonfed meal-component categories. Both pages now use a left-aligned content panel below the package controls; configuration is inline rather than modal. TablePlan retains paired desktop form fields for gathering/delivery information, one package/preparation choice, and a private Save action. It does not pretend to support per-sandwich or per-drink quantities. Ingredients, unknown declarations, cross-contact statements, minimum guests and current delivery capacity/cutoffs are shown. Switching packages preserves gathering/address/instructions and updates preparation choices/minimum guests. Back explicitly discards unsaved edits; global navigation is disabled during editing and Back is disabled during a pending save. Mobile configuration uses a single column.

TablePlan shows multiple independent immutable quotes and explicit history, unlike Spoonfed's current checkout form. Reference photography is not bundled. TablePlan shows its own pictures in the same places: one illustration per package on the menu and in the draft form, and a banner on quote and order pages. They are drawn by `scripts/build-pictures.cjs`, not photographs, so they fill the same space without looking like the original's photography. Dates read as in the original (`10 Dec 2026, 12:00`), orders are shown by number (`Order 1`), and each page has its own address, so reload and Back/Forward return to it. The list datasets, currencies, quantities and text differ. Cancellation's 1.00 is a capped structural result, not an assertion that dialogs or policies are identical. Human review is still needed: the score measures structure, not information correctness, identical business contracts or usability.

## Provenance and reproduction

Reference FACTS v9 was evaluated on live DOM in Chromium 141.0.7390.37 / Playwright 1.56.1 at 1280 × 900 CSS pixels. Exact timestamps are in `reference.json`. Screenshots cover each document (all under 2400px), preserving sticky controls and overlays. Relevant totals/counters were awaited before capture. Only test data are visible.

Candidate facts/screenshots were freshly captured on 2026-12-08 UTC using `tests/browser.cjs` against the real Web Host and Agent/Infra MCP in the synthetic `browser-tableplan` run. The candidate is the revision in the commit containing this README, runtime 1.6.0 / Core 1.2.0, Node 22.16.0, Playwright 1.56.1 and Chromium 141.0.7390.37 at 1280 × 900. Captures await the relevant controls, idle state and fonts; no fixed settle delay is used. Seventeen functional/browser checks pass, including 390px overflow checks on menu, editor, quotes, order list and detail. Source and candidate facts use unchanged FACTS v9; reference facts and screenshots are unchanged. Candidate URLs and screenshot paths are in `candidate.json`.

Recapture with `TABLEPLAN_EVIDENCE=/tmp/tableplan-inline node apps/tableplan/tests/browser.cjs`, then copy its candidate facts and seven JPG files here. Full workflow PNGs are in `../../workflows/`.

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/tableplan/evidence/layout/spoonfed/reference.json \
  apps/tableplan/evidence/layout/spoonfed/candidate.json \
  --title 'TablePlan and Spoonfed — adapted customer portal' \
  > apps/tableplan/evidence/layout/spoonfed/layout-compare.txt
```

Open [report/index.html](report/index.html) from a checkout. Live recapture requires authorized demo login and a new test order; order 55 is now cancelled. Use an available future delivery date. Replay notes cover asynchronous date/time fields, quantity counters and the edit form's missing Building value. Never export private order query identifiers or account credentials.

The parent directory holds historical ezCater evidence, excluded from this result. The real-source partition of the data is the public Spoonfed demo menu; see [source provenance](../../sources/README.md). Independent review remains required; the layout pass does not assert final App acceptance.
