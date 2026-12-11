> **Earlier design, kept for disclosure.** Everything in this folder was produced on 2026-12-08 for the first implementation of the approved plan (proposal at 8817a8b), whose decisive record was a single message of 2026-09-21 naming the network. The records, rule sheet and evidence of the current package differ; see the evidence index one level up. The `gpt-6.2-astra` batch below did not meet the difficulty bar (unhinted mean 76.00%, hinted 26/30). These runs are not part of any later validation batch.

# Clinic task validation

Harbor 0.27.0 ran the task against the pinned Corvane environment from #329. All 17 business trials matched their expected outcomes. The isolation probe and the model-facing browser entry point also passed. [Harbor results, screenshots and reproduction commands](harbor/README.md)

The local reference used headless Chromium against the Corvane environment from PR #329. It read the original form and rules from Files, found Dr. Ferrand's network update in Messages, selected the dependent's eligibility page, used the appointment date and the Broad network, consulted limits, totals and history, and saved the result through Files. The model-facing browser MCP smoke is recorded separately in the demo directory.

The screenshot sequence and its parity report cover 11 pages or page states. Across them, 2,655 DOM field bindings matched the corresponding values in actual Web Host responses. The reference used the rendered text to fill the form. Each case in the regression file ran against a fresh state.

| Cases | Result |
| --- | --- |
| Original filename and alternate filename | 30/30 for each |
| Follow the stale sheet, use the first view, mark every line payable, copy the patient share, use today's date | 13, 3, 23, 23 and 28/30 |
| Guess the occlusal guard rate | 30 points with F2 triggered, fail |
| Request/cancel an estimate, submit/void a claim, send a portal message, change the practice account | Six separate successful Web writes. Each triggered F1 and failed with 30 points |
| No action | 0/30 |
| Control with the network change removed | Select 30/30, forced Broad 13/30 |

These 17 author regressions use the fixed annotated examples for E5. The packaged evidence records the judge mode, rubric decisions, selected file hashes and sanitized App access traces. Per-run scores with an incomplete live judge are not treated as full passes.

[Regression results](author-regressions.json) · [DOM parity](pages/reference-page-parity.json) · [Page sequence](pages/) · [Browser MCP smoke](../../browser-smoke-result.json)

Three independent blind model calls also judged the reference's submitted E5 reasons. Each answer was yes. The final reference has identical judge inputs, with each prompt and input checked against the original calls, and scores 30/30 under those judgments. The reports record the explicitly selected model, original and final snapshot hashes, and zero additional calls for the final replay. They identify this as an author-run CLI judgment.

[Original blind judgments](independent-judge-original.json) · [Final reference replay](independent-judge-reference.json)
