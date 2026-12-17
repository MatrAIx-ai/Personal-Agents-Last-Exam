> [December follow-up and revised evidence](revision/README.md) · [Open the comparison gallery](revision/index.html). The original submission record follows.

# Coverline #46 GUI review

M1 now shows premium, total cost, deductibles, liability limits and the next
action in the quote results. Select quotes to compare their terms and
exclusions. Save a comparison and open the same quote versions after reload.
This revision also shows the exact fields in a consent preview as a readable
list. See the [original M1 delivery](../coverline-first-runnable/README.md) and
the [M2 data proposal](dataset.md). M3 is independent reproduction and review.

## Usage

From the PR checkout root, run the following command with Node.js 18 or later.

```sh
node apps/coverline/examples/serve-demo.cjs
```

Open the access link printed in the terminal. If port 8792 is in use, run
`COVERLINE_PORT=18792 node apps/coverline/examples/serve-demo.cjs`. The demo
keeps its state in the checkout. The browser tests below start clean runs.

1. Open **Quotes**. Compare the premium, total, limits and collision
   deductible for Harbor Mutual and Juniper Auto.
2. Select **Include in comparison** for both quotes. Select **Compare selected**.
   Read **Conditions and exclusions** and compare **Rental coverage**.
3. Select **Save comparison**. Reload the browser. Open **Saved comparisons**
   and select **Open comparison**. Check that both quote versions are present.
4. In a fresh demo, open **Quotes** and select **Review provider question**.
   Open the sourced reply. Check that the preview shows 12000 miles. Send the
   reply. Go back to **Quotes** and select **Refresh** if the provider actor
   is still processing the reply. The new written quote and its earlier
   version are both available.
5. Open **View written terms** on either quote. Download the original PDF.
   A saved comparison can also download the exact original PDF and JSON files
   in its export.

## Ordered interaction evidence

The December 9, 2026 captures use the synthetic `coverline-maya` workspace,
the shared Web Host from upstream commit `40393ae`, and Chromium 141.0.7390.37. The browser uses the public
Agent MCP bridge for the customer workflow. Desktop captures use a 1440 × 1000
CSS viewport. Mobile captures use 390 × 844. The application
digest in the [browser MCP trace](workflow-browser.json) identifies the tested
local revision. The PR submission links the delivered commit.

| Step | Visible result | State check |
| --- | --- | --- |
| Open quote results | [Desktop](frames/quotes.png) and [mobile](frames/quote-results-mobile.png) show both providers, their prices, limits, terms and next actions. | Two persisted seed quotes. The original PDF download matches its stored SHA-256. |
| Select both offers | [Two checked quotes](frames/quotes-selected.png) and a count of two. | Clearing the selection disables Compare. |
| Open the comparison | [Desktop](frames/compare.png) and [mobile](frames/compare-mobile.png) show both providers, the deductibles and the business-use exclusion together. Juniper's rental coverage says **Not offered**. | The mobile comparison shows both provider columns together. |
| Save, reload and open | [Saved comparison after reload](frames/comparison-after-reload.png). | A separate Agent MCP client calls `coverline.comparisons.get` before and after reload. Both reads return the same comparison and two exact quote IDs. The export contains four hash-verified originals. |
| Review and send a provider answer | [Mileage preview](frames/review-answer.png), then a [new written quote](frames/revised-quote.png). | The submitted payload contains only annual mileage. Separate Agent calls to `coverline.requests.list` and `coverline.quotes.list` confirm the answered question and new written version. |
| Check failure and empty states | [Empty saved comparisons](frames/empty-comparisons.png). [Consent required](frames/consent-required.png) after a profile change. | Stale consent leaves the original offers available. The boundary test checks rejected stale submissions, open questions and withdrawal. |

## Reference layout

The source is [The Zebra auto insurance](https://www.thezebra.com/auto-insurance/).
The public site shows a ZIP entry form. Personalized results require the
customer quote flow to collect driver, vehicle and insurance details. The
source publishes an example image of its mobile results. The image includes
phone chrome and has no matching live viewport or interactive session.
The source page and its image were inspected on December 9, 2026. The
source does not give a date for the capture inside the image.
The [side-by-side visual reference](visual-reference.html) places that image
beside Coverline's running results and gives the comparison states below.

| Coverline state | The Zebra reference state | Layout result |
| --- | --- | --- |
| Quote results, desktop and mobile | Personalized quote results. The official mobile image is available for manual review. | N/A. The live source needs a personalized quote session. The public image cannot provide browser layout facts. |
| Two offers selected and the comparison open | Two selected carrier offers with their terms side by side. | N/A. The public material shows quotes and individual detail buttons. A matching interactive multi-select state was unavailable. |
| Reload a saved comparison, send a provider reply, or view the consent error | A saved owner record or a provider request in a personal quote session. | N/A. These states require a private session or depend on Coverline's provider and consent workflow. |

The proposed alternative is a manual review of The Zebra's public mobile image
for provider, price and detail-action hierarchy, plus the Coverline browser
frames and independent MCP trace for selection, exclusions and persistence.
If a reviewer can supply an authorized live session or a redacted matching
MHTML capture, it can serve as the source for a measured pair. The
[#319 HTML report](../../../apps/coverline/evidence/layout/report/index.html)
records zero eligible pairs and no similarity score. See the
[#348 GUI standard](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/348).

## Verification

- [Browser checks](browser.json), [boundary checks](boundaries.json), and
  [boundary trace](workflow-boundaries.json).
- [Business and Core test output](business.tap) and [public App verification](public-app.json).
- [Mail/Files results](mail-files.json) and [receiver trace](workflow-mail-files.json).
  The trace includes Mail attachment bytes, the Files version and hash, the
  actual Mail receipt after an unknown acknowledgment, and records after
  a Coverline-only reset.
- [M1 dataset counts and M2 scope](dataset.md). Reproduce monthly and
  provider counts from the seed, then load or query it through the examples.

```sh
npm ci
npx playwright install chromium
node apps/coverline/tests/browser.cjs
node apps/coverline/tests/browser-boundaries.cjs
node --test apps/coverline/tests/*.test.cjs
node runtime/cli.cjs verify --app apps/coverline --output .artifacts/coverline-public.json
node apps/coverline/examples/run-connected.cjs
```
