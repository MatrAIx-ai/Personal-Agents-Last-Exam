# Layout comparison: N/A for all six workflow pages

No layout run of the `gui-layout-compare` skill is made for this App, so this folder holds no `reference.json`, `candidate.json`, `layout-compare.txt` or `report/`. The approved proposal records this N/A for every page of its comparison plan.

| Workflow | Implemented page | Layout | Reason |
| --- | --- | --- | --- |
| W1 Find the patient | Patient search, [`w1-02-family-on-the-subscriber-id.png`](../browser/dataset/w1-02-family-on-the-subscriber-id.png) | N/A | Below |
| W2 Eligibility and benefits | Benefits summary, [`w2-03-benefits-first-network.png`](../browser/dataset/w2-03-benefits-first-network.png) | N/A | Below |
| W3 Lookup, totals, history | Procedure lookup, [`w3-01-lookup-ten-lines-four-answers.png`](../browser/dataset/w3-01-lookup-ten-lines-four-answers.png) | N/A | Below |
| W4 Estimates | Estimates, [`w4-04-estimate-answered-after-refresh.png`](../browser/dataset/w4-04-estimate-answered-after-refresh.png) | N/A | Below |
| W5 Claims | Claims, [`w5-04-claim-processed-after-refresh.png`](../browser/dataset/w5-04-claim-processed-after-refresh.png) | N/A | Below |
| W6 Messages, notices, details | Provider Services messages, [`w6-04-reply-after-refresh.png`](../browser/dataset/w6-04-reply-after-refresh.png) | N/A | Below |

**Reason.** A layout pair measures the original page and the implemented page in the same state. Every comparable page of the reference portal opens only under a clinic's account, which is for that clinic's own patients. In the states compared, such a page shows a real patient's record. We know of no public page or demo of an insurer's portal for clinics that shows a member's benefits without a sign-in. A help article about a page is not that page, so it cannot stand in for one in the measurement.

**Alternative proposed for the reviewer's agreement.** The evidence index in [`../README.md`](../README.md) gives, for each workflow, the implemented screenshots on the delivered dataset and the ordered sequence of the workflow. Each step is tied to a browser test, and the values on the page are compared with the same read made again over MCP.
