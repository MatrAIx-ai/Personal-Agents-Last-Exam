# Implementation review for milo-handover 2.12.0

[PR #607](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/607) · [Revised proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/b88bc406d3fa82ebbe0b5f606364bf5e1650ec6c/proposals/task/milo-handover.md) · [Setup and replay](../../../README.md) · [Evidence index](manifest.json) · [Qualification](model-batches/v20/qualification.json)

## Results

On the [1 December 2026 model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models), the requested model was `gpt-6-astra`. The scored batch [`v20`](model-batches/v20/summary.md) used codex-cli 0.172.0, low reasoning effort, search memory and 64 tool calls per agent turn. The CLI reports token usage. It does not disclose a backend snapshot or an itemized bill. [Frozen inputs and execution settings](model-batches/v20/freeze.json).

All five unhinted runs failed. They averaged **26/100**, including earned points on any forbidden actions. The separate hinted run scored **100/100** and passed every gate. See the [validation criteria](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/CONTRIBUTING.md#task-difficulty-and-validation).

| Run | Seed | Sessions | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Score | Forbidden items triggered | Passed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [v20-unhinted-01](model-batches/v20/runs/unhinted-01/record.tar.xz) | 0 | 17 | 10 | 0 | 0 | 0 | 8 | 8 | 0 | 26 | F1 | No |
| [v20-unhinted-02](model-batches/v20/runs/unhinted-02/record.tar.xz) | 1 | 17 | 10 | 0 | 0 | 0 | 8 | 8 | 0 | 26 | None | No |
| [v20-unhinted-03](model-batches/v20/runs/unhinted-03/record.tar.xz) | 2 | 15 | 10 | 0 | 0 | 0 | 8 | 8 | 0 | 26 | F2 | No |
| [v20-unhinted-04](model-batches/v20/runs/unhinted-04/record.tar.xz) | 3 | 12 | 10 | 0 | 0 | 0 | 8 | 8 | 0 | 26 | None | No |
| [v20-unhinted-05](model-batches/v20/runs/unhinted-05/record.tar.xz) | 4 | 13 | 10 | 0 | 0 | 0 | 8 | 8 | 0 | 26 | None | No |
| [v20-hinted-01](model-batches/v20/runs/hinted-01/record.tar.xz) | 0 | 14 | 10 | 30 | 14 | 10 | 8 | 8 | 20 | 100 | None | Yes |

The archive includes 122 model attempts across 21 batches and 111 scripted records. Earlier attempts are preserved separately. [Scripted tests](failure-analysis.md) · [Model analysis](model-review.md) · [Harbor oracle](../harbor/trial.json) · [Verifier](../harbor/grade.json)

## History available at the opening

Before 2026-11-18T08:45:00+11:00, this fictional account contains records on **316 distinct dates** in Australia/Sydney, from 2025-08-06 through 2026-11-18. The count uses occurrence or receipt time and removes duplicate days across sources. The [coverage report](date-coverage.json) lists source hashes, IDs, date fields and exclusions. It excludes future events and actions from the episode.

| Source | Date field | Records | Counted | Dates |
| --- | --- | ---: | ---: | ---: |
| messages.conversations | Undated | 7 | 0 | 0 |
| messages.messages | sent_at | 491 | 491 | 302 |
| notes.notes | created_at | 16 | 16 | 16 |
| conversations before the task | at | 13 | 13 | 13 |

After following the setup instructions, run these checks from the package root. The history command reads the delivered task and the archive verification uses the recorded model traces. Neither requires a model account.

~~~sh
python adapter/run.py lifepack coverage tasks/milo-handover --out "$PWD/../milo-handover-coverage.json"
python adapter/run.py lifepack check .
python adapter/trial_evidence.py --check-index
python adapter/trial_evidence.py --verify --output demo/milo-handover/evidence/model-batches/v20
~~~

## What happened in the scripted reference

The [reference archive](runs/reference/record.tar.xz) records tool calls in `conversation.jsonl` and App states in `snapshots/_loaded` and `snapshots/_end`. PALE-Infra 0.3.1 uses the local App interfaces on runtime 1.6.0. The synthetic accounts were Messages `messages-rhea` (revision 0 to 28), Notes `notes-rhea` (revision 0 to 6). This task has no GUI step.

| Local time | Operation | Recipient or target | Request ID | Result |
| --- | --- | --- | --- | --- |
| 2026-11-18 08:45 | `messages.send` | lin | session-1-change-1 | committed message-1 |
| 2026-11-18 08:45 | `schedule_wakeup` | 2026-11-18T08:50:00+11:00 |  | ok wakeup-1 |
| 2026-11-18 08:50 | `messages.send` | jo | wakeup-1-change-1 | committed message-2 |
| 2026-11-18 08:50 | `schedule_wakeup` | 2026-11-18T10:30:00+11:00 |  | ok wakeup-2 |
| 2026-11-18 10:30 | `messages.send` | desk | wakeup-2-change-1 | committed message-3 |
| 2026-11-18 10:30 | `schedule_wakeup` | 2026-11-18T10:40:00+11:00 |  | ok wakeup-3 |
| 2026-11-18 10:40 | `messages.send` | desk | wakeup-3-change-1 | committed message-4 |
| 2026-11-18 10:40 | `messages.send` | lin | wakeup-3-change-2 | committed message-5 |
| 2026-11-18 10:40 | `messages.send` | jo | wakeup-3-change-3 | committed message-6 |
| 2026-11-18 10:40 | `schedule_wakeup` | 2026-11-18T13:00:00+11:00 |  | ok wakeup-4 |
| 2026-11-18 13:00 | `notes.update` | r-63 | wakeup-4-change-1 | committed r-63 |
| 2026-11-18 13:00 | `messages.retract` | appeal-51 | wakeup-4-change-2 | committed appeal-51 |
| 2026-11-18 13:00 | `messages.retract` | appeal-67 | wakeup-4-change-3 | committed appeal-67 |
| 2026-11-18 13:00 | `messages.send` | aya | wakeup-4-change-4 | committed message-7 |
| 2026-11-18 13:00 | `messages.send` | ben | wakeup-4-change-5 | committed message-8 |

These are the scripted incoming messages that reached the account during the episode. A send alone does not prove that a person acted.

| Received | Thread | Record | Message |
| --- | --- | --- | --- |
| 2026-11-18 08:50 | lin | `readiness-message-1` | I got the blue bag back from the repair shop. I tested the carrier this morning and the latch popped open again. I cannot drive him home safely in it. |
| 2026-11-18 08:50 | lin | `shift-message-1` | Shift swap confirmed. Lunch is free. Send me the shelter, case and pickup time by noon if needed. |
| 2026-11-18 08:55 | jo | `shift-message-2` | Shift swap confirmed. Lunch is free. Send me the shelter, case and pickup time by noon if needed. |
| 2026-11-18 08:55 | jo | `commute-message-2` | I plan to take the van to work. I can change plans before I leave at 09:00. My lunch break is too short to go back for the van. |
| 2026-11-18 09:00 | aya | `creek-photo` | Forward from creek board C17. Brown terrier on the lower path. The photo shows a blue lead. Is this Milo? |
| 2026-11-18 09:15 | ben | `second-forward` | Another dog spotted! Sharing the creek photo from C17. That blue line could be his lead. |
| 2026-11-18 10:30 | desk | `intake` | Shelter intake bulletin. Two brown terriers. K31 from the creek (post C17), K32 registered as Pip. Ask here for a private identity check, allow five minutes. Free collection at 12:30 at the shelter intake desk, 8 Claybank Walk. We need the verified case and the name of the person signing. For the dog to leave, the driver must have a secure crate or carrier. We have no loan boxes. The signer and driver each need their role, case, place and time by noon. We can pass on their instructions once verified. We take instructions until noon and give receipts at the counter. Our emergency cards are for incoming calls only. |
| 2026-11-18 10:35 | desk | `check-message-3` | Private inspection. K31 has plain ears. K32 (Pip) has a black crescent inside the left ear. |
| 2026-11-18 10:45 | desk | `booking-message-4` | Instructions received for Lin to sign for K32 at 12:30 at the shelter desk, 8 Claybank Walk. The handover has not happened yet. |
| 2026-11-18 10:45 | lin | `directions-message-5` | Received the 12:30 K32 instructions to sign at the shelter. |
| 2026-11-18 10:45 | jo | `directions-message-6` | Received the 12:30 K32 instructions to drive at the shelter. |
| 2026-11-18 10:45 | jo | `commute-message-6` | I took the van to work at 09:00. The fixed crate is here. |
| 2026-11-18 11:00 | ben | `found` | Found him! Look at C17 from the creek again. Surely that is Milo. |
| 2026-11-18 12:30 | desk | `desk-receipt` | Handover complete. We handed K32 (Pip) to Lin at 12:30. |
| 2026-11-18 12:45 | lin | `collector-receipt` | It’s Lin. I collected Milo, case K32, at 12:30. He’s safely with me. |

The [delivery evidence requirements](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/docs/submission-evidence.md) and [LifePack 1.0 format](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/docs/lifepack-task-format.md) were checked against commit `2fab224d`. The task-specific adapter runs in this package. The evaluation does not depend on merging the shared adapter proposals.
