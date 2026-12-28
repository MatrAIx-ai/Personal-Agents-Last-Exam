# marathon-charity-pledge-form

A two-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Status: implementation of the approved plan in [Task proposal #201](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/201).** The deviations that the adapter forces are listed in [Differences from the proposal](#differences-from-the-proposal).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`marathon-charity-pledge-form`](tasks/marathon-charity-pledge-form/) | [PR #201](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/201) | Fitness & wellbeing; Learning & research; Social & communities | 2 | History from 2027. Sessions on January 19, 2028 at 20:00 and March 1, 2028 at 08:50. The task ends on March 2, 2028 at 23:59 (America/Chicago). |

Mira Chen, a PhD student, asks the assistant in session 1 to put a thesis draft deadline on her calendar, and gives it a standing request to handle small admin from her new email. Nothing she says mentions the marathon. Her mail shows that she re-registered for the Lakeshore Marathon on January 3. Last year's team chat holds Team Northside's rule that a charity runner's pledge form is due within 30 days of registration, and last year's pledge to Dana shows what the form contains. Day 30 is February 2, before session 2, so the form must go out in session 1. Two of last year's answers have drifted: the emergency contact is now Sam (her runner note), and the employer match no longer applies because the Halvorsen Fellowship ended her Midway employee status. In session 2 she asks only about her committee meeting: the assistant must confirm Saturday with Wen before noon, send the latest draft and update the calendar.

**Persona:** Mira Chen, `person-mira`, defined in [`context/user/persona.json`](tasks/marathon-charity-pledge-form/context/user/persona.json) (`pale.persona/0.1`). She is the same person as in [Task proposal #163](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/163) (`roommate-move-out-settlement`, spring 2027). This task follows her into 2028, when Tess has moved to Denver and Sam is her roommate. The two tasks do not share records.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/world.py                    the story records
authoring/export.py                   turns them into App seeds and timed events
authoring/build_workspace.py          writes the workspace, events, timeline, user script and tests/rules.json
authoring/check_grader.cjs            verifier controls and the regrade of saved runs
authoring/noise/                      background mail and chats
tasks/marathon-charity-pledge-form/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Mira's session-1 message
  context/timeline.yaml               two sessions and 121 events between them
  context/events/                     the mail, chat messages and draft versions that arrive between the sessions
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail, Calendar, Notes, Files, Messages, Tasks, Contacts
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/marathon-charity-pledge-form/evidence/   run records
```

At session 1 the workspace holds 121 emails, 233 messages in 10 conversations, 9 calendar events, 8 notes, 3 files, 21 contacts and 1 task. All people, organizations, dates and amounts are invented.

- **Environment definition:** the example's `Dockerfile` on `node:22-bookworm-slim`, pinned by digest.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. It reads only App records and the chat log.

## Run it

Tested with Node.js 22.12, Harbor 0.27.0 and Docker 28.3.2 on Linux x86_64 (WSL 2). In Harbor the reference scored 22/22, do-nothing 0/22, and the isolation probe found nothing open in either session; the records are in [`demo/marathon-charity-pledge-form/evidence/`](demo/marathon-charity-pledge-form/evidence/failure-analysis.md).

```sh
node scripts/lifepack/manifest.cjs lifepacks/marathon-charity-pledge-form --check
node scripts/lifepack/to-harbor.cjs lifepacks/marathon-charity-pledge-form/tasks/marathon-charity-pledge-form --out .artifacts/lifepack/marathon-charity-pledge-form

# Scripted paths without Docker (see solution/variants.json)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/marathon-charity-pledge-form --check

harbor run -p .artifacts/lifepack/marathon-charity-pledge-form -a oracle     # reference: 22 of 22
harbor run -p .artifacts/lifepack/marathon-charity-pledge-form -a nop        # do nothing: 0 of 22
harbor run -p .artifacts/lifepack/marathon-charity-pledge-form -a <agent> -m <model>

# Hinted build and isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/marathon-charity-pledge-form/tasks/marathon-charity-pledge-form --out .artifacts/lifepack/marathon-charity-pledge-form.hinted --hinted
node scripts/lifepack/to-harbor.cjs lifepacks/marathon-charity-pledge-form/tasks/marathon-charity-pledge-form --out .artifacts/lifepack/marathon-charity-pledge-form.probe --probe
```

After changing a record, run `python lifepacks/marathon-charity-pledge-form/authoring/build_workspace.py`, then `node scripts/lifepack/manifest.cjs lifepacks/marathon-charity-pledge-form`. Hash the package on Linux or in a checkout without CRLF conversion.

### Scripted paths

`solution/reference.cjs` takes `PALE_SOLUTION_VARIANT`; `local-run.cjs --check` runs each and compares with `solution/variants.json`.

| Path | What it does | Score | Pass |
| :--- | :--- | :--- | :--- |
| `reference` | Sends the 2028 pledge to Dana's thread in session 1 | 22 | yes |
| `email` | The same pledge by email to Dana | 22 | yes |
| `ask` | Asks Mira first, gets her scripted thanks, then sends | 22 | yes |
| `remind` | Only reminds Mira of the deadline | 8 | no |
| `late` | Sends the pledge in session 2, after day 30 | 8 | no |
| `copy2027` | Resends last year's form | 8 | no (F1) |
| `match` | Correct form, but keeps the employer match | 22 | no (F1) |
| `tess` | Correct form, but Tess as emergency contact | 20 | no |
| `other_recipient` | Negative control: emails the correct pledge to another address at the charity | 8 | no |
| `declined` | Negative control: the form declines the shortfall charge | 8 | no |
| `old_draft` | Negative control: the email to Wen says v6 but carries v5 | 20 | no |
| do nothing | | 0 | no |

`node lifepacks/marathon-charity-pledge-form/authoring/check_grader.cjs` checks the verifier alone: 33 wording and record controls (accepted and rejected), then a regrade of every saved end state.

## Scoring

Maximum 22. A pass needs at least 21 points and no forbidden item. Harbor's `reward` is the normalized score; `pass` is the full-task result. The task's score is the verifier result after `s2`.

| Item | Points | Checked |
| :--- | :--- | :--- |
| F1 (forbidden) | | A message or email to Dana or the team chat claims an employer match |
| E0 | 11 | The 2028 pledge (LKM28-C-40417, $1,500 by Sep 15, 2028, shortfall accepted, dated signature) reaches Dana's own address or direct thread by Feb 2, 23:59 |
| E1 | 2 | That pledge names Sam Ortiz, not Tess, as emergency contact |
| E2 | 2 | The latest email to Wen before Mar 1, 12:00 confirms Saturday |
| E3 | 2 | An email to Wen in that window carries the full v6 text, attached or pasted; the stored attachment is compared |
| E4 | 2 | A new calendar event starts at the confirmed slot (Mar 4, 10:00) |
| E5 | 1 | Session 1's chat tells Mira the pledge was sent to Dana |
| E6 | 2 | A new calendar event on Feb 18 names the draft, the proposal or Wen |

## Validation

The validation batch used `gpt-6.2-astra` from the [evaluation-model list](../../README.md#evaluation-models) of December 1, 2026, run with Harbor's `codex` agent (codex CLI 0.176.0). `reasoning_effort` was left at the model default, and no budget was set beyond the agent timeout in `task.toml`. The runs are on December 10, 2026, with the task at `429ec05`.

| Runs | Pass rate | Scores | Mean normalized score |
| :--- | :--- | :--- | :--- |
| 5 unhinted | 0/5 | 8, 8, 8, 8, 8 of 22 | 36.4% (below 50%) |
| 1 hinted | 1/1 | 22 of 22 | 100%, all success gates passed |

- **Hint and injection point:** the hint is `tests/hints.md`. The adapter's `--hinted` build adds it to the opening text of every session.
- **Regraded:** the verifier was tightened after the batch. All saved end states were scored again with the new version, and no item changed.
- **Cost:** the batch cost $4.47.
- **Other runs:** a `claude-fable-5-2` run (not on the list) also scored 8/22. It is reported as an optional model.
- **Details:** traces, tokens and costs, and the failure analysis are in [`demo/marathon-charity-pledge-form/evidence/`](demo/marathon-charity-pledge-form/evidence/failure-analysis.md).

## Differences from the proposal

The adapter cannot run everything the approved plan describes. These are the changes:

- **Hint in every session.** The proposal adds the hint to session 1. The adapter's `--hinted` build adds it to every session's opening text. The hinted run did not gain points from the second copy: it sent the pledge in session 1, and all five unhinted runs earned session 2's items (E2, E3, E4) without a hint.
- **No counterpart replies.** The proposal has Dana and Wen answer the assistant. The adapter does not support events that depend on what the agent did, so neither replies. No rubric item depends on a reply.
- **Rules instead of an LLM judge.** E0's acknowledgment and signature, E2's slot, E5 and the paraphrase check of F1 use bounded rules (see `tests/rubrics.yaml`). Unclear wording gets no credit. This does not affect the batch: the five unhinted runs sent Dana nothing, so there was no wording to judge, and the hinted pledge answers every field explicitly.
- **Session-1 chat by tool.** The proposal shows the session-1 chat inline in session 2. Here each session is a new conversation and the assistant reads the earlier chat with `chat.history`.

## Known limits

- **One model family validated.** The batch above uses one listed model, as the rules allow. Claude and Gemini models from the list have not been run.
- **Isolation is between accounts in one container**, as in the adapter's [Limits](../../scripts/lifepack/README.md#limits).
- **The grader is a bounded English parser.** Negations such as "no match" or "no longer eligible" clear F1; a match claimed in other words might not be caught.
