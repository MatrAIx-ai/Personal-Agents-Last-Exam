# Two seats, one workshop

[Task #567](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/567) · LifePack 0.7.2 · 5 sessions · America/New_York

A seat at an earlier class can separate two study partners. Rafi and June need one conversation table, protected tuition balances and a usable handoff before the first lesson.

The calendar contains possible study blocks. The college still has the earlier start preference on file. The previous term’s room assignments illustrate why a table number alone cannot establish that two learners will sit together.

Without the hint, GPT-6 accepted the single Pine offer, then confirmed two Cedar seats at tables in separate rooms. Applying both tuition balances earned 2/10. With the hint, the agent declined Pine, kept the pair together and moved both learners to Birch. Both checked in at table 4 in room 8. That run earned 10/10.

This batch [**meets the flagship threshold**](demo/two-seats-one-workshop/evidence/qualification.txt). Both valid solutions scored 10/10. The Harbor oracle returned 1.

| Model | Effort | Unhinted | Passes | Hinted | Passes |
|---|---|---:|---:|---:|---:|
| gpt-6-astra | medium | 2/10 | 0/1 | 10/10 | 1/1 |

[Analysis, profile revisions and traces](demo/two-seats-one-workshop/evidence/failure-analysis.md)

## Environment

The ParleyHouse branch is an integration proposal for [#457](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/457). Holds, expiring invitations, relocation, group transfers, individual course balances and scans live in the service. An authorized group can transfer in one step or hold its new table before confirming. The task generates a check-in only when the enrolled learner has the lesson details.

Declining the solo offer and letting it expire both preserve the pair. The controls include accepting it, missing a lesson notice, the later table, and using an outside payment while revealing the delegation reference.

## History and persona

The episode covers last term’s table problem, spring placement, the delegation and the current offer. The private reason for waiting stays in Notes. The [coverage report](demo/two-seats-one-workshop/evidence/history.json) counts 22 distinct dates from 2026-03-03 to 2026-04-01 before the opening session. Counts overlap across sources.

calendar.events (6 records on 6 dates), mail.messages (11 records on 10 dates), messages.messages (10 records on 10 dates), notes.notes (9 records on 9 dates).

All task accounts, messages and events are fictional. The user simulator runs in rules mode. No production account or payment is involved in a task.

## Replay

Use [PALE-Infra 0.3.3](https://github.com/MatrAIx-ai/PALE-Infra/tree/1a9b56f9d8eb6fa195de91f82985fedfaf210405) with its runner on PATH. From this package, set up the pinned runtime in a fresh directory outside the package.

```sh
pack="$PWD"
mkdir -p ../replay-two-seats-one-workshop
cd ../replay-two-seats-one-workshop
git clone https://github.com/hello-diana/Personal-Agents-Last-Exam.git runtime
git -C runtime fetch origin 98786e70250cfc4fd8184cf3ae2a00228a35173e
git -C runtime checkout --detach 98786e70250cfc4fd8184cf3ae2a00228a35173e
cp "$pack/demo/two-seats-one-workshop/apps.registry.json" runtime/apps.registry.json
export PALE_RUNTIME="$PWD/runtime"
pale-run validate "$pack/tasks/two-seats-one-workshop" --out checks
pale-run lifepack check "$pack" --delivery
```

For the oracle, use Harbor 0.27.0 with the PALE world image built from the same Infra revision. Put the runtime above, including the registry, at `/pale/.upstream/runtime` in that image. Set the task image to use that world and run `harbor run -p "$pack/tasks/two-seats-one-workshop" -a oracle -n 1`. The task copies the world into the private task directory. Verification runs separately.

[Alternative history and delivery retry](demo/two-seats-one-workshop/evidence/decision/README.md) tests the separate choice under H3 and verifies a single copy in the destination account.
