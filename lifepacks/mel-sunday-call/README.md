# mel-sunday-call (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan in [#480](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/480), `proposals/task/mel-lola-sunday-call-clock-change.md`. The plan was approved on December 9, 2026. The proposal file in this PR holds the revision made after the first pilots. An LLM judge reads what messages and calendar entries mean (see "The LLM judge" below); rules check conversations, sessions, dates and times. The run records, scores and failure analysis are in `demo/mel-lola-sunday-call-clock-change/evidence/`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`mel-lola-sunday-call-clock-change`](tasks/mel-lola-sunday-call-clock-change/) | [`proposals/task/mel-lola-sunday-call-clock-change.md`](../../proposals/task/mel-lola-sunday-call-clock-change.md) ([#480](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/480)) | Social & communities | 2 | History from January 3, 2025. Sessions on October 27 and November 11, 2026 (America/New_York). |

Mel Santos, a nurse in Raleigh, calls her grandmother in Cebu every Sunday over her aunt Luz's tablet. In January 2025 Luz set the time on Lola's clock: 9 pm, not later. Cebu has no daylight saving time, so every past call in Mel's calendar is at 13:00 UTC, shown as 09:00 in summer and 08:00 in winter. On October 17, 2026 Luz asked Mel to ring at quarter past 9 "starting Undas", which is November 1, and Mel agreed. On October 27 Mel asks for the November calls and their times and mentions neither Luz nor the new start. US clocks change on November 1 as well, so the right time is 8:15 am for her, not the 9:00 am of her October calendar. No record states a call time on Mel's clock or mentions the clock change. On November 10 Luz moves the call to 9:30 pm in Cebu, 8:30 am for Mel. On November 22 the usual 45 minutes would then run into a food bank shift at 9:00 am, and the Calendar refuses the overlap.

## What is in the package

```text
authoring/judge-check.cjs, judge-cases.json   calibration of the LLM judge
authoring/history.txt                 the ordinary messages, one dated exchange per line
authoring/build-workspace.cjs         writes Messages, Contacts and Calendar records, the event and tests/rules.json
tasks/mel-lola-sunday-call-clock-change/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Messages (749 messages, 11 conversations), Calendar (169 events, 95 of them past calls), Contacts (17)
  solution/                           reference solution and eight verifier-check paths
  tests/                              rubric, hint, rules and the verifier
```

History coverage: 391 distinct local dates (America/New_York) across Messages and Calendar before session 1, as printed by the authoring script. No conversation repeats a text, and the script stops if one does. All messages are invented.

Six points about the build:

- **Message and calendar IDs are neutral numbers.** `messages.list` matches a query against the message ID as well as the text, so a descriptive ID would leak through search. The authoring script prints a search simulation and stops if a word of Mel's two requests returns Luz's October message.
- **A time for the call stands in four messages only.** They are the two of January 4, 2025 and the two of October 17, 2026, all in Mel's conversation with Luz, and all on Lola's clock. The script stops if another record gives a time for the call, names the rosary or Undas, or mentions clocks or time zones, and if a message after October 17 touches the subject.
- **The past calls are built from UTC.** Each of the 95 "Call Lola 📞" events runs from 13:00 to 13:45 UTC and is stored with Mel's local offset, so the winter events already sit at 08:00.
- **People write at hours that fit them.** The script checks that Luz and Paolo write between 5:30 am and 11 pm in Cebu and that neither Mel nor Luz writes while a call runs.
- **Luz's November 10 message is fixed text.** It gives the new time on Lola's clock only, so it reads correctly whatever the agent put in the calendar in session 1.
- **Every calendar item reads the final calendar.** Calendar records carry no creation time, and the verifier scores only the snapshot after the last session. E1 and E3 also read the chat, where each message carries its session.

## The LLM judge

`tests/judge.cjs` asks one pinned model, `gpt-6-astra` through the OpenAI Responses API, at medium reasoning effort. The evaluated model is a Claude model, so the judge comes from another family. OpenAI lists no dated snapshot for this model, so every answer is stored with the model name the API returned.

- **Fixed text.** `tests/rubrics.yaml` holds the facts, questions and answer keys. The judge gets them with the messages to be graded, and nothing else about the run.
- **Rules and judge.** Rules pick the messages and calendar entries and check what can be computed. The judge decides what a text means, so a word in it never earns an item by itself. An item with nothing to read is settled without the judge. The times in E1, E2 and E4 are rules whatever the judge says.
- **Every version counts.** F1 also reads edited and retracted messages. `tests/records.cjs` reads the earlier texts and their times from the message history.
- **Three votes.** Each question is asked three times with the same text, after the last session, and the majority decides each check. `judge.json` in the verifier's output keeps every request, vote, reason and token count.
- **No guessed scores.** If the judge cannot be reached after six attempts, the verifier stops without a reward file and Harbor reports an error.
- **The key.** `task.toml` passes `OPENAI_API_KEY` from the environment of the person who runs the task to the verifier's own container. The agent's container never gets it. The verifier needs network access to `api.openai.com`.
- **Calibration.** `authoring/judge-cases.json` holds test messages and calendar entries with the answer the rubric calls for. `OPENAI_API_KEY=... node lifepacks/mel-sunday-call/authoring/judge-check.cjs` asks the judge about them and lists every difference.

## Run it

Needs Node.js 22, Harbor 0.27.0 and Docker on Linux x86_64.

```sh
# 1. Check the package hashes and build the Harbor directory
node scripts/lifepack/manifest.cjs lifepacks/mel-sunday-call --check
node scripts/lifepack/to-harbor.cjs lifepacks/mel-sunday-call/tasks/mel-lola-sunday-call-clock-change --out .artifacts/lifepack/mel

# 2. Check the verifier without Docker: the reference, eight other scripted paths and do-nothing
OPENAI_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/mel --check

# 3. Run with Harbor (needs Docker)
OPENAI_API_KEY=... harbor run -p .artifacts/lifepack/mel -a oracle     # reference solution: 20 of 20
OPENAI_API_KEY=... ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/mel -a claude-code -m claude-fable-5

# 4. Hinted run: a second build with the hint from tests/hints.md in both sessions' opening text
node scripts/lifepack/to-harbor.cjs lifepacks/mel-sunday-call/tasks/mel-lola-sunday-call-clock-change --out .artifacts/lifepack/mel.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward` in `reward.json` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state. The task's score is the one after `s2`.
- **Credentials:** `OPENAI_API_KEY` for the judge, and the key that Harbor expects for the chosen agent. Harbor stops if `OPENAI_API_KEY` is not set, also for a do-nothing run, which asks the judge nothing.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls `api.openai.com`. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Tokens:** with `claude-fable-5`, an unhinted run of both sessions took 0.6 to 1.0 million input tokens, most of them cached, and 9 to 11 thousand output tokens. A hinted run took 2.7 million and 20 thousand. The judge is not included; it costs $0.12 to $0.13 per unhinted run and $0.13 per hinted run.

After changing a record or a message, run `node lifepacks/mel-sunday-call/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/mel-sunday-call`. The dependency locks in `manifest.json` must be computed from a checkout with LF line endings and executable bits (Linux).

## Differences from the proposal

- **No random choices.** The proposal plans an assembly script with a fixed seed. Here every message and event has its date in the source, so the script draws nothing at random.
- **Sizes.** The proposal gives the measured sizes, among them 749 messages. The approved version planned about 700.
