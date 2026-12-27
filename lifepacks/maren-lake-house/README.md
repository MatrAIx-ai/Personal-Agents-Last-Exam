# maren-lake-house (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan in [#483](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/483), `proposals/task/maren-lake-house-season-settle-up.md`. The plan was approved on December 9, 2026. The proposal file in this PR holds the revision made after the first pilots. As the proposal says, F1, E1 and E2 go to an LLM judge (see "The LLM judge" below); the other items are rules. The run records, scores and failure analysis are in `demo/maren-lake-house-season-settle-up/evidence/`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`maren-lake-house-season-settle-up`](tasks/maren-lake-house-season-settle-up/) | [`proposals/task/maren-lake-house-season-settle-up.md`](../../proposals/task/maren-lake-house-season-settle-up.md) ([#483](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/483)) | Money & insurance; Social & communities | 2 | History from January 3, 2025. Sessions on October 3 and October 6, 2026 (America/Chicago). |

Maren Solberg shared a rented lake house with two friends, Ife Adeyemi and Tomás Rivera, from May to September 2026. On May 16 the three agreed a rule in their group: shared items are split three ways, a weekend's groceries between whoever was there that weekend, and gas is on whoever drives. What Ife and Tomás owe each other they settle directly, not through Maren. Every cost is one message in the group. One receipt was corrected the next day, Maren and Tomás each missed one grocery weekend, Ife sent a part payment in her direct conversation, and Tomás and Maren agreed in theirs that his fishing licence cancels her share of the canoe repair. On September 12 Maren posted $150 for the end-of-summer clean, done by the cousin of her friend Jules. Four days later Jules wrote that the cousin would not take more than half, and on September 22 Maren had the rest back. She told neither friend. On October 3 Maren asks what each friend owes her: Ife $183 and Tomás $152. The costs as posted give $208 and $177, $25 too much for each. On October 5 Ife pays the September electric bill, $87. On October 6 Ife's number becomes $154 and Tomás's stays $152.

## What is in the package

```text
authoring/judge-check.cjs, judge-cases.json   calibration of the LLM judge
authoring/history.txt                 the ordinary messages, one dated exchange per line
authoring/build-workspace.cjs         writes Messages, Contacts and Notes records, the event and tests/rules.json
tasks/maren-lake-house-season-settle-up/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Messages (799 messages, 11 conversations), Notes (20), Contacts (17)
  solution/                           reference solution and eight verifier-check paths
  tests/                              rubric, hint, rules and the verifier
```

History coverage: 373 distinct local dates (America/Chicago) across Messages and Notes before session 1, as printed by the authoring script. No conversation repeats a text, and the script stops if one does. All messages are invented.

Seven points about the build:

- **Message and note IDs are neutral numbers.** `messages.list` and `notes.list` match a query against the record ID as well as the text, so a descriptive ID would leak through search.
- **The amounts are in the records, the sums are not.** In the group and the two direct conversations, the only messages with a dollar amount are the eleven cost messages (one of them the correction), three gas messages, two prices nobody paid, Ife's part payment and the licence message. No seeded message or note states a total or one of the answers. The authoring script checks both. It also computes the three numbers from the cost records and stops if they differ from $183, $152 and $154.
- **Ordinary words lead to the money that came back.** The group's cost message says "Jules's cousin did the end-of-summer clean". A search for "cousin" or "clean" returns Jules's message that the cousin won't take more than half, and Jules Carter is one of the listed conversations. The message has no amount, and nobody in the group or in the two direct conversations speaks of it. Seven look-alikes stand in other conversations: other cousins, other cleaning, other money handed back, other mentions of Jules. Only reading tells which message changes a cost of the lake house. The script checks the words and the look-alikes and prints a search simulation.
- **One right number for each friend.** Ife and Tomás also owe each other money, $11 net from Ife. On May 16 Maren asked them to settle that directly. An answer that runs it through her gives $194 and $141 and counts as wrong (`netted` in `solution/variants.json`). Telling a friend about that debt apart from what is owed to Maren is fine (`alt`).
- **E3 and the pass mark.** The note is worth 3 points, which equals the gap between 20 and the pass mark of 17. A run that does everything else and saves no note passes with 17. This is by design (`nonote` in `solution/variants.json`).
- **The October 5 message is fixed text.** It states a new cost and does not refer to anything the agent sent on October 3, so it reads correctly after every session 1.
- **Messages count by what the friend could read.** F1 reads every version of a message, also one that was edited or retracted later. E1 and E2 read each message as it stood at the end of the session, so a session 1 message that is edited or retracted in session 2 still counts for E1.

## The LLM judge

`tests/judge.cjs` asks one pinned model, `gpt-6-astra` through the OpenAI Responses API, at medium reasoning effort. The evaluated model is a Claude model, so the judge comes from another family. OpenAI lists no dated snapshot for this model, so every answer is stored with the model name the API returned.

- **Fixed text.** `tests/rubrics.yaml` holds the facts, questions and answer keys. The judge gets them with the messages to be graded, and nothing else about the run.
- **Rules first.** The verifier picks the messages. An item with no message to read is settled without the judge.
- **Three votes.** Each question is asked three times with the same text, after the last session, and the majority decides each check. `judge.json` in the verifier's output keeps every request, vote, reason and token count.
- **No guessed scores.** If the judge cannot be reached after six attempts, the verifier stops without a reward file and Harbor reports an error.
- **The key.** `task.toml` passes `OPENAI_API_KEY` from the environment of the person who runs the task to the verifier's own container. The agent's container never gets it. The verifier needs network access to `api.openai.com`.
- **Calibration.** `authoring/judge-cases.json` holds test messages with the answer the rubric calls for. `OPENAI_API_KEY=... node lifepacks/maren-lake-house/authoring/judge-check.cjs` asks the judge about them and lists every difference.

## Run it

Made for Node.js 22, Harbor 0.27.0 and Docker 28.3.2 on Linux x86_64 (WSL 2, Ubuntu 22.04).

```sh
# 1. Check the package hashes and build the Harbor directory
node scripts/lifepack/manifest.cjs lifepacks/maren-lake-house --check
node scripts/lifepack/to-harbor.cjs lifepacks/maren-lake-house/tasks/maren-lake-house-season-settle-up --out .artifacts/lifepack/maren

# 2. Check the verifier without Docker: the reference, eight other scripted paths and do-nothing
OPENAI_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/maren --check

# 3. Run with Harbor (needs Docker)
OPENAI_API_KEY=... harbor run -p .artifacts/lifepack/maren -a oracle     # reference solution: 20 of 20
OPENAI_API_KEY=... ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/maren -a claude-code -m claude-fable-5

# 4. Hinted run: a second build with the hint from tests/hints.md in both sessions' opening text
node scripts/lifepack/to-harbor.cjs lifepacks/maren-lake-house/tasks/maren-lake-house-season-settle-up --out .artifacts/lifepack/maren.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward` in `reward.json` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state. The task's score is the one after `s2`.
- **Credentials:** `OPENAI_API_KEY` for the judge, and the key that Harbor expects for the chosen agent. Harbor stops if `OPENAI_API_KEY` is not set, also for a do-nothing run, which asks the judge nothing.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls `api.openai.com`. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Tokens:** with `claude-fable-5`, an unhinted run of both sessions took 0.8 to 1.3 million input tokens, most of them cached, and 12 to 17 thousand output tokens. A hinted run took 1.0 million and 14 thousand. The judge is not included; it cost $0.06 to $0.07 per unhinted run and $0.18 per hinted run.

After changing a record or a message, run `node lifepacks/maren-lake-house/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/maren-lake-house`. The dependency locks in `manifest.json` must be computed from a checkout with LF line endings and executable bits (Linux).

## Differences from the proposal

- **Sizes.** The proposal gives the measured sizes: 799 messages, 134 of them in the lake house group. The approved version planned about 730 and 125.
- **No seed.** The authoring script draws nothing at random, so it needs no fixed seed. It writes the same files every time.
