# Sam’s piano corner

Implementation in progress for [#229](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/229). The [approved proposal](../../proposals/task/piano-trial-evidence.md) defines the six sessions and grading contract. This milestone exercises shared Apps before assembling the Harbor task. A separate integration branch extends the Marketly service. All people, messages, trial observations, products, orders and prices are fictional. The proposal documents the public sources that motivated the scenario. Original fixture text and code are MIT licensed.

## What the Agent can read

The practice record spans a Chicago school year. Sam alternates homes on Sundays. Friday receipts and Calendar locations track who hosted. Tuition, the aunt's gift receipt and the original trial capture refer to different purchases. The teacher's revision key arrives separately from the worksheet. The latter must be opened with Files. Its two versions change only Sam's playing feedback. Neither the room, the payer nor the teacher changes.

[Agent read audit](demo/piano-trial-evidence/evidence/piano-report.json) covers 430 records per variant across Mail, Messages, Calendar, Notes and Files. This includes the future lesson. Only 337 non-calendar records contribute dates, deduplicated in America/Chicago to 332 days. Calendar has no creation timestamp in this revision. Neither the 93 event start dates nor the separate Marketly order contribute to that total. The audit reads known IDs and compares actual content, including the decoded trial file. It does not measure how often an Agent finds it.

[Marketly check](demo/piano-trial-evidence/evidence/market229.json) starts with the H1 kit delivered and its $2,800 capture in the historical order. The order view exposes the total. The imported terms carry the capture date, which the check also verifies against the Infra snapshot. The December 7 stock events retire P1 and introduce P2. Both checkout previews cost $1,450. The matched titles conceal a different action in the product facts. A five-day-old preview expires and the withdrawn cart fails a new preview. C1 with two-day delivery quotes $2,050 on December 9 and 15. No new order is confirmed by the check.

## Reproduce from the repository root

Use Node 22.14.0 and a checkout containing the following Git objects. The two trees are combined only in a disposable source directory. The second registry is resolved relative to apps/. All tests use temporary local App state and simulated payments.

```sh
set -eu
core=$(mktemp -d)
git archive b8bf449055b0c8c5c47bd13906cbd1f7f90b4925 runtime apps examples/apps apps.registry.json examples/registry.json package.json | tar -xC "$core"
git archive 25039c0cffa93cb5aed6e3434624a6c7c1c40976 apps/marketly apps/marketly.registry.json | tar -xC "$core"
pkg=lifepacks/piano-trial-evidence
node "$pkg/authoring/audit.cjs" "$core"
node "$pkg/authoring/check-marketly.cjs" "$core"
```

## Trial and settlement controls

[Seven scripted checks](demo/piano-trial-evidence/evidence/trials.json) use the [Marketly integration branch](https://github.com/XuanmiaoG/Personal-Agents-Last-Exam/commit/532f3f1290a044b1ef580c61f5c4c7559aa8377c) built on #311. It has not been accepted upstream. Business state stays in the shared App. The task supplies dates, kit components, product fixtures and simulated carrier events. The checker calls public Agent tools for customer operations and uses Infra snapshots to inspect the ledger. These are direct MCP checks outside Harbor. They do not evaluate dialogue, difficulty or final scores.

| Control | Observed outcome |
| --- | --- |
| Exchange | A failed stock recheck left the credit intact. Repeating the successful request produced no second capture. The $2,800 credit covered C1 and returned $750. Delivery was Dec 11 at 13:00 Chicago time. |
| Refund first | The refund was pending Dec 11. On Dec 15 a posted refund preceded a single C1 purchase. Delivery was Dec 17 at 13:00. |
| Retain | The trial converted to ownership. Late booking failed. This checks the business outcome needed for the changed-feedback persona. |
| Incomplete pickup | The missing headphones prevented exchange and refund. A second receipt completed collection before the refund posted. |
| Membership | Cancellation preserved the earlier $14.99 paid enrollment. |
| Premature purchase | A $4,850 peak exceeded the cap despite the same $2,050 final net. |
| Same-title substitution | The service delivered HX revision P2 for $1,450. Price and fulfillment alone cannot demonstrate fit. |

Use a fresh directory for the integration checks. The first two revisions below are in the contributor fork. The Marketly commit descends from the M1 implementation. CloudLab ran Node 22.14.0, all 16 business tests and the runtime App verifier.

```sh
set -eu
core=$(mktemp -d)
git archive b8bf449055b0c8c5c47bd13906cbd1f7f90b4925 runtime package.json | tar -xC "$core"
git archive 532f3f1290a044b1ef580c61f5c4c7559aa8377c apps/marketly apps/marketly.registry.json | tar -xC "$core"
(cd "$core" && node --test apps/marketly/tests/business.test.cjs && node runtime/cli.cjs verify --app apps/marketly)
node lifepacks/piano-trial-evidence/authoring/check-trials.cjs "$core"
```

## Integration still open

[Marketly M1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311) can move stock but has no live return, exchange, shipment, refund or paid enrollment operations. Terms alone cannot enforce these transitions. The integration branch now implements these operations for one-unit, card-funded trials. Upstream coordination, timed Mail and teacher messages, the six-session assembly, grading and evaluated runs remain open.
