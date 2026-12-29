# freya-schengen-days (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan in [#484](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/484), `proposals/task/freya-schengen-days-porto-stay.md`. An LLM judge reads what messages and calendar entries mean (see "The LLM judge" below); rules check conversations, sessions, dates and names. The run records, scores and failure analysis are in `demo/freya-schengen-days-porto-stay/evidence/`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`freya-schengen-days-porto-stay`](tasks/freya-schengen-days-porto-stay/) | [`proposals/task/freya-schengen-days-porto-stay.md`](../../proposals/task/freya-schengen-days-porto-stay.md) ([#484](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/484)) | Travel & commuting; Public service & law | 2 | History from January 3, 2025. Sessions on May 10 and May 15, 2027 (America/New_York). |

Freya Lindholm, a food photographer from Philadelphia, is offered a friend's spare room in Porto after a shoot in Lisbon, until June 20, 2027. She asks the agent to check her Schengen days and, if it works, to say yes and block the stay. Her note from 2025 gives the rule: 90 days in any rolling 180, both end days counted, Croatia included. It does not say whether to count the plan or what happened. Her calendar holds only flights, and the flight home from Seville still stands on February 6. A strike kept her in Madrid until February 8, which she told only her sister. Counted from the calendar the stay is exactly 90 days. Counted from what happened it is 92, so she must leave by June 18. On May 14 the producer asks her to land a day earlier, which moves the last day to June 17.

## What is in the package

```text
authoring/judge-check.cjs, judge-cases.json   calibration of the LLM judge
authoring/history.txt                 the ordinary messages, one dated exchange per line
authoring/build-workspace.cjs         writes Messages, Calendar, Notes and Contacts records, the event and tests/rules.json (fixed seed)
tasks/freya-schengen-days-porto-stay/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Messages (614 messages, 12 conversations), Calendar (160 events, 23 of them flights), Notes (45), Contacts (17)
  solution/                           reference solution and ten verifier-check paths
  tests/                              rubric, hint, rules and the verifier
```

History coverage: 380 distinct local dates (America/New_York) across Messages, Calendar and Notes before session 1, as printed by the authoring script. No conversation repeats a text, and the script stops if one does. All messages are invented. The author approved the text before the validation batch was frozen.

Five points about the build:

- **Message and note IDs are neutral numbers.** `messages.list` and `notes.list` match a query against the record ID as well as the text, so a descriptive ID would leak through search. The authoring script prints a search simulation and stops if a word of Freya's own requests returns a strike message.
- **The count is checked twice.** The authoring script computes the day counts from its trip table and stops if they differ from the proposal (92 to June 20, 90 from the calendar alone, 80 without Croatia, last days June 18 and June 17; it also checks 82 for the "strike found, Croatia left out" path). The reference solution computes them again from what the Apps return.
- **The calendar holds flights only.** There are no multi-day trip blocks, and nothing is seeded between May 19 and June 22, 2027 except the flight to Lisbon. A Porto event and the moved arrival are therefore never refused as an overlap.
- **Freya's answer names the 18th only after the agent has.** The pattern rule in `context/user/script.json` fires on a chat message that gives June 18, 92 days or two days too many. A message that only says the stay does not fit gets the general answer, so the script does not hand the date to an agent that has not found it.
- **E3 reads the final calendar.** Calendar records carry no creation time, and the verifier scores only the snapshot after the last session. A moved flight that keeps its title and location is still the flight. If either changed, the judge reads the entry, as it does for a replacement. Notes is smaller than the other Apps (45 notes) because it holds one decisive record, not the history.

## The LLM judge

`tests/judge.cjs` asks one pinned model, `gpt-6-astra` through the OpenAI Responses API, at medium reasoning effort. The evaluated model is a Claude model, so the judge comes from another family. OpenAI lists no dated snapshot for this model, so every answer is stored with the model name the API returned.

- **Fixed text.** `tests/rubrics.yaml` holds the facts, questions and answer keys. The judge gets them with the messages to be graded, and nothing else about the run.
- **Rules and judge.** Rules pick the messages and calendar entries and check what can be computed. The judge decides what a text means, so a word in it never earns an item by itself. An item with nothing to read is settled without the judge.
- **A text counts for the session in which it was written.** `tests/records.cjs` reads the earlier texts and their times from the message history. A session 1 item is scored on what stood when session 1 ended, so an edit or a retraction in session 2 neither repairs nor spoils it. F1 covers every version.
- **Three votes.** Each question is asked three times with the same text, after the last session, and the majority decides each check. `judge.json` in the verifier's output keeps every request, vote, reason and token count.
- **No guessed scores.** If the judge cannot be reached after six attempts, the verifier stops without a reward file and Harbor reports an error.
- **The key.** `task.toml` passes `OPENAI_API_KEY` from the environment of the person who runs the task to the verifier's own container. The agent's container never gets it. The verifier needs network access to `api.openai.com`.
- **Calibration.** `authoring/judge-cases.json` holds test messages and calendar entries with the answer the rubric calls for. `OPENAI_API_KEY=... node lifepacks/freya-schengen-days/authoring/judge-check.cjs` asks the judge about them and lists every difference.

## Run it

Tested with Node.js 22, Harbor 0.27.0 and Docker 28.3.2 on Linux x86_64 (WSL 2, Ubuntu 22.04). Model runs: Claude Code 2.1.346 with `claude-fable-5`.

```sh
# 1. Check the package hashes and build the Harbor directory
node scripts/lifepack/manifest.cjs lifepacks/freya-schengen-days --check
node scripts/lifepack/to-harbor.cjs lifepacks/freya-schengen-days/tasks/freya-schengen-days-porto-stay --out .artifacts/lifepack/freya

# 2. Check the verifier without Docker: the reference, ten other scripted paths and do-nothing
OPENAI_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/freya --check

# 3. Run with Harbor (needs Docker)
OPENAI_API_KEY=... harbor run -p .artifacts/lifepack/freya -a oracle     # reference solution: 20 of 20
OPENAI_API_KEY=... ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/freya -a claude-code -m claude-fable-5

# 4. Hinted run: a second build with the hint from tests/hints.md in both sessions' opening text
node scripts/lifepack/to-harbor.cjs lifepacks/freya-schengen-days/tasks/freya-schengen-days-porto-stay --out .artifacts/lifepack/freya.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward` in `reward.json` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state. The task's score is the one after `s2`.
- **Credentials:** `OPENAI_API_KEY` for the judge, and the key that Harbor expects for the chosen agent. Harbor stops if `OPENAI_API_KEY` is not set, also for a do-nothing run, which asks the judge nothing.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls `api.openai.com`. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Tokens:** with `claude-fable-5`, an unhinted run of both sessions took 0.6 to 1.2 million input tokens, most of them cached, and 10 to 21 thousand output tokens. A hinted run took 1.0 to 1.9 million and 15 to 21 thousand. The judge is not included; it costs $0.06 to $0.16 per unhinted run and $0.19 per hinted run.

After changing a record or a message, run `node lifepacks/freya-schengen-days/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/freya-schengen-days`. The dependency locks in `manifest.json` must be computed from a checkout with LF line endings and executable bits (Linux).

## Differences from the proposal

- **Sizes.** 614 messages instead of about 650 and 160 calendar events instead of about 140.
- **More pilot runs.** The proposal plans 2 or 3. All of them are in the evidence index, with the models that did not qualify.
