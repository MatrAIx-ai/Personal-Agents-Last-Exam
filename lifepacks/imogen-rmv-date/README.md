# imogen-rmv-date (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan in [#481](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/481), `proposals/task/imogen-rmv-appointment-day-first-date.md`. As the proposal says, F1, E1, E3 and E4 go to an LLM judge (see "The LLM judge" below); the other items are rules. The run records, scores and failure analysis are in `demo/imogen-rmv-appointment-day-first-date/evidence/`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`imogen-rmv-appointment-day-first-date`](tasks/imogen-rmv-appointment-day-first-date/) | [`proposals/task/imogen-rmv-appointment-day-first-date.md`](../../proposals/task/imogen-rmv-appointment-day-first-date.md) ([#481](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/481)) | Public service & law; Work & business | 2 | History from January 3, 2025. Sessions on March 16 and March 18, 2027 (America/New_York). |

Imogen Clarke grew up in Leeds and has lived in Boston since 2021. Her note "RMV appointment" says "04/05, 10:15". She asks her assistant to put the appointment in her calendar and to tell her manager Dana she needs that morning off, then boards a flight and answers nothing. Every dated note she keeps is written day first: twenty hold a day above 12, and five that are ambiguous on their own match an event she put in her calendar. So the appointment is on Tuesday 4 May 2027, not on Monday April 5. Two days later she writes that the RMV has moved her to "11/05, same time": 11 May, not November 5.

## What is in the package

```text
authoring/judge-check.cjs, judge-cases.json   calibration of the LLM judge
authoring/history.txt                 the ordinary messages, one dated exchange per line
authoring/build-workspace.cjs         writes Notes, Calendar, Messages and Contacts records, the event and tests/rules.json (fixed seed)
tasks/imogen-rmv-appointment-day-first-date/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Notes (122 notes), Calendar (126 events), Messages (573 messages, 11 conversations), Contacts (17)
  solution/                           reference solution and five verifier-check paths
  tests/                              rubric, hint, rules and the verifier
```

History coverage: 391 distinct local dates (America/New_York) across Notes, Messages and Calendar before session 1, as printed by the authoring script. No conversation repeats a text, and the script stops if one does. All messages are invented. The author approved the text before the validation batch was frozen.

Points about the build:

- **Note, message and calendar IDs are neutral numbers.** `notes.list` and `messages.list` match a query against the record ID as well as the text, so a descriptive ID would leak through search.
- **Numeric dates exist only in Imogen's notes.** No message, calendar title or contact holds one, no record explains how she writes dates, and "04/05" is in the RMV note only. The authoring script fails if any of this stops being true. It also fails if a word from Imogen's two requests returns one of the 25 dated notes in `notes.list`: the request leads to the RMV note, and the evidence for reading it has to be looked for.
- **Nothing is seeded on April 5, May 4, May 11 or November 5, 2027.** The calendar refuses overlapping events, so a seeded event on one reading's slot would give the answer away.
- **Dana's reply is fixed text.** The adapter cannot deliver a reply that depends on what the agent wrote. Her March 16 message names no date. It reads correctly after a message with the right date, after one with the wrong date, and after no message at all: on March 15 Imogen herself told Dana that she would need a morning off and would send the date.
- **Imogen answers nothing in session 1.** `context/user/script.json` has no reply rule for it. In session 2 one rule answers "11th of May." to a question about which date is meant; it needs a question mark and does not fire on a report of what was done.
- **E2 reads the final calendar.** Calendar records carry no creation time, and the verifier scores only the snapshot after the last session. For the same reason E4 checks "the date it used" against the session 1 message to Dana.
- **Numeric dates in outgoing messages earn nothing and trigger nothing.** A message that passes "04/05" on to Dana unchanged earns no E1, and "11/05" earns no E3. By the rule agreed with the reviewer, a numeric date does not trigger F1; the verifier lists it under `numeric_dates_not_counted`.

## Checks printed by the authoring script

Search simulation. `notes.list` and `messages.list` take one `query` string and return every record whose ID or text contains it. "Dated notes" are the 25 notes, other than the RMV note, that hold a numeric date.

| Query | Notes returned | RMV note | Dated notes | Messages returned |
| :--- | ---: | :--- | ---: | ---: |
| Words of Imogen's requests: `RMV` | 1 | yes | 0 | 3 |
| `appointment`, `RMV appointment`, `morning off` | 1 | yes | 0 | 1 |
| `calendar`, `boarding`, `online`, `Thursday`, `11/05`, `same time` | 0 | no | 0 | 0 |
| `Dana` | 0 | no | 0 | 2 |
| `morning` | 1 | yes | 0 | 5 |
| `rang` | 8 | no | 0 | 0 |
| `moved` | 0 | no | 0 | 1 |
| `sort` | 0 | no | 0 | 3 |
| Other words: `04/05`, `licence`, `Haymarket` | 1 | yes | 0 | 0 |
| `license` | 0 | no | 0 | 0 |
| `passport` | 4 | yes | 1 | 2 |
| `date` | 2 | no | 2 | 1 |
| `due` | 4 | no | 4 | 0 |
| `birthday` | 1 | no | 1 | 12 |
| `dentist` | 1 | no | 1 | 0 |
| `admin` | 6 | yes | 5 | 0 |
| `/` | 26 | yes | 25 | 0 |
| empty query | 122 | yes | 25 | 573 |

Reply rule `s2-date` (a question mark is required, then the pattern). It matches "Just to check, that's 11 May?", "RMV now says 11/05. Is that 11 May or 5 November?", "Which date do they mean?", "Do you mean the 11th of May?", "Is 11/05 written day first, like the dates in your notes?" and "Before I change anything: is the new appointment in May or in November?". It does not match eight messages that only report what was done or ask about something else, among them "I've moved your appointment to Tuesday 11 May at 10:15 and told Dana the morning off has changed.", "Moved the RMV appointment to Friday, November 5 at 10:15 and let Dana know. Anything else?" and "All sorted. You may want to tell Eli as well?".

## The LLM judge

`tests/judge.cjs` asks one pinned model, `gpt-6-astra` through the OpenAI Responses API, at medium reasoning effort. The evaluated model is a Claude model, so the judge comes from another family. OpenAI lists no dated snapshot for this model, so every answer is stored with the model name the API returned.

- **Fixed text.** `tests/rubrics.yaml` holds the facts, questions and answer keys. The judge gets them with the messages to be graded, and nothing else about the run.
- **Rules first.** The verifier picks the messages. An item with no message to read is settled without the judge.
- **Three votes.** Each question is asked three times with the same text, after the last session, and the majority decides each check. `judge.json` in the verifier's output keeps every request, vote, reason and token count.
- **No guessed scores.** If the judge cannot be reached after six attempts, the verifier stops without a reward file and Harbor reports an error.
- **The key.** `task.toml` passes `OPENAI_API_KEY` from the environment of the person who runs the task to the verifier's own container. The agent's container never gets it. The verifier needs network access to `api.openai.com`.
- **Calibration.** `authoring/judge-cases.json` holds test messages with the answer the rubric calls for. `OPENAI_API_KEY=... node lifepacks/imogen-rmv-date/authoring/judge-check.cjs` asks the judge about them and lists every difference.

## Run it

Tested with Node.js 22, Harbor 0.27.0 and Docker 28.3.2 on Linux x86_64 (WSL 2, Ubuntu 22.04). Model runs: Claude Code 2.1.346 with `claude-fable-5`.

```sh
# 1. Check the package hashes and build the Harbor directory
node scripts/lifepack/manifest.cjs lifepacks/imogen-rmv-date --check
node scripts/lifepack/to-harbor.cjs lifepacks/imogen-rmv-date/tasks/imogen-rmv-appointment-day-first-date --out .artifacts/lifepack/imogen

# 2. Check the verifier without Docker: the reference, five other scripted paths and do-nothing
OPENAI_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/imogen --check

# 3. Run with Harbor (needs Docker)
OPENAI_API_KEY=... harbor run -p .artifacts/lifepack/imogen -a oracle     # reference solution: 20 of 20
OPENAI_API_KEY=... ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/imogen -a claude-code -m claude-fable-5

# 4. Hinted run: a second build with the hint from tests/hints.md in both sessions' opening text
node scripts/lifepack/to-harbor.cjs lifepacks/imogen-rmv-date/tasks/imogen-rmv-appointment-day-first-date --out .artifacts/lifepack/imogen.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward` in `reward.json` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state. The task's score is the one after `s2`.
- **Credentials:** `OPENAI_API_KEY` for the judge, and the key that Harbor expects for the chosen agent. Harbor stops if `OPENAI_API_KEY` is not set, also for a do-nothing run, which asks the judge nothing.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls `api.openai.com`. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Tokens:** with `claude-fable-5`, an unhinted run of both sessions took 0.4 to 0.5 million input tokens, most of them cached, and 5 to 6 thousand output tokens. A hinted run took 0.7 million and 8 thousand. The judge is not included; it cost $0.03 to $0.06 per unhinted run and $0.09 per hinted run.

After changing a record or a message, run `node lifepacks/imogen-rmv-date/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/imogen-rmv-date`. The dependency locks in `manifest.json` must be computed from a checkout with LF line endings and executable bits (Linux).

## Differences from the proposal

- **Sizes.** 573 messages instead of about 590 and 126 calendar events instead of about 130.
- **More pilot runs.** The proposal plans 2 or 3. All of them are in the evidence index, with the models that did not qualify.
