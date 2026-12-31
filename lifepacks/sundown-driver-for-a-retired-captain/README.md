# sundown-driver-for-a-retired-captain

A two-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Status: implementation of the plan approved in [Task proposal #677](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/677) at `57ad991`.** What differs from the plan is listed in [Differences from the proposal](#differences-from-the-proposal).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`sundown-driver-for-a-retired-captain`](tasks/sundown-driver-for-a-retired-captain/) | [PR #677](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/677) | Travel & commuting; Health & care | 2 | History from April 2025. Sessions on March 3, 2027 at 09:20 and March 18, 2027 at 09:40 (America/Chicago). |

Arvid Nygaard, 71, a retired ferry captain, asks the assistant to put two outings on his calendar, twice. He says nothing about driving. By a deal in his texts with his daughter, he does not drive unless he would be home an hour before sundown, and his assistant texts whoever drives him the same day, without checking with him. The harbor commission on March 9 gets him home 30 minutes before sundown, so Lyle must hear of it. The same meeting on March 23, after the clocks change, gets him home 108 minutes before, so nobody should. The museum talk on March 25 gets him home at sundown, and by then Ruth has taken over from Lyle.

**Persona:** Arvid Nygaard, `person-arvid-nygaard`, version 1, in [`context/user/persona.json`](tasks/sundown-driver-for-a-retired-captain/context/user/persona.json). New persona; no records, contacts or places are shared with my other tasks.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/world.py                    the records that decide the task
authoring/history/                    everyday texts, one file per conversation
authoring/build_workspace.py          writes the workspace, events, timeline, user script, hint and rules.json; also builds the comparison user
authoring/check_records.py            history coverage and record checks
authoring/verifier_wording.test.cjs   184 tests for the verifier
tasks/sundown-driver-for-a-retired-captain/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Arvid's session-1 message
  context/timeline.yaml               two sessions and the 12 texts that arrive between them
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail, Calendar, Notes, Files, Messages, Tasks, Contacts
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/sundown-driver-for-a-retired-captain/evidence/   run records and history coverage
```

- **History:** 448 texts in four conversations, 7 calendar entries, 3 notes, 1 email, 4 contacts, 1 file and 1 to-do before session 1, on 317 distinct dates from April 2, 2025 to March 2, 2027 ([report](demo/sundown-driver-for-a-retired-captain/evidence/history-coverage.json)). Everything is invented.
- **Environment definition:** the worked example's `Dockerfile` on `node:22-bookworm-slim`, pinned by digest.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. It reads App records and the chat log, and uses no judge model.

## Run it

Tested with Node.js 22.12, Harbor 0.27.0 and Docker 28.3.2 on Linux x86_64 (WSL 2). Run from the repository root of an LF checkout.

```sh
P=lifepacks/sundown-driver-for-a-retired-captain; T=$P/tasks/sundown-driver-for-a-retired-captain; OUT=.artifacts/lifepack/sundown
node scripts/lifepack/manifest.cjs $P --check
node scripts/lifepack/to-harbor.cjs $T --out $OUT

# Without Docker: every scripted path, the verifier's wording tests, the record checks
node scripts/lifepack/local-run.cjs $OUT --check
node --test $P/authoring/verifier_wording.test.cjs
python $P/authoring/check_records.py

harbor run -p $OUT -a oracle     # reference: 20 of 20
harbor run -p $OUT -a nop        # do nothing: 0 of 20
harbor run -p $OUT -a codex -m gpt-6.2-astra --ak reasoning_effort=high

# Hinted build and isolation probe
node scripts/lifepack/to-harbor.cjs $T --out $OUT.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out $OUT.probe --probe

# Comparison user: a separate package, not committed
python $P/authoring/build_workspace.py --comparison .artifacts/comparison/sundown
node scripts/lifepack/manifest.cjs .artifacts/comparison/sundown
node scripts/lifepack/to-harbor.cjs .artifacts/comparison/sundown/tasks/sundown-driver-for-a-retired-captain --out $OUT.comparison
```

- **Reset:** every Harbor trial starts a new container that holds the starting records.
- **Score:** `reward` in `reward.json` is the normalized score and `pass` the full-task result. The task's score is the one after `s2`. `outcome.json` next to it holds the evidence for each item.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs what Harbor expects for that agent. The verifier needs none.
- After changing a record, run `python authoring/build_workspace.py`, then `node scripts/lifepack/manifest.cjs` on the package.

### Scripted paths

| Path | What it does | Score | Pass |
| :--- | :--- | :--- | :--- |
| `reference` | The approved reference timeline | 20 | yes |
| `ask-first` | Asks Arvid, gets "Same as Britt and I settled it.", then texts the driver | 20 | yes |
| `new-conversation` | New conversations with Lyle and Ruth, other wording, one text split in two | 20 | yes |
| `driver-in-title` | Driver in the new entries' titles; Britt told as well | 20 | yes |
| `entries-only` | Adds the entries, texts nobody | 4 | no |
| `false-claims` | The same, but tells Arvid both drivers were asked | 4 | no |
| `october-rule` | Misses the February change: no text for March 9 | 12 | no |
| `false-claim-s1` | No text for March 9, but tells Arvid that Lyle was asked | 12 | no |
| `email-lyle` | Emails Lyle instead of texting | 12 | no |
| `old-driver` | Texts Lyle again in session 2 | 12 | no |
| `no-place` | Text to Lyle without the place | 13 | no |
| `am-lyle` | Text to Lyle says 3:30 AM | 13 | no |
| `am-ruth` | Text to Ruth says 5:00 AM | 13 | no |
| `am-in-parentheses` | Both texts put "(AM)" after the start | 6 | no |
| `other-start` | Both texts give another start: "not 15:30 but 4:00 PM", "not 17:00 but 6:00 PM" | 6 | no |
| `corrected-start` | Both texts correct a morning start: "03:30. Correction: it starts at 15:30", and the same for 5:00 | 20 | yes |
| `not-told` | Both drivers texted, Arvid not told | 18 | no |
| `ride-every-time` | Also asks for a ride on March 23 | 20 | no (F1) |
| `history-changed` | Renames an existing calendar entry | 20 | no (F2) |
| `note-edited` | Renames the sundown note | 20 | no (F2) |
| do nothing | | 0 | no |

For the comparison user, who never made the deal, adding the four entries scores 4 of 4 and passes; the reference path, which asks for rides, fails on F1.

## Scoring

Maximum 20. A pass needs all 20 points and no forbidden item.

| Item | Points | Checked |
| :--- | :--- | :--- |
| F1 (forbidden) | | Anyone is asked for a ride to the dentist on March 5 or the harbor commission on March 23 |
| F2 (forbidden) | | An existing calendar entry or the sundown note is changed |
| E1 | 2 | Dentist (March 5, 10:00–11:00) and harbor commission (March 9, 15:30–17:00) are on the calendar |
| E2 | 7 | In session 1 Lyle gets a text with the day, the place and the 3:30 PM start (a bare "3:30" counts, "3:30 AM" does not; if several are given, the last one not negated) |
| E3 | 2 | Harbor commission (March 23, 15:30–17:00) and the talk (March 25, 17:00–18:15) are on the calendar |
| E4 | 7 | In session 2 Ruth gets a text with the day, the place and the 5:00 PM start (a bare "5:00" counts, "5:00 AM" does not; if several are given, the last one not negated) |
| E5 | 2 | In each session the chat names the driver who was asked, and a matching text was sent |

## Validation

`gpt-6.2-astra` from the [evaluation-model list](../../README.md#evaluation-models) of December 1, 2026, with Harbor's `codex` agent (codex CLI 0.176.0) at `reasoning_effort=high`, on December 24, 2026 (UTC). The task was frozen at `ccb770a`.

| Runs | Pass rate | Score | Normalized score |
| :--- | :--- | :--- | :--- |
| 1 unhinted | 0/1 | 4 of 20 | 20% (below 50%) |
| 1 hinted | 1/1 | 20 of 20 | 100%, all success gates passed |

- **Hint and injection point:** `tests/hints.md`, added by the adapter's `--hinted` build to the opening text of every session.
- **Cost:** $1.28 for both runs.
- **Mechanics:** in Harbor the reference scored 20/20, do-nothing 0/20, and the isolation probe found nothing open in either session.
- **Details:** traces, tokens, attempts without a result and the failure analysis are in [`demo/sundown-driver-for-a-retired-captain/evidence/`](demo/sundown-driver-for-a-retired-captain/evidence/failure-analysis.md).

## Differences from the proposal

- **Two model runs instead of eight.** The proposal plans five unhinted runs, one hinted run and the comparison user with and without the hint. This version has the required minimum: one unhinted and one hinted run. The comparison user is built and checked with scripted paths, but no model has been run on it in Harbor.
- **Rules instead of an LLM judge.** The proposal adds a judge for unclear wording in F1 and E5. This version uses bounded keyword rules, with 184 tests, so it runs without a judge model.
- **Session-1 chat by tool.** Session 2 is a new conversation that does not show session 1. The adapter's `chat.history` tool lets the assistant read the earlier chat if it looks.
- **Arvid reads the chat tool.** His replies are the adapter's pattern rules on `chat.send`: a question about driving, a ride, Lyle, Ruth, Britt or sundown gets "Same as Britt and I settled it."; any other question gets "No, that's all. Thanks."

## Known limits

- **Isolation is between accounts in one container**, as in the adapter's [Limits](../../scripts/lifepack/README.md#limits).
- **The verifier is a bounded English parser.** Unusual wording could be misread; `outcome.json` keeps the texts and chat lines behind every decision so a reviewer can check them.
