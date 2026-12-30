# TablePlan / Spoonfed layout comparison

[Inspect the seven pairs side by side](compare.html) · [Measurements](layout-compare.txt) · [Sequence and backend outcomes](../../workflows/README.md)

The lunch card stays open through configuration. The quantity, two group totals, and enabled action distinguish the [draft](draft.jpg) from the [empty menu](menu.jpg). Both match the corresponding state after inspecting the counters. In checkout the numbered selections and review action distinguish the [quote](quote.jpg) from a committed order. The left delivery form is visibly shorter than Spoonfed's, especially below the address. The right column shows the chosen parts, included items and total. The reference includes contact, attachment and purchase-order controls outside this App's contract. TablePlan uses independently licensed food photographs and its own name. These are the main remaining differences for human review.

Review the screenshots alongside the task outcomes. The structural tool flagged two possible state mismatches. Check the draft quantities and the quote confirmation control described above. The generated measurements are supplemental diagnostics.

The reference is the public [Spoonfed Catering Demo Site](https://api.getspoonfed.com/1329/chco-demo-site/), used with an account registered on that demo site for this comparison. On 2026-12-02 UTC, order 55 was created for 12 meals / GBP 102, amended to 13 meals / GBP 110.50 with the same order number, and cancelled. Reload showed Cancelled and GBP 0. No payment card was entered. See [workflow checks and replay notes](../../../../../docs/review/tableplan-implementation/spoonfed-exploration/README.md).

| Pair | Spoonfed capture | TablePlan state and reason for remaining differences |
| --- | --- | --- |
| [Menu](menu.jpg) | [Lunch expanded](reference-menu.png) | The [six photographic cards](../../workflows/00-categories.png) open first. Select Lunch for this pair. Six category tabs, noon selection, sandwich and beverage counters, inclusions and Add to Order. £8.50 is retained as the reference price. The USD scenario charges $10.63 per guest with no tax or delivery fee. Eight observed whole hours map to simulated one-hour delivery windows. Spoonfed offers + Add Time Slot. TablePlan binds each quote, capacity reservation and invoice to one window. A second delivery requires a separate gathering and confirmation. Individual snacks and drinks are browse-only. |
| [Draft](draft.jpg) | [Ten meals](reference-draft.png) | Both counters show 10/10 in the same card. Add to Order opens [private delivery details](../../workflows/02-delivery.png). Choices use item IDs and quantities. Save stays disabled until each group matches the guest count. Expandable item labels follow the loaded observations. Notes are independent. Only the package and preparation affect pricing. |
| [Quote](quote.jpg) | [Twelve meals, £102](reference-quote.png) | Delivery Details and Order Summary show the item and parts, $127.56. The dietary panel lists selected items and marks missing declarations. Quotes are fixed, so event details are read-only. Edit candidates goes back to the private alternatives. Payment is simulated by invoice. There are no contact, card, attachment or PO fields in the contract. Review opens an explicit disclosure confirmation. |
| [Orders](orders.jpg) | [Order 55](reference-orders.png) | Single Orders, Create new order, status and date filters, Show Details, Reorder, overflow actions and summary. The account rail links to supported operations. There is no profile or PO wallet. All dates is the default so the full history remains accessible. Last 6 months filters by original booking date in New York. |
| [Detail](detail.jpg) | [Initial confirmation](reference-detail.png) | Order 1, twelve meals. Delivery Info, Order Items, notes, event details and one total. A placement action sits above the total. History and disclosures expand for auditing. Invoice status and delivery updates support the follow-up task. |
| [Amendment](amendment.jpg) | [Thirteen meals, £110.50](reference-amendment.png) | Same order and notes, revised sandwich and water quantities and 13 meals. Previous total and $10.63 difference explain the new $138.19 commitment. Cancel Edit returns to the order without applying the quote. |
| [Cancellation](cancellation.jpg) | [Cancel 55?](reference-cancellation.png) | Top dialog on the dimmed list with red Yes and black No. No has initial focus to guard against accidental cancellation. The text explains the simulated release and fee policy. |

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

## Shared presentation and data

The dark top bar keeps the left edge clear. My Account groups orders, occasions and notices. The quote selector allows two private alternatives without merging them into one basket. The footer links to photo authors and licences. [Credits](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/ff715d26645591502477107c32d930dfc3e4fb47/apps/tableplan/gui/public/credits.js) cover six package photographs, two category photos and the banner. No vendor photos or logos are bundled in the GUI.

The [archived Host fixture](../../../fixtures/legacy/catalogue.json) loads 378 merchant facts and 223 demo observations with no orders. The [browser test](../../../tests/browser.cjs) compares the initial state to the generated fixture before any seed replacement. Delivery defaults to noon New York time on 15 December. Whole-hour slots keep one-hour capacity buckets disjoint. The merchant catalogue and the sample Lunch checkout are separate views. Read the [source split](../../data/record-kinds.md) before interpreting these examples.

## Provenance and reproduction

Reference FACTS v9 was evaluated on live DOM in Chromium 141.0.7390.37 / Playwright 1.56.1 at 1280 × 900 CSS pixels. Exact timestamps are in `reference.json`. Screenshots cover each document (all under 2400px), preserving sticky controls and overlays. Relevant totals/counters were awaited before capture. Only test data are visible.

Candidate facts and screenshots were captured using `tests/browser.cjs` against the real Web Host and Agent/Infra MCP in the `browser-tableplan` run with the combined catalogue. The candidate is the GUI source in the commit containing this report, runtime 1.6.0 / Core 1.2.0, Node 22.16.0, Playwright 1.56.1 and Chromium 141.0.7390.37 at 1280 × 900. Captures await the relevant controls, idle state and fonts; no fixed settle delay is used. Twenty-seven functional/browser checks pass, including 390px overflow checks on menu, editor, quotes, order list and detail. Source and candidate facts use unchanged FACTS v9; reference facts and screenshots are unchanged. Candidate URLs and screenshot paths are in `candidate.json`.

Recapture with `TABLEPLAN_EVIDENCE=/tmp/tableplan-inline node apps/tableplan/tests/browser.cjs`, then copy its candidate facts and seven JPG files here. Full workflow PNGs are in `../../workflows/`.

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/tableplan/evidence/layout/spoonfed/reference.json \
  apps/tableplan/evidence/layout/spoonfed/candidate.json \
  --title 'TablePlan and Spoonfed — catalogue run' \
  | sed 's/[[:space:]]*$//' > apps/tableplan/evidence/layout/spoonfed/layout-compare.txt
```

Open [compare.html](compare.html) from a checkout. Regenerate it with `node apps/tableplan/scripts/compare-pages.cjs` after editing this table. The [structural diagnostics](report/index.html) use the same captures. Live recapture requires authorized demo login and a new test order; order 55 is now cancelled. Use an available future delivery date. Replay notes cover asynchronous date/time fields, quantity counters and the edit form's missing Building value. Never export private order query identifiers or account credentials.

The parent directory holds historical ezCater evidence, excluded from this result. The real-source partition of the data is the public Spoonfed demo menu; see [source provenance](../../sources/README.md). Independent visual review remains required.
