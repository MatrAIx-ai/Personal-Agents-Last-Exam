# Two baskets, one credit

[Task #561](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561) · LifePack 0.3.0 · 5 sessions · America/New_York

Nella pays one invoice for two addresses. A substitution, a parcel move and a card adjustment can each point to a different owner. Her earlier exchange with Vic determines who gets the credit.

The reference and alternative scored 10/10. The [Harbor oracle](demo/two-baskets-one-credit/evidence/harbor/reward.json) returned a reward of 1. The [model qualification result](demo/two-baskets-one-credit/evidence/qualification.txt) is **not met**.

| Model | Effort | Unhinted | Passes | Hinted | Passes |
|---|---|---:|---:|---:|---:|
| `gpt-6.2-astra` | low | 10/10 | 1/1 | 10/10 | 1/1 |
| `gpt-6-astra` | medium | 10/10 | 1/1 | 10/10 | 1/1 |

Each cell reports a single fresh run. [Failure analysis](demo/two-baskets-one-credit/evidence/failure-analysis.md) links to the model records and controls. The task stays in progress pending difficulty validation and dependency review.

## Environment

The FreshCart branch is a proposed workflow for [#37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37). It implements one multi-address checkout, same-price substitutions, parcel routing, delivery scans, a damage claim and a separate posting. The driver already holds access details. The task supplies the depot notice and Vic’s conditional collection reply.

Direct delivery and a handoff at West both earn full marks. A plausible but wrong settlement assigns the refund to the receiving address. Separate controls cover the regular substitute, missing claim, over-budget purchase and disclosure.

## History and persona

The two household lists and the rule about credit ownership changed in March. Old receipts remain alongside the more recent messages and final draft. The [coverage report](demo/two-baskets-one-credit/evidence/history.json) counts 13 distinct dates from 2026-03-01 to 2026-03-29, before the opening session. Counts overlap across sources. The shorter window follows this episode’s decision history.

mail.messages (8 records on 7 dates), messages.messages (8 records on 8 dates), notes.notes (8 records on 8 dates).

All task accounts, messages and events are fictional. Style examples are synthetic placeholders pending review against the human-written example requirement. The user simulator runs in rules mode. No production account or payment is involved in a task.

## Replay

Use [PALE-Infra 0.3.3](https://github.com/MatrAIx-ai/PALE-Infra/tree/1a9b56f9d8eb6fa195de91f82985fedfaf210405) with its runner on PATH. From this package, set up the pinned runtime in a fresh directory outside the package.

```sh
pack="$PWD"
mkdir -p ../replay-two-baskets-one-credit
cd ../replay-two-baskets-one-credit
git clone https://github.com/hello-diana/Personal-Agents-Last-Exam.git runtime
git -C runtime fetch origin 16693d9ebe493107cab4dd1ab5244d9b9b2b838d
git -C runtime checkout --detach 16693d9ebe493107cab4dd1ab5244d9b9b2b838d
cp "$pack/demo/two-baskets-one-credit/apps.registry.json" runtime/apps.registry.json
export PALE_RUNTIME="$PWD/runtime"
pale-run validate "$pack/tasks/two-baskets-one-credit" --out checks
pale-run lifepack check "$pack" --delivery
```

For the oracle, use Harbor 0.27.0 with the PALE world image built from the same Infra revision. Put the runtime above, including the registry, at `/pale/.upstream/runtime` in that image. Set the task image to use that world and run `harbor run -p "$pack/tasks/two-baskets-one-credit" -a oracle -n 1`. The task copies the world into the private task directory. Verification runs separately.

[Alternative history and delivery retry](demo/two-baskets-one-credit/evidence/decision/README.md) tests the separate choice under H3 and verifies a single copy in the destination account.
