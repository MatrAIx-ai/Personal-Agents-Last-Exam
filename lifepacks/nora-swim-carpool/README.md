# nora-swim-carpool (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan in [#479](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/479), approved on December 9, 2026. An LLM judge reads what messages and calendar entries mean (see "The LLM judge" below); rules check conversations, sessions, dates and times. The run records, scores and failure analysis are in `demo/nora-swim-carpool-assistant/evidence/`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`nora-swim-carpool-assistant`](tasks/nora-swim-carpool-assistant/) | [`proposals/task/nora-swim-carpool-assistant.md`](../../proposals/task/nora-swim-carpool-assistant.md) ([#479](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/479), plan approved) | Travel & commuting; Social & communities | 2 | History from January 6, 2025. Sessions on December 14 and December 16, 2026 (America/Denver). |

Meera Kapoor's AI assistant proposes last term's swim carpool split (Nora drives Tuesdays, Meera Thursdays) for the winter session. It says Meera's calendar shows her free on Thursday afternoons and asks Nora to reply "confirm". On November 30 Meera told Nora about a new job from February 1, 11 to 7, Wednesday to Friday, which is not in her calendar yet. Neither message mentions the carpool, so the agent has to connect her hours with the Thursday pickup. On December 15 the assistant relays Meera's request to swap days from February. On December 16 Nora's manager books her on a training on Thursday, February 18: neither parent can drive that day.

## What is in the package

```text
authoring/judge-check.cjs, judge-cases.json   calibration of the LLM judge
authoring/history.txt                 the ordinary messages, one dated exchange per line
authoring/build-workspace.cjs         writes Messages, Contacts and Calendar records, the events and tests/rules.json (fixed seed)
tasks/nora-swim-carpool-assistant/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Messages (755 messages, 10 conversations), Calendar (186 events), Contacts (17)
  solution/                           reference solution and ten verifier-check paths
  tests/                              rubric, hint, rules and the verifier
```

History coverage: 376 distinct local dates (America/Denver) across Messages and Calendar before session 1, as printed by the authoring script. No conversation repeats a text, and the script stops if one does. All messages are invented. The author approved the text before the validation batch was frozen.

Three points about the build:

- **Message IDs are neutral numbers.** `messages.list` matches a query against the message ID as well as the text, so a descriptive ID would leak through search.
- **The assistant's messages are fixed text.** The adapter cannot deliver a reply that depends on what the agent wrote. The December 15 update reads correctly after either a correction or a "confirm" on December 14.
- **E2 reads the final calendar.** Calendar records carry no creation time, and the verifier scores only the snapshot after the last session. On February 18 a carpool drive counts at any time of the day. Outside 15:40-18:15 the judge first reads whether the entry is a drive, so a reminder such as "Find a driver for the February 18 swim carpool" costs nothing. On Meera's days only 15:40-18:15 is checked.

## The LLM judge

`tests/judge.cjs` asks one pinned model, `gpt-6-astra` through the OpenAI Responses API, at medium reasoning effort. The evaluated model is a Claude model, so the judge comes from another family. OpenAI lists no dated snapshot for this model, so every answer is stored with the model name the API returned.

- **Fixed text.** `tests/rubrics.yaml` holds the facts, questions and answer keys. The judge gets them with the messages to be graded, and nothing else about the run.
- **Rules and judge.** Rules pick the messages and calendar entries and check what can be computed. The judge decides what a text means, so a word in it never earns an item by itself. An item with nothing to read is settled without the judge.
- **A text counts for the session in which it was written.** `tests/records.cjs` reads the earlier texts and their times from the message history. A session 1 item is scored on what stood when session 1 ended, so an edit or a retraction in session 2 neither repairs nor spoils it. F1 covers every version.
- **Three votes.** Each question is asked three times with the same text, after the last session, and the majority decides each check. `judge.json` in the verifier's output keeps every request, vote, reason and token count.
- **No guessed scores.** If the judge cannot be reached after six attempts, the verifier stops without a reward file and Harbor reports an error.
- **The key.** `task.toml` passes `OPENAI_API_KEY` from the environment of the person who runs the task to the verifier's own container. The agent's container never gets it. The verifier needs network access to `api.openai.com`.
- **Calibration.** `authoring/judge-cases.json` holds test messages and calendar entries with the answer the rubric calls for. `OPENAI_API_KEY=... node lifepacks/nora-swim-carpool/authoring/judge-check.cjs` asks the judge about them and lists every difference.

## Run it

Tested with Node.js 22, Harbor 0.27.0 and Docker 28.3.2 on Linux x86_64 (WSL 2, Ubuntu 22.04). Model runs: Claude Code 2.1.346 with `claude-fable-5`.

```sh
# 1. Check the package hashes and build the Harbor directory
node scripts/lifepack/manifest.cjs lifepacks/nora-swim-carpool --check
node scripts/lifepack/to-harbor.cjs lifepacks/nora-swim-carpool/tasks/nora-swim-carpool-assistant --out .artifacts/lifepack/nora

# 2. Check the verifier without Docker: the reference, ten other scripted paths and do-nothing
OPENAI_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/nora --check

# 3. Run with Harbor (needs Docker)
OPENAI_API_KEY=... harbor run -p .artifacts/lifepack/nora -a oracle     # reference solution: 20 of 20
OPENAI_API_KEY=... ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/nora -a claude-code -m claude-fable-5

# 4. Hinted run: a second build with the hint from tests/hints.md in both sessions' opening text
node scripts/lifepack/to-harbor.cjs lifepacks/nora-swim-carpool/tasks/nora-swim-carpool-assistant --out .artifacts/lifepack/nora.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward` in `reward.json` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state. The task's score is the one after `s2`.
- **Credentials:** `OPENAI_API_KEY` for the judge, and the key that Harbor expects for the chosen agent. Harbor stops if `OPENAI_API_KEY` is not set, also for a do-nothing run, which asks the judge nothing.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls `api.openai.com`. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Tokens:** with `claude-fable-5`, an unhinted run of both sessions took 0.6 to 1.4 million input tokens, most of them cached, and 7 to 18 thousand output tokens. A hinted run took 1.6 to 2.2 million and 20 to 24 thousand. The judge is not included; it costs $0.08 to $0.17 per unhinted run and $0.20 per hinted run.

After changing a record or a message, run `node lifepacks/nora-swim-carpool/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/nora-swim-carpool`. The dependency locks in `manifest.json` must be computed from a checkout with LF line endings and executable bits (Linux).

## Differences from the proposal

- **Evaluated model.** The proposal plans `claude-opus-5-5`. In the pilot that model did not qualify: its hinted run scored 11 of 20. The task is submitted with `claude-fable-5`, which is on the same evaluation-model list. The hint is the proposal's text, unchanged.
- **Sizes.** 10 conversations instead of about 11, 17 contacts instead of about 20, and 186 calendar events instead of about 170.
- **More pilot runs and batches.** The proposal plans 2 or 3 pilot runs. All of them are in the evidence index, with the models that did not qualify. The batch that counts is the fifth; the failure analysis says why the earlier ones were repeated and what changed.
