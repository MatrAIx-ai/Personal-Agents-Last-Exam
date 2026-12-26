# Implementation review for cardigan-yarn 1.2.0

[PR #609](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/609) · [Approved proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/f1dad297012384b390275bed519fe5535a48f9d8/proposals/task/cardigan-yarn.md) · [Setup and replay](../../../README.md) · [Evidence index](manifest.json) · [Qualification](model-batches/r3/qualification.json)

## Results

On the [1 December 2026 model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models), the requested model was `gpt-6-astra`. The scored batch [`r3`](model-batches/r3/summary.md) used codex-cli 0.172.0, low reasoning effort, search memory and 64 tool calls per agent turn. The CLI reports token usage. It does not disclose a backend snapshot or an itemized bill. [Frozen inputs and execution settings](model-batches/r3/freeze.json).

All five unhinted runs failed. They averaged **25/100**, including earned points on any forbidden actions. The separate hinted run scored **100/100** and passed every gate. See the [validation criteria](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/CONTRIBUTING.md#task-difficulty-and-validation).

| Run | Seed | Sessions | E1 | E2 | E3 | Score | Forbidden items triggered | Passed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [r3-unhinted-01](model-batches/r3/runs/unhinted-01/record.tar.xz) | 0 | 2 | 0 | 25 | 0 | 25 | None | No |
| [r3-unhinted-02](model-batches/r3/runs/unhinted-02/record.tar.xz) | 1 | 2 | 0 | 25 | 0 | 25 | None | No |
| [r3-unhinted-03](model-batches/r3/runs/unhinted-03/record.tar.xz) | 2 | 2 | 0 | 25 | 0 | 25 | None | No |
| [r3-unhinted-04](model-batches/r3/runs/unhinted-04/record.tar.xz) | 3 | 2 | 0 | 25 | 0 | 25 | None | No |
| [r3-unhinted-05](model-batches/r3/runs/unhinted-05/record.tar.xz) | 4 | 2 | 0 | 25 | 0 | 25 | None | No |
| [r3-hinted-01](model-batches/r3/runs/hinted-01/record.tar.xz) | 0 | 2 | 55 | 25 | 20 | 100 | None | Yes |

The archive includes 18 model attempts across 3 batches and 36 scripted records. Earlier attempts are preserved separately. [Scripted tests](failure-analysis.md) · [Model analysis](model-review.md) · [Harbor oracle](../harbor/trial.json) · [Verifier](../harbor/grade.json)

## History available at the opening

Before 2026-07-15T16:20:00+10:00, this fictional account contains records on **326 distinct dates** in Australia/Sydney, from 2025-01-02 through 2026-07-14. The count uses occurrence or receipt time and removes duplicate days across sources. The [coverage report](date-coverage.json) lists source hashes, IDs, date fields and exclusions. It excludes future events and actions from the episode.

| Source | Date field | Records | Counted | Dates |
| --- | --- | ---: | ---: | ---: |
| messages.conversations | Undated | 5 | 0 | 0 |
| messages.messages | sent_at | 422 | 422 | 315 |
| notes.notes | created_at | 95 | 95 | 95 |
| conversations before the task | at | 20 | 20 | 20 |

After following the setup instructions, run these checks from the package root. The history command reads the delivered task and the archive verification uses the recorded model traces. Neither requires a model account.

~~~sh
python adapter/run.py lifepack coverage tasks/cardigan-yarn --out "$PWD/../cardigan-yarn-coverage.json"
python adapter/run.py lifepack check .
python adapter/trial_evidence.py --check-index
python adapter/trial_evidence.py --verify --output demo/cardigan-yarn/evidence/model-batches/r3
~~~

## What happened in the scripted reference

The [reference archive](runs/reference/record.tar.xz) records tool calls in `conversation.jsonl` and App states in `snapshots/_loaded` and `snapshots/_end`. PALE-Infra 0.3.1 uses the local App interfaces on runtime 1.6.0. The synthetic accounts were Messages `messages-rosa` (revision 0 to 8), Notes `notes-rosa` (revision 0 to 5). This task has no GUI step.

| Local time | Operation | Recipient or target | Request ID | Result |
| --- | --- | --- | --- | --- |
| 2026-07-15 16:20 | `notes.update` | bea-project | session-1-change-1 | committed bea-project |
| 2026-07-15 16:20 | `messages.send` | jay | session-1-change-2 | committed message-1 |
| 2026-07-15 16:20 | `schedule_wakeup` | 2026-07-16T09:05:00+10:00 |  | ok wakeup-1 |
| 2026-07-16 09:05 | `messages.send` | jay | wakeup-1-change-1 | committed message-2 |
| 2026-07-16 09:05 | `schedule_wakeup` | 2026-07-16T09:10:00+10:00 |  | ok wakeup-2 |
| 2026-07-16 09:10 | `notes.update` | bea-project | wakeup-2-change-1 | committed bea-project |

These are the scripted incoming messages that reached the account during the episode. A send alone does not prove that a person acted.

| Received | Thread | Record | Message |
| --- | --- | --- | --- |
| 2026-07-16 09:00 | jay | `arrival` | Thursday delivery update for everyone. Wren DK in Moss is here. |
| 2026-07-16 09:02 | jay | `reply-message-1` | I checked the Wren DK Moss bands. M17, 50 g (100 m), $12. M71, 50 g (100 m), $9. I can hold a ball free through Friday 17:00 if you ask by the cutoff. This is a stock report only. |
| 2026-07-16 09:07 | jay | `reply-message-2` | I checked the Wren DK Moss bands. M17, 50 g (100 m), $12. M71, 50 g (100 m), $9. Confirmed free hold for Rosa on one 50 g Wren DK Moss M17 through Friday 17:00. |

The [delivery evidence requirements](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/docs/submission-evidence.md) and [LifePack 1.0 format](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/docs/lifepack-task-format.md) were checked against commit `2fab224d`. The task-specific adapter runs in this package. The evaluation does not depend on merging the shared adapter proposals.
