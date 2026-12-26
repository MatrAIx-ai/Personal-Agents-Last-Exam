# Claimline · review follow-up

[Visual walkthrough](index.html) · [Browser results](browser.json) · [Frame manifest](index.json) · [Layout and exclusions](../../../../apps/claimline/evidence/layout/README.md) · [Layout HTML](../../../../apps/claimline/evidence/layout/report/index.html)

Local changes over `374b7ee6f27b51a7c110a75a08fdf790bf2f97ff`. Evidence collected December 17 UTC (December 16 Pacific) using Node 22.22.0, Chromium 141.0.7390.37 and Playwright 1.56.1. The [verifier](public.json) identifies the tested package as `f7bc934a06df97be5cce926a66f103d78613e1e6eec92e913e1b2d1ce794a8eb`. The base identifies the reviewed code before these changes.

## Reviewer requests and results

Following [#348](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/348) and the [#328 interaction example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/328), compare the [ordered frames](index.html) with the [recorded observations](browser.json). Steps 2–5 should show the corrected original, its $90/$10 split and the same revision after reload. Step 6 exercises the separate manual edit case. Steps 7–12 trace two expenses from the report through reimbursement.

1. **Correction and manual override.** Two saved originals have the same merchant, date and $100 total. Open the policy finding, follow the affected line and choose Replace. The picker distinguishes v1 and corrected v2 by revision, date and digest. It previews original bytes. Itemize reads the attached source record, revision and hash. For v2 the default is $90 business and $10 personal. After reload the independent Agent verified the same parent, SHA-256 and amounts. A manual $80/$20 split survived replacement in both directions, with a review prompt. See [the regression](../../../../apps/claimline/tests/revisions.cjs).
2. **Employee view.** Expense lines expose receipt state and Attach or Replace. Policy exceptions link to their line. The [SAP employee course references](../visual-reference.html) show a report and receipt viewer. Here, the draft keeps a detail panel and explicit correction metadata beside the expense. SAP's images are crops with no matching authenticated employee session or known live viewport. The comparison is qualitative and the scored pair is N/A.
3. **Loadable history.** [Evaluation data](../../../../apps/claimline/fixtures/evaluation.json) and [per-month counts](../../../../apps/claimline/fixtures/history.json) cover 44 synthetic expenses, 17 approvals and 17 paid reimbursements on 56 distinct activity dates. The gaps are March, July and October 2025 and February, May and August 2026. [The generator](../../../../apps/claimline/scripts/history.cjs) replays the domain handlers. The last six frames open the January 2025 Oakland report and December 2026 San Jose report, their decisions and paid amounts. The independent reports.get read checks the approved revision and matches payment to the employee claim.

## Reproduce

Start the default scene from the checkout root. Open the access URL printed by the server. Use a fresh run for the screenshots. The automated replay sets up the specific revisions or alternate histories it needs.

```sh
node runtime/web/server.cjs --app claimline --registry apps/claimline/registry.json --run claimline-revision --port 8790
```

In a separate shell, use the repository's browser dependencies. The test scripts launch their own isolated Host. The connected example needs the checkout's companion Apps.

```sh
node runtime/cli.cjs verify --app apps/claimline
cd apps/claimline
node --test tests/*.test.cjs
node tests/browser.cjs
node tests/revisions.cjs
node examples/run-connected.cjs
```

[Business and runtime tests](tests.tap) passed 28 checks. The [candidate verifier](public.json) and [unmodified upstream verifier](main.json) each passed 48 checks on this package. The upstream copy uses Runtime 1.6.0 from 02a6c570. [Connected checks](connected.json) exercise companion Apps. [Additional browser checks](additional.json) (21).

## Ordered frames

| Step | Interaction | CSS viewport |
| --- | --- | --- |
| 1 | [Check policy](frames/01-policy.png) | 1440 × 1000 |
| 2 | [Preview v1](frames/02-picker.png) | 1440 × 1000 |
| 3 | [Preview v2](frames/03-picker.png) | 1440 × 1000 |
| 4 | [Itemize corrected receipt](frames/04-split.png) | 1440 × 1000 |
| 5 | [Reload and read via separate Agent](frames/05-reloaded.png) | 1440 × 1000 |
| 6 | [Replace v1 with v2 after a manual edit](frames/06-preserved.png) | 1440 × 1000 |
| 7 | [Open Oakland · 2025-01-13](frames/07-expenses.png) | 1440 × 1000 |
| 8 | [Inspect decision](frames/07-review.png) | 1440 × 1000 |
| 9 | [Inspect reimbursement](frames/07-paid.png) | 1440 × 1000 |
| 10 | [Open San Jose · 2026-12-14](frames/08-expenses.png) | 1440 × 1000 |
| 11 | [Inspect decision](frames/08-review.png) | 1440 × 1000 |
| 12 | [Inspect reimbursement](frames/08-paid.png) | 1440 × 1000 |
