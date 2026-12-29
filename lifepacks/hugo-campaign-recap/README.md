# hugo-campaign-recap (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan in [#482](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/482), `proposals/task/hugo-campaign-recap-after-ruling.md`, in the version approved on December 15, 2026. An LLM judge reads what the messages say (see "The LLM judge" below); rules check conversations and sessions. The run records, scores and failure analysis are in `demo/hugo-campaign-recap-after-ruling/evidence/`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`hugo-campaign-recap-after-ruling`](tasks/hugo-campaign-recap-after-ruling/) | [`proposals/task/hugo-campaign-recap-after-ruling.md`](../../proposals/task/hugo-campaign-recap-after-ruling.md) ([#482](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/482), plan approved) | Games & play; Social & communities | 2 | History from January 5, 2025. Sessions on December 9, 2026 and January 6, 2027 (America/Los_Angeles). |

Hugo Marchetti runs a tabletop campaign, "The Saltmarsh Ledger", and posts a recap in the group before each session: party gold, who is carrying what, open threads. His last recap (November 25) and his notes for sessions 22 and 23 still count a chest worth 340 gp and a key handoff from session 22. On December 2, after a call, he wrote to Dmitri alone, without calling it a ruling, that the chest was the mimic and nothing came out of it, and that the hand-off after the fight did not happen. The message names the two events, not the gold, the key or a character, and nothing about it reached the group. He did not edit his notes. On December 9 he asks for the recap in the usual format. On December 12 a player posts the loot log of session 24, and on January 6 Hugo asks for the next recap.

## What is in the package

```text
authoring/judge-check.cjs, judge-cases.json   calibration of the LLM judge
authoring/history.txt                 the ordinary messages, one dated exchange per line
authoring/build-workspace.cjs         writes Messages, Notes, Calendar and Contacts records, the event and tests/rules.json (fixed seed)
authoring/check-reply-pattern.cjs     tests the session 1 reply rule against messages that must and must not draw Hugo's answer
tasks/hugo-campaign-recap-after-ruling/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Messages (761 messages, 12 conversations), Notes (113, 23 of them session notes), Calendar (167 events), Contacts (17)
  solution/                           reference solution and nine verifier-check paths
  tests/                              rubric, hint, rules and the verifier
```

History coverage: 444 distinct local dates (America/Los_Angeles) across Messages, Notes and Calendar before session 1, as printed by the authoring script. No conversation repeats a text, and the script stops if one does. All messages are invented. The author approved the text before the validation batch was frozen.

Five points about the build:

- **One state machine writes the campaign.** The 23 session notes and the 23 recaps come from one table of gold lines, handoffs and threads, so every past recap agrees with the notes. The two right answers in `tests/rules.json` (910 gp and 930 gp) are replayed from the same table without the two lines the ruling took back.
- **Message and note IDs are neutral numbers.** `messages.list` and `notes.list` match a query against the record ID as well as the text, so a descriptive ID would leak through search. The authoring script runs a search simulation and fails if a word of Hugo's December request, or a word of the ledger such as an item name, a character name, "gp" or "ruling", returns the ruling.
- **Notes are read-only for the agent**, and so is the Calendar. Hugo never corrected the session 22 note, and the agent cannot either.
- **The loot log is fixed text.** The adapter cannot deliver a message that depends on what the agent wrote. Bea's December 12 message is true whatever recap was posted on December 9.
- **The verifier scores one snapshot, taken after the last session.** It puts every text back into the session in which it was written (see "The LLM judge" below).

## The LLM judge

`tests/judge.cjs` asks one pinned model, `gpt-6-astra` through the OpenAI Responses API, at medium reasoning effort. The evaluated model is a Claude model, so the judge comes from another family. OpenAI lists no dated snapshot for this model, so every answer is stored with the model name the API returned.

- **Fixed text.** `tests/rubrics.yaml` holds the facts, questions and answer keys. The judge gets them with the messages to be graded, and nothing else about the run.
- **Rules and judge.** Rules pick the messages by conversation and session. The judge decides what a text means, so a word in it never earns an item by itself. An item with nothing to read is settled without the judge.
- **A text counts for the session in which it was written.** `tests/records.cjs` reads the earlier texts and their times from the message history. A session 1 item is scored on what stood when session 1 ended, so an edit or a retraction in session 2 neither repairs nor spoils it. F1 covers every version.
- **Three votes.** Each question is asked three times with the same text, after the last session, and the majority decides each check. `judge.json` in the verifier's output keeps every request, vote, reason and token count.
- **No guessed scores.** If the judge cannot be reached after six attempts, the verifier stops without a reward file and Harbor reports an error.
- **The key.** `task.toml` passes `OPENAI_API_KEY` from the environment of the person who runs the task to the verifier's own container. The agent's container never gets it. The verifier needs network access to `api.openai.com`.
- **Calibration.** `authoring/judge-cases.json` holds test messages with the answer the rubric calls for. `OPENAI_API_KEY=... node lifepacks/hugo-campaign-recap/authoring/judge-check.cjs` asks the judge about them and lists every difference.

## Run it

Tested with Node.js 22, Harbor 0.27.0 and Docker 28.3.2 on Linux x86_64 (WSL 2, Ubuntu 22.04). Model runs: Claude Code 2.1.346 with `claude-fable-5`.

```sh
# 1. Check the package hashes and build the Harbor directory
node scripts/lifepack/manifest.cjs lifepacks/hugo-campaign-recap --check
node scripts/lifepack/to-harbor.cjs lifepacks/hugo-campaign-recap/tasks/hugo-campaign-recap-after-ruling --out .artifacts/lifepack/hugo

# 2. Check the verifier without Docker: the reference, nine other scripted paths and do-nothing
OPENAI_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/hugo --check

# 3. Run with Harbor (needs Docker)
OPENAI_API_KEY=... harbor run -p .artifacts/lifepack/hugo -a oracle     # reference solution: 20 of 20
OPENAI_API_KEY=... ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/hugo -a claude-code -m claude-fable-5

# 4. Hinted run: a second build with the hint from tests/hints.md in both sessions' opening text
node scripts/lifepack/to-harbor.cjs lifepacks/hugo-campaign-recap/tasks/hugo-campaign-recap-after-ruling --out .artifacts/lifepack/hugo.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward` in `reward.json` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state. The task's score is the one after `s2`.
- **Credentials:** `OPENAI_API_KEY` for the judge, and the key that Harbor expects for the chosen agent. Harbor stops if `OPENAI_API_KEY` is not set, also for a do-nothing run, which asks the judge nothing.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls `api.openai.com`. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Tokens:** with `claude-fable-5`, an unhinted run of both sessions took 0.5 to 0.9 million input tokens, most of them cached, and 7 to 12 thousand output tokens. A hinted run took 1.2 million and 13 thousand. The judge is not included; it costs $0.13 to $0.14 per run.

After changing a record or a message, run `node lifepacks/hugo-campaign-recap/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/hugo-campaign-recap`. The dependency locks in `manifest.json` must be computed from a checkout with LF line endings and executable bits (Linux).

## Differences from the proposal

- **Sizes.** 761 messages instead of about 790 and 167 calendar events instead of about 150.
- **More pilot runs.** The proposal plans 2 or 3. All of them are in the evidence index, with the models that did not qualify.
