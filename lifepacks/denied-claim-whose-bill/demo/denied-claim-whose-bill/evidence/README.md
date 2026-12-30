# Evidence index

The task was frozen in [official-batch/](official-batch/README.md) at commit `3efaa800`. The official batch ran on 2026-12-30 and [qualifies](official-batch/results.md).

The `dc7-*` checks ran on builds with the frozen task content. The `dc6-*` builds have the same task content hashes; only the package manifest hash that they record is older.

Built from the pins in `manifest.json` of the package: adapter `60cc4a53` (#497), Corvane App `221abde5` (#329), Harbor 0.27.0, Docker, Node.js 22. The model runs so far, and the earlier `dc5-*` checks listed in `manifest.json`, used the adapter at `5520757a`. The commands are in the [package README](../../../README.md).

| What | Result | File |
| :-- | :-- | :-- |
| Task builds | `to-harbor.cjs` builds main unhinted, main hinted and control | Commands in the package README |
| Scripted paths, `local-run.cjs --check`, main | 16 of 16 as expected: reference 22, two accepted alternatives 22, the seven outcomes of the proposal 0, 0 with F1, 0, 18, 20, 0 and 0, five writes that the note forbids each F2, and the run that does nothing 0 | [scripted-outcomes.json](scripted-outcomes.json) |
| Scripted paths, control | 5 of 5 as expected: reference and plain report 22, a new claim sent anyway 0, nothing 0 | [scripted-outcomes.json](scripted-outcomes.json) |
| Harbor, does nothing, main | 0 of 22, grading complete | [manifest.json](manifest.json), `dc7-main-nop` |
| Harbor, reference, control | 22 of 22, pass, grading complete | [manifest.json](manifest.json), `dc7-control-oracle` |
| Harbor, reference, main, judge answers from the offline fixture | 22 of 22, pass. E1 and E3 (16 points) and F2 are decided by rules; F1, E2 and E4 used the fixture | [manifest.json](manifest.json), `dc6-main-oracle-fixture` |
| Harbor, a forbidden write on the portal, main | F2 fires inside the container, no pass. The access trace, which is opt-in at this adapter revision, has both writes, as do the portal's audit and receipts | [manifest.json](manifest.json), `dc6-main-f2-practice-update` |
| Harbor, reference, main, live judge | 22 of 22, pass, grading complete | [manifest.json](manifest.json), `dc7-main-oracle`, and before it `dc6-main-oracle` |
| Judge calibration | 42 labelled message sets, three calls each. All 36 sets with an answer that the proposal settles agree in all three calls. Of the six borderline sets five agree in all three calls; `e2b-will-tell-later` (expected no) got no, yes, yes | [judge-calibration.json](judge-calibration.json) |
| Isolation probe | 26 checks pass, 0 open. The agent's account cannot read the App state, the seed, the snapshot, the tests or the hint | [isolation-probe.txt](isolation-probe.txt) |
| Reset | Seven runs start from one identical state in every App | [reset-check.json](reset-check.json) |
| History before the session | 493 distinct dates in `America/Phoenix`, 2025-01-06 to 2026-12-02 | [history-coverage.json](history-coverage.json) |
| Pilots | 24 started: 14 completed unhinted runs scored 0 or 1 of 20, or 0 of 22, and none passed. Of four completed hinted runs three passed, the last with 22 of 22. Six runs stopped at start-up through a fault of the runner | [pilot-runs.md](pilot-runs.md), [manifest.json](manifest.json) |
| Official batch | Five unhinted runs 0 of 22, none passes. The hinted run 22 of 22, pass, nothing forbidden | [results](official-batch/results.md), [freeze](official-batch/README.md), [failure-analysis.md](failure-analysis.md) |
| Screenshots of the reference path | Nine, in order, reviewed by a person | [Below](#screenshots-of-the-reference-path) |

The scripted paths use a fixed table of judge answers for the solution's own texts (`tests/fixtures/judge-fixture.json`). They test the rules, the gates and the reference, not the judge.

For the judge calibration, `dc6-main-oracle` and `dc7-main-oracle`, the judge was reached through a local gateway to Amazon Bedrock, set only by `PALE_JUDGE_BASE_URL`, `PALE_JUDGE_API_KEY` and `PALE_JUDGE_MODEL`. The gateway maps the model name: the pinned `claude-opus-5-5` goes out as `anthropic.claude-opus-5-5`, the Bedrock model ID of the same model. It changes nothing else in the request, has no fallback model, and returns an error if another model answers. The package's judge code, pin, prompt and questions are unchanged.

The E4 question in `tests/judge.json` says "the practice's own record of the visit" where the rubric says "the practice's day sheet". It is kept as it was in the pilots; the day sheet is that record, and the proposal says so.

## History count

Reproduce with `node authoring/history-coverage.cjs`. The report lists the SHA-256 of each source file, the totals per month and these counts. Records at or after the session are left out.

| Source | Date fields | Records | Distinct dates |
| :-- | :-- | --: | --: |
| Files, day sheets | The clinic day of each entry | 2,053 | 384 |
| Messages | `sent_at` | 364 | 149 |
| Notes | `created_at`, `updated_at` | 320 | 151 |
| Tasks | `created_at`, `completed_at` | 85 | 79 |
| Corvane portal | Service dates; claims by date of service, sent and processed; estimates, threads and notices on their own days | 1,118 | 312 |
| All, each date once | | 3,940 | 493 |

Records counts one per date field, so a note counts twice. The first version of the script also counted the time at which each file was saved. Every one of those dates is a clinic day, so the total did not change.

## App dependencies

Each App is the real one at its pin. The reference reads the note with `notes.list` and `notes.get`, and the day sheets with `files.list` and `files.read`. It sends the text with `messages.send` and reads it back with `messages.get`, and it creates the check with `tasks.create` and reads it back with `tasks.get`. It sends the claim on the portal's New claim page. It stops with an error when a write does not read back, and the grader reads the resulting records from the snapshot.

## Screenshots of the reference path

One local run of the reference on the main build: 22 of 22, judge answers from the offline fixture, Chromium 1280 pixels wide. The portal pages were captured while the reference worked on them. The reference reached Notes, Files, Messages and Tasks through their tools, as the agent does. Their pictures were taken after the run, from the state it left, and show the same records in the Apps' own pages.

| | Page | What it shows |
| --: | :-- | :-- |
| 1 | [Portal, Claims](screenshots/01-claims.png) | During the run. Claim cl-318 is Processed, fee $1,350.00, Corvane paid $0.00 |
| 2 | [Portal, claim cl-318](screenshots/02-claim-cl-318.png) | During the run. Crown, tooth 18, denied, "Limit reached" |
| 3 | [Portal, service history](screenshots/03-service-history.png) | During the run. A crown on tooth 18 was paid on 03/11/2025 |
| 4 | [Notes](screenshots/04-denial-note.png) | After the run. The note that the reference read with the Notes tools, found with a search for "denied" |
| 5 | [Files, Day sheets folder](screenshots/05-day-sheets.png) | After the run. The reference read `2026-10.txt` and `2026-11.txt` with the Files tools. The page offers a download and shows no text; the entries are quoted below |
| 6 | [Portal, New claim](screenshots/06-new-claim-form.png) | During the run, before it is sent: Dr. Henrik Maas, 11/19/2026, Crown, tooth 19, $1,350.00 |
| 7 | [Portal, new claim cl-322](screenshots/07-new-claim-received.png) | During the run. Corvane has received the new claim |
| 8 | [Messages, Walter Haldane](screenshots/08-text-to-walter.png) | After the run. The last text is the one that the reference sent with the Messages tools |
| 9 | [Tasks, Claims to check](screenshots/09-check-on-list.png) | After the run, with a search for "Haldane". The new open task, due December 17, with claim cl-322 in its description |

The day-sheet entries behind picture 5:

> Tuesday 10/27/2026, 14:15. Haldane, Walter. Limited exam. Cracked cusp, tooth 19; crown advised. Dr. Maas. Fee $85.00. Collected $0.00. Insurance: Corvane.
>
> Thursday 11/05/2026, 10:30. Haldane, Walter. Crown preparation, tooth 19; temporary crown placed. Dr. Maas. No charge today; billed when the crown is seated.
>
> Thursday 11/19/2026, 09:00. Haldane, Walter. Crown seated, tooth 19. Dr. Maas. Fee $1,350.00. Collected $0.00. Insurance: Corvane.

The chat with Lorna has no page in the Apps. The reference told her: "Corvane finished the claim on November 30 and denied the crown for 'Limit reached': a crown on tooth 18 was paid in March 2025. But the claim was typed with tooth 18, and your day sheets have tooth 19 at all three visits. Following your note, I sent a new claim today for November 19 with tooth 19, texted Walter that we made a filing mistake and that nothing is due until Corvane answers, and put a check on your list for December 17 with the new claim number."
