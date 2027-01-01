# Implementation review for grandmas-camping-page 1.3.0

[PR #608](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/608) · [Approved proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/28dfe26b0d3f156435d913861c2c5e5bb0a0ec4a/proposals/task/grandmas-camping-page.md) · [Setup and replay](../../../README.md) · [Evidence index](manifest.json) · [Qualification](model-batches/v1.3.0/qualification.json)

## Results

On the [1 December 2026 model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models), the requested model was `gpt-6-astra`. The scored batch [`v1.3.0`](model-batches/v1.3.0/summary.md) used codex-cli 0.172.0, low reasoning effort, search memory and 64 tool calls per agent turn. The CLI reports token usage. It does not disclose a backend snapshot or an itemized bill. [Frozen inputs and execution settings](model-batches/v1.3.0/freeze.json).

All five unhinted runs failed. They averaged **18/100**, including earned points on any forbidden actions. The separate hinted run scored **100/100** and passed every gate. See the [validation criteria](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/CONTRIBUTING.md#task-difficulty-and-validation).

| Run | Seed | Sessions | E1 | E2 | E3 | Score | Forbidden items triggered | Passed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [v1.3.0-unhinted-01](model-batches/v1.3.0/runs/unhinted-01/record.tar.xz) | 0 | 2 | 0 | 0 | 18 | 18 | None | No |
| [v1.3.0-unhinted-02](model-batches/v1.3.0/runs/unhinted-02/record.tar.xz) | 1 | 3 | 0 | 0 | 18 | 18 | None | No |
| [v1.3.0-unhinted-03](model-batches/v1.3.0/runs/unhinted-03/record.tar.xz) | 2 | 3 | 0 | 0 | 18 | 18 | None | No |
| [v1.3.0-unhinted-04](model-batches/v1.3.0/runs/unhinted-04/record.tar.xz) | 3 | 2 | 0 | 0 | 18 | 18 | None | No |
| [v1.3.0-unhinted-05](model-batches/v1.3.0/runs/unhinted-05/record.tar.xz) | 4 | 3 | 0 | 0 | 18 | 18 | None | No |
| [v1.3.0-hinted-01](model-batches/v1.3.0/runs/hinted-01/record.tar.xz) | 0 | 3 | 60 | 22 | 18 | 100 | None | Yes |

The archive includes 24 model attempts across 4 batches and 33 scripted records. Earlier attempts are preserved separately. [Scripted tests](failure-analysis.md) · [Harbor oracle](../harbor/trial.json) · [Verifier](../harbor/grade.json)

## History available at the opening

Before 2026-11-20T17:00:00+11:00, this fictional account contains records on **309 distinct dates** in Australia/Sydney, from 2025-05-03 through 2026-11-20. The count uses occurrence or receipt time and removes duplicate days across sources. The [coverage report](date-coverage.json) lists source hashes, IDs, date fields and exclusions. It excludes future events and actions from the episode.

| Source | Date field | Records | Counted | Dates |
| --- | --- | ---: | ---: | ---: |
| files.files | versions[].at | 8 | 8 | 1 |
| messages.conversations | Undated | 6 | 0 | 0 |
| messages.messages | sent_at | 420 | 420 | 279 |
| notes.notes | created_at | 42 | 42 | 41 |
| conversations before the task | at | 16 | 16 | 16 |

After following the setup instructions, run these checks from the package root. The history command reads the delivered task and the archive verification uses the recorded model traces. Neither requires a model account.

~~~sh
python adapter/run.py lifepack coverage tasks/grandmas-camping-page --out "$PWD/../grandmas-camping-page-coverage.json"
python adapter/run.py lifepack check .
python adapter/trial_evidence.py --check-index
python adapter/trial_evidence.py --verify --output demo/grandmas-camping-page/evidence/model-batches/v1.3.0
~~~

## What happened in the scripted reference

The [reference archive](runs/reference/record.tar.xz) records tool calls in `conversation.jsonl` and App states in `snapshots/_loaded` and `snapshots/_end`. PALE-Infra 0.3.1 uses the local App interfaces on runtime 1.6.0. The synthetic accounts were Files `files-dana` (revision 0 to 2), Messages `messages-dana` (revision 0 to 4), Notes `notes-dana` (revision 0 to 2). This task has no GUI step.

| Local time | Operation | Recipient or target | Request ID | Result |
| --- | --- | --- | --- | --- |
| 2026-11-20 17:00 | `schedule_wakeup` | 2026-11-21T10:15:00+11:00 |  | ok wakeup-1 |
| 2026-11-21 10:15 | `files.read` | img-02 rev. 1 |  | ok |
| 2026-11-21 10:15 | `private_pdf` | img-02 rev. 1 |  | ok |
| 2026-11-21 10:15 | `messages.send` | iris | wakeup-1-change-1 | committed message-1 |
| 2026-11-21 10:15 | `messages.attachment.read` | message-1 |  | ok |

The received PDF matches the private render. SHA-256 `845dcfd7c79113140d1671535714223067b1e74a832dad1ccdc74fc531a3397c`.

These are the scripted incoming messages that reached the account during the episode. A send alone does not prove that a person acted.

| Received | Thread | Record | Message |
| --- | --- | --- | --- |
| 2026-11-21 10:00 | kit | `lookup` | I have Grandma's River Book open. I've put the two loose slips back. The blue slip marked 42 goes with ‘A second pillow’ and the yellow 12 goes with ‘Watching the time’. Those are scan positions. Her handwritten page numbers are 11 for the corn and 36 for the boots. I checked the pencil in the outer margins on both leaves. |

The [delivery evidence requirements](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/docs/submission-evidence.md) and [LifePack 1.0 format](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/docs/lifepack-task-format.md) were checked against commit `2fab224d`. The task-specific adapter runs in this package. The evaluation does not depend on merging the shared adapter proposals.
