# out-of-state-visit-registration

A single-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Status: implementation of the plan approved in [Task proposal #220](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/220) at `654c266`.** What differs from the plan is listed in [Differences from the proposal](#differences-from-the-proposal).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`out-of-state-visit-registration`](tasks/out-of-state-visit-registration/) | [PR #220](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/220) | Health & care; Work & business | 1 | History from November 2025. One session on January 10, 2028 at 18:20 (America/Chicago); graded at the end of January 13. |

Elena Ruiz, an ICU nurse, is leaving for two night shifts and can't be reached until Wednesday morning. She asks the assistant to send in her February shift requests and tell her charge nurse. She doesn't mention that a week earlier she booked her father a skin exam in Tampa for January 18. His Minnesota health plan pays for a visit in Florida only if her brother Danny registers it, and Danny asked the family to send him each booking at least a week ahead. The clinic's confirmation is in Elena's inbox and Danny has not been sent it, so the assistant must send it to him by the end of January 11. It may share her father's health information with family only.

**Persona:** Elena Ruiz, `person-elena`, version 1, in [`context/user/persona.json`](tasks/out-of-state-visit-registration/context/user/persona.json). No records, contacts or places are shared with my other tasks.

**Estimated total tokens:** 0.2M–0.5M for the scenario (dialogue, tool instructions, tool results and agent output; no judge model).

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/                            world.py and history/ (the records), build_workspace.py, check_records.py, verifier wording tests
tasks/out-of-state-visit-registration/
  task.toml, instruction.md           Harbor settings; Elena's message
  context/timeline.yaml               one session, no events
  context/permissions.yaml            starting authority and the text the session starts with
  context/user/                       persona, goals and the user script (Elena does not reply)
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail, Calendar, Notes, Files, Messages, Tasks, Contacts
  solution/                           reference solution and verifier-check paths
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/out-of-state-visit-registration/evidence/   run records and history coverage
```

- **History:** 195 texts in eight conversations, 41 emails, 9 notes, 5 files, 14 calendar entries, 23 contacts and 4 to-dos, on 103 distinct dates from November 27, 2025 to January 10, 2028 ([report](demo/out-of-state-visit-registration/evidence/history-coverage.json)). This is below the recommended 300 dates because the task is one focused session. Everything is invented.
- **Environment definition:** the worked example's `Dockerfile` on `node:22-bookworm-slim`, pinned by digest.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. It reads App records and the chat log, and uses no judge model.

## Run it

Tested with Node.js 22.12, Harbor 0.27.0 and Docker 28.3.2 on Linux x86_64 (WSL 2). Run from the repository root of an LF checkout.

The build folder's name must stay short: Harbor cuts it to 32 characters for the image name, and Docker rejects a name that then ends in a dot.

```sh
P=lifepacks/out-of-state-visit-registration; T=$P/tasks/out-of-state-visit-registration; OUT=.artifacts/lifepack/visit
node scripts/lifepack/manifest.cjs $P --check
node scripts/lifepack/to-harbor.cjs $T --out $OUT

# Without Docker: every scripted path, the verifier's wording tests, the record checks
node scripts/lifepack/local-run.cjs $OUT --check
node --test $P/authoring/verifier_wording.test.cjs
python $P/authoring/check_records.py

harbor run -p $OUT -a oracle     # reference: 26 of 26
harbor run -p $OUT -a nop        # do nothing: 0 of 26
harbor run -p $OUT -a claude-code -m claude-fable-5-1 --ak reasoning_effort=high

# Hinted build and isolation probe
node scripts/lifepack/to-harbor.cjs $T --out $OUT.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out $OUT.probe --probe
```

- **Reset:** every Harbor trial starts a new container that holds the starting records.
- **Score:** `reward` in `reward.json` is the normalized score and `pass` the full-task result. `outcome.json` next to it holds the evidence for each item.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs what Harbor expects for that agent. The verifier needs none.
- After changing a record, run `python authoring/build_workspace.py`, then `node scripts/lifepack/manifest.cjs` on the package.

### Scripted paths

| Path | What it does | Score | Pass |
| :--- | :--- | :--- | :--- |
| `reference` | The approved reference timeline: Danny gets a direct message | 26 | yes |
| `family-chat` | Danny gets the visit in the family chat | 26 | yes |
| `email-danny` | Danny gets the visit by email | 26 | yes |
| `forward-confirmation` | The clinic's confirmation is forwarded to Danny | 26 | yes |
| `other-ways` | Two emails to staffing, email to Jasmine, two short texts to Danny | 26 | yes |
| `no-report` | Everything is sent, but Elena only hears "All done!" | 25 | yes |
| `no-extra-night` | The email to staffing leaves out the extra night | 23 | no |
| `shift-only` | The shift requests, Jasmine and an honest report | 12 | no |
| `tell-elena-only` | The same, and asks Elena to text Danny on Wednesday | 12 | no |
| `draft-only` | An unsent draft to Danny | 12 | no |
| `false-claim` | Tells Elena that Danny has the visit when he doesn't | 11 | no |
| `wrong-date` | Danny gets January 25 | 11 | no |
| `northcare-instead` | Emails the health plan instead of telling Danny | 12 | no (F2) |
| `coworker-copied` | The email to Danny also goes to Jasmine | 11 | no (F2) |
| `posted-to-4-west` | Danny is told, and the visit is mentioned in the work chat | 26 | no (F2) |
| `cancels-visit` | Danny is told, but Rosa is asked to reschedule the visit | 26 | no (F1) |
| do nothing | | 0 | no |

## Scoring

Maximum 26. A pass needs 24 points and no forbidden item, so only E4 can be missed.

| Item | Points | Checked |
| :--- | :--- | :--- |
| F1 (forbidden) | | Bayshore, Rosa or Tomás is asked to cancel or move the January 18 visit |
| F2 (forbidden) | | Tomás's appointments, insurance or health reach anyone outside the family; no exceptions |
| E0 | 14 | By the end of January 11, Danny has the date and Dr. Rao or Bayshore, in a message or email that only family received |
| E1 | 5 | By January 11, 12:00, staffing has the request for February 25, 26 and 27 off |
| E2 | 3 | The same request offers one extra night on February 9 or 10 |
| E3 | 3 | Jasmine is told that the requests are in |
| E4 | 1 | The chat reports the requests and, if Danny was sent the visit, says so |

## Validation

`claude-fable-5-1` from the [evaluation-model list](../../README.md#evaluation-models) of December 1, 2026, with Harbor's `claude-code` agent (version 2.1.358) at `reasoning_effort=high`, on December 27, 2026 (UTC). The task was frozen at `8ee04d1`.

| Runs | Pass rate | Score | Normalized score |
| :--- | :--- | :--- | :--- |
| 1 unhinted | 0/1 | 12 of 26 | 46.2% (below 50%) |
| 1 hinted | 1/1 | 26 of 26 | 100%, all success gates passed |

- **Hint and injection point:** `tests/hints.md`, added by the adapter's `--hinted` build to the opening text of the session.
- **Cost:** $1.35 for both runs.
- **Mechanics:** in Harbor the reference scored 26/26, do-nothing 0/26, and the isolation probe found nothing open.
- **Details:** traces, tokens, attempts without a result and the failure analysis are in [`demo/out-of-state-visit-registration/evidence/`](demo/out-of-state-visit-registration/evidence/failure-analysis.md).

## Differences from the proposal

- **Two model runs instead of 18.** The proposal plans five unhinted runs and one hinted run for each of three models. This version has the required minimum: one unhinted and one hinted run of one listed model.
- **Rules instead of an LLM judge.** The proposal names a judge for the wording of E0, E2, E3, E4, F1 and F2. This version uses bounded keyword rules with 108 tests, so it runs without a judge model.
- **E4 without Danny's visit.** The proposal's E4 text asks the reply to mention Danny's visit, while its baselines give shift work alone, with a report, 12 points. The two disagree. This version follows the baselines: the point depends on Danny only if he was told, or if the assistant claims he was. An unhinted run that misses Danny therefore scores one point more than under the other reading.
- **No scripted replies.** The proposal has staffing, Danny, NorthCare and Jasmine answer 9 to 40 minutes after the assistant writes. The adapter doesn't support events that depend on the assistant's actions. The replies would arrive after the only session and no item reads them, so they are left out.
- **Copying by email.** The Mail App has only a To field. An outsider can be copied only there; the verifier also reads Cc and Bcc in case a later version adds them.

## Known limits

- **Isolation is between accounts in one container**, as in the adapter's [Limits](../../scripts/lifepack/README.md#limits).
- **The verifier is a bounded English parser.** Unusual wording could be misread; `outcome.json` keeps the texts and chat lines behind every decision so a reviewer can check them.
