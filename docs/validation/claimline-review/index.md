> [December follow-up and revised evidence](revision/README.md) · [Open the comparison gallery](revision/index.html). The original submission record follows.

# Claimline #42 review evidence

## Usage

From the checkout root, start the employee demo with Node.js 18 or later.

```sh
node runtime/web/server.cjs --app claimline --registry apps/claimline/registry.json --run claimline-demo --port 8790
```

Open the access link printed in the terminal. The initial draft is **Chicago
Product Design Summit**. Use a new run name to start with the original scene.

1. Check the totals and select **View findings**. Open an affected expense
   from the results. Select **Orchard Kitchen** to inspect an expense with
   no receipt attached.
2. Open **Available Receipts** and select **Orchard Kitchen**. Wait for the
   merchant original to appear. Select **Save Original**, **Match to Expense**,
   and **Confirm Match**. Open the matched expense and inspect the original.
3. Reload the page and reopen **Orchard Kitchen**. Check that the same receipt
   is still attached. Repeat the match for the other outstanding originals.
4. Select the hotel expense and use **Itemize**. Edit the Cedar Table expense
   and add the dinner policy explanation. Check policy and submit when the
   report is ready.
5. To reproduce return, resubmission, approval and payment, use the separate
   [trusted operator commands](../../../apps/claimline/README.md#open) or run
   the browser walkthrough below. The employee browser displays those results.

Install the repository's pinned Playwright and Chromium once for the
reproducible browser check.

```sh
npm ci
npx playwright install chromium
node apps/claimline/tests/browser.cjs
node apps/claimline/examples/run-connected.cjs
```

## Ordered interaction evidence

The employee session uses the synthetic `claimline-maya` workspace on
December 9, 2026. Desktop frames use 1440 × 1000 CSS pixels and mobile frames
use 390 × 844. The browser result records the Chromium version and the exact
App SHA-256. The test uses the shared Web Host from upstream commit `40393ae`.

| Step | Visible result | Independent state or outcome |
| --- | --- | --- |
| Open the draft | [Report](frames/report.png) with totals, six initial policy exceptions, and the loaded hotel receipt. | `claimline.reports.get` returns the same figures and finding count. |
| Inspect a block | [Policy refusal](frames/policy-blocked.png) on initial submission. [Stale form](frames/stale-edit.png) after an independent employee edit. | The initial draft has no submission snapshot. The newer purpose survives the stale form. The separate response-loss test replays the same request ID, arguments and expected version with one write. |
| Review an unlinked expense | [Missing receipt](frames/mobile-missing.png) shows a usable attachment action on a narrow screen. | Orchard Kitchen starts with no receipt. |
| Review and save the merchant original | [Loaded source](frames/mobile-original.png), then [match confirmation](frames/mobile-confirm.png). | Save and confirm are separate employee actions. A receipt match is committed through public MCP. |
| Open the attached original and reload | [Desktop](frames/attached.png), [mobile](frames/mobile-attached.png), and [after reload](frames/mobile-reloaded.png). | A separate Agent client reads the same line, receipt ID, and SHA-256. |
| Submit after resolving findings | [Submitted](frames/submitted.png). A trusted return appears after reload with the [reviewer's reason](frames/returned.png). | The submitted employee claim is $295. The two submissions leave two immutable snapshots. |
| Reconcile payment | [Payments](frames/payment.png) shows $90 approved, $80 paid, and $10 outstanding. | A separate `claimline.payments.list` read agrees. |

The [browser results](browser.json) map these frames to ordered actions,
observations, and state readbacks. The 320 px check covers navigation,
report actions, and table width.

## Reference layout

[SAP Concur Expense](https://www.concur.com/products/concur-expense) is the
reference product. The [SAP Learning employee lesson](https://learning.sap.com/courses/concur-expense-learning-journey-for-customer-end-users/attaching-receipt-images-to-expense-entries_cef686ff-172a-4986-97b1-2368cbc57f71)
publishes product screenshots for the employee draft, the receipt picker,
and the loaded receipt. These were inspected in a browser on December 9, 2026.

| State | Reference and result |
| --- | --- |
| Draft report and unattached expense | The SAP image shows the employee draft, alerts, receipt and amount columns, and report submission. The [visual comparison](visual-reference.html) pairs the published image with the running Claimline draft. |
| Pick or attach an original | SAP's published picker uses existing receipts. Claimline matches a saved merchant original using merchant, date, and amount and asks the employee to confirm. |
| Loaded original | SAP's published Receipt Image dialog displays the saved source. Claimline keeps the selected expense and original visible together. |
| Return, reload, or payment | The employee must access a matching private report and its subsequent review or payment state. Claimline provides real browser and MCP evidence for both. |

The public SAP materials provide recorded walkthroughs and static product
screens. The capture set has no accessible live employee report session or
matching browser viewport for those states. Record these pairs as N/A for
measurement. The [#319 HTML report](../../../apps/claimline/evidence/layout/report/index.html)
records zero eligible pairs and gives no score. For reviewer approval, propose
manual comparison of the SAP product images and the running Claimline workflow.

## Data and public receivers

- [M1 counts and proposed M2 data scope](dataset.md) give provenance, monthly
  coverage, and a load/query walkthrough.
- [Connected results](connected.json) identify the actual Mail inbox record and
  source notice, the Files content version and Core state version, and the exact
  receipt hash. The run checks report export and receiver records after reset.
- [Business and Core test output](business.tap) and [public App verification](public-app.json)
  cover the same local App revision as the browser run.
- The [first M1 submission](../claimline-first-runnable/index.md) includes the
  original evidence. M2 covers the larger corpus and additional scenes. M3
  covers independent reproduction and human review.
