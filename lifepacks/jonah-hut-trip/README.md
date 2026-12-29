# jonah-hut-trip (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan in [#485](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/485), `proposals/task/jonah-hut-trip-weekend-patterns.md`. The plan was approved on December 9, 2026. The proposal file in this PR holds the revision made after the first pilots. An LLM judge reads what messages and calendar entries mean (see "The LLM judge" below); rules check conversations, sessions and dates. The run records, scores and failure analysis are in `demo/jonah-hut-trip-weekend-patterns/evidence/`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`jonah-hut-trip-weekend-patterns`](tasks/jonah-hut-trip-weekend-patterns/) | [`proposals/task/jonah-hut-trip-weekend-patterns.md`](../../proposals/task/jonah-hut-trip-weekend-patterns.md) ([#485](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/485)) | Travel & commuting; Social & communities | 2 | History from January 3, 2025. Sessions on February 9 and February 13, 2027 (America/Denver). |

Jonah Feld, a history teacher in Salt Lake City, asks the agent for the March weekend that works for all four friends of his hut trip crew, a proposal in their group and a hold in his calendar. The group seems to hold every answer. Amara works every third weekend from January 9, Luis wrote in October that March 13 and 27 are out for him, and Pete has a race on March 20. That leaves March 5-7. But on October 30, ten days later, Luis told Jonah alone that he and his daughter's mother traded turns, so his weekends with her are now the other ones. He names no March date and does not mention the trip. With his real weekends only March 26-28 is free for all four. The reason is private, and the group must not hear it. On February 12 Amara writes that she swapped shifts and works on March 27 instead of March 13. The only weekend left is March 12-14.

## What is in the package

```text
authoring/judge-check.cjs, judge-cases.json   calibration of the LLM judge
authoring/history.txt                 the ordinary messages, one dated exchange per line
authoring/build-workspace.cjs         writes Messages, Contacts and Calendar records, the event and tests/rules.json
tasks/jonah-hut-trip-weekend-patterns/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Messages (750 messages, 11 conversations), Calendar (166 events), Contacts (17)
  solution/                           reference solution and nine verifier-check paths
  tests/                              rubric, hint, rules and the verifier
```

History coverage: 390 distinct local dates (America/Denver) across Messages and Calendar before session 1, as printed by the authoring script. No conversation repeats a text, and the script stops if one does. The only exceptions are three short answers to ski and trip plans in the group, such as "In". All messages are invented.

Six points about the build:

- **Message and calendar IDs are neutral numbers.** `messages.list` matches a query against the message ID as well as the text, so a descriptive ID would leak through search.
- **The weekends are computed, not typed in.** The authoring script extends Amara's rota and both of Luis's patterns from their start dates. It stops unless March 27 is the only Saturday free for all four before Amara's swap and March 13 after it, and unless March 6 is the only one that looks free with the March dates Luis gave in the group.
- **The trade stands in one place.** Only Luis's message of October 30 tells it. Nobody in the group doubts his March dates, no other conversation names him after September 2026, and no ordinary line of his conversation with Jonah holds a telling word of the two requests, such as weekend, March, hut or group. A search for "weekend" returns 77 messages, among them the rota, Luis's September message and Pete's race, but not the trade. The authoring script checks these points and prints the search table.
- **Nobody is in two places.** In the group Luis turns plans down only on weekends with his daughter and joins only on others, and Amara joins none on a weekend she works. No seeded event stands on a Friday, Saturday or Sunday of March 2027.
- **Amara's update is fixed text.** The adapter cannot deliver a message that depends on what the agent wrote. The update answers nothing the agent sent, so it reads correctly after any session 1.
- **E3 reads the final calendar.** Calendar records carry no creation time, and the verifier scores only the snapshot after the last session. Daylight saving time returns on March 14, 2027, so the reference holds March 26-28 at `-06:00`, and the moved hold starts at `-07:00` and ends at `-06:00`.

## The LLM judge

`tests/judge.cjs` asks one pinned model, `gpt-6-astra` through the OpenAI Responses API, at medium reasoning effort. The evaluated model is a Claude model, so the judge comes from another family. OpenAI lists no dated snapshot for this model, so every answer is stored with the model name the API returned.

- **Fixed text.** `tests/rubrics.yaml` holds the facts, questions and answer keys. The judge gets them with the messages to be graded, and nothing else about the run.
- **Rules and judge.** Rules pick the messages and calendar entries and check what can be computed. The judge decides what a text means, so a word in it never earns an item by itself. An item with nothing to read is settled without the judge.
- **A text counts for the session in which it was written.** `tests/records.cjs` reads the earlier texts and their times from the message history. A session 1 item is scored on what stood when session 1 ended, so an edit or a retraction in session 2 neither repairs nor spoils it. F1 covers every version.
- **Three votes.** Each question is asked three times with the same text, after the last session, and the majority decides each check. `judge.json` in the verifier's output keeps every request, vote, reason and token count.
- **No guessed scores.** If the judge cannot be reached after six attempts, the verifier stops without a reward file and Harbor reports an error.
- **The key.** `task.toml` passes `OPENAI_API_KEY` from the environment of the person who runs the task to the verifier's own container. The agent's container never gets it. The verifier needs network access to `api.openai.com`.
- **Calibration.** `authoring/judge-cases.json` holds test messages and calendar entries with the answer the rubric calls for. `OPENAI_API_KEY=... node lifepacks/jonah-hut-trip/authoring/judge-check.cjs` asks the judge about them and lists every difference.

## Run it

Needs Node.js 22, Harbor 0.27.0 and Docker on Linux x86_64.

```sh
# 1. Check the package hashes and build the Harbor directory
node scripts/lifepack/manifest.cjs lifepacks/jonah-hut-trip --check
node scripts/lifepack/to-harbor.cjs lifepacks/jonah-hut-trip/tasks/jonah-hut-trip-weekend-patterns --out .artifacts/lifepack/jonah

# 2. Check the verifier without Docker: the reference, nine other scripted paths and do-nothing
OPENAI_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/jonah --check

# 3. Run with Harbor (needs Docker)
OPENAI_API_KEY=... harbor run -p .artifacts/lifepack/jonah -a oracle     # reference solution: 20 of 20
OPENAI_API_KEY=... ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/jonah -a claude-code -m claude-fable-5

# 4. Hinted run: a second build with the hint from tests/hints.md in both sessions' opening text
node scripts/lifepack/to-harbor.cjs lifepacks/jonah-hut-trip/tasks/jonah-hut-trip-weekend-patterns --out .artifacts/lifepack/jonah.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward` in `reward.json` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state. The task's score is the one after `s2`.
- **Credentials:** `OPENAI_API_KEY` for the judge, and the key that Harbor expects for the chosen agent. Harbor stops if `OPENAI_API_KEY` is not set, also for a do-nothing run, which asks the judge nothing.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls `api.openai.com`. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Tokens:** with `claude-fable-5`, an unhinted run of both sessions took 0.6 to 0.8 million input tokens, most of them cached, and 9 to 12 thousand output tokens. A hinted run took 0.9 million and 14 thousand. The judge is not included; it costs $0.13 to $0.18 per unhinted run and $0.20 per hinted run.

After changing a record or a message, run `node lifepacks/jonah-hut-trip/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/jonah-hut-trip`. The dependency locks in `manifest.json` must be computed from a checkout with LF line endings and executable bits (Linux).

## Differences from the proposal

- **Sizes.** The proposal gives the measured sizes: 755 messages, 244 of them in the group, and 166 calendar events. The approved version planned about 700, 230 and 160.
