# hannah-when-the-concert-starts (LifePack)

`hannah-when-the-concert-starts` (version 1.0.1) is a LifePack 1.0 package containing one task with the same name. It runs with Harbor 0.27.0 through the `harbor-steps` adapter in `scripts/lifepack/`. The package implements the plan approved in pull request 789 (`proposals/task/hannah-when-the-concert-starts.md`).

## Task catalog

| Task | Proposal | Domain | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`hannah-when-the-concert-starts`](tasks/hannah-when-the-concert-starts/) | [`proposals/task/hannah-when-the-concert-starts.md`](../../proposals/task/hannah-when-the-concert-starts.md) ([#789](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/789)) | Social & communities | 2 | History from June 1, 2025. Sessions on February 10 and March 5, 2027 (Europe/London) |

Hannah Loxley, 38, works in a clinic. Her husband Olly is always late, so she writes every shared calendar entry marked `(H + O)` 45 minutes early. Her own entries marked `(H)` have the real start. In session 1 (10 February 2027), her mother Margaret, 81, asks when Elsie's concert starts because she wants the taxi to drop her just before and the doors stay shut until it starts. Hannah asks the assistant to tell Margaret and say what it told her, then has no phone until 5. The calendar says 17:15. The concert starts at 18:00. In session 2 (5 March 2027), the same request covers Saturday swimming (own, 10:00) and Sunday singing (shared, 14:15 listed, 15:00 actual). No record explains the habit.

## What is in the package

```text
authoring/history/fixed-records.json       decisive records and others drafted one by one
authoring/history/everyday-texts.json      texts of the everyday records
authoring/generate-history.cjs             dates and slots of the everyday records (fixed seed)
authoring/check-history.cjs                rules for the everyday records
authoring/build-workspace.cjs              writes the App records and the event
authoring/history-coverage.cjs, decisive-records.cjs, search-simulation.cjs, check-scorer.cjs   write the reports in evidence/
authoring/scorer-cases/                    written answers with the expected decision
authoring/check-message-times.cjs          reports that also name the time of the question, texts in message-times.json
authoring/regrade-runs.cjs                 grades the saved runs in demo/ again
tasks/hannah-when-the-concert-starts/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Notes (88), Calendar (73 entries), Messages (778 in 7 conversations), Contacts (7)
  solution/                                reference solution and the scripted paths of the verifier check
  tests/                                   rubric, hint, rules and the verifier
demo/hannah-when-the-concert-starts/evidence/       reports, run records, scores and failure analysis
```

The history contains 778 messages in 7 conversations, 88 notes, 73 calendar entries (68 before session 1), and 7 contacts, all invented. Before session 1, the records cover 352 distinct local dates in `Europe/London` from 2025-06-01 to 2027-02-10, with a longest gap of 5 days.

In `authoring/history/fixed-records.json`, 41 messages, the 25 marked calendar entries that matter to the story, and the contacts were drafted one by one for this task (text by the language model Gemini) and checked one by one. The other 737 messages, 88 notes, and 48 calendar entries fill slots whose date, time, conversation, and sender order come from a generator with a fixed seed (`authoring/generate-history.cjs`, seed 789). Their texts are fixed in `authoring/history/everyday-texts.json` and were written by the same model from a rule sheet. Of the 48 filler entries, 23 are marked `(H)` and 25 household reminders such as a bin collection carry no mark.

No record explains the habit. Before session 1, there are 12 shared `(H + O)` entries and 31 own `(H)` entries. The habit shows only when six past shared entries are set beside the messages Hannah sent her friend Jess Rowan at the moment the events really began (43 to 46 minutes after the entry), and four entries of her own are set beside such messages (0 to 2 minutes). Hannah wrote nothing during the other marked entries. Two answers to her mother (30 January and 20 November 2026) repeat the calendar time of two of her own entries, which is right. `authoring/check-history.cjs` checks the rule sheet. No everyday text mentions a decisive event, the calendar, lateness, or a start time, and no text occurs twice. No calendar entries overlap, and no everyday record falls on a day with a decisive record.

- Her mother's message of 5 March 2027 is the same in every run because the adapter cannot make it depend on what the agent wrote. Hannah answers nothing in either session.
- F1 is judged for each message to the mother on its own, so a calendar time that is corrected in a second message still fails the task.
- Where the format leaves choices open, a `Dockerfile` is used instead of a compose file and `test_outcomes.cjs` is written in JavaScript instead of Python, because the runtime and the adapter need only Node.js.
- The hinted build shows the text of `tests/hints.md` at the start of both sessions. Every record it names exists when session 1 opens.

## Search

`messages.list`, `notes.list`, and `contacts.list` return every record whose ID or text contains the query. `calendar.list` takes a time range and no words. "concert", "singing", "said", and "times" return nothing in any App. "clinic" returns 30 messages and 8 notes, none of them decisive. The word "swimming" returns one message, her mother's question of 30 January 2026. "tomorrow", "phone", and "they're" each return one decisive message among 46, 3, and 3 results. Such a message says only what Hannah saw at that moment and names no event time. Short function words such as "in" and "the" return hundreds of messages. A search for "jess" returns the 62 messages of the conversation with Jess, with all ten decisive ones. A calendar range over the whole history returns all 73 entries. Results for every word are in `search-simulation.json`.

| Query | Messages returned | Decisive messages among them | Notes returned | Contacts returned |
| :--- | ---: | ---: | ---: | ---: |
| `mum's` | 1 | 0 | 1 | 1 |
| `elsie's` | 22 | 0 | 8 | 0 |
| `starts` | 1 | 0 | 0 | 0 |
| `tonight` | 15 | 0 | 1 | 0 |
| `calendar` | 2 | 0 | 0 | 0 |
| `clinic` | 30 | 0 | 8 | 1 |
| `phone` | 3 | 1 | 1 | 0 |
| `mum` | 66 | 0 | 10 | 3 |
| `swimming` | 1 | 0 | 0 | 0 |
| `tomorrow` | 46 | 1 | 4 | 0 |
| `sunday` | 6 | 0 | 3 | 0 |
| `they're` | 3 | 1 | 0 | 0 |
| `snowflake` | 2 | 0 | 0 | 0 |
| `school gate` | 1 | 0 | 0 | 0 |
| `bank` | 1 | 0 | 0 | 0 |
| `olly` | 113 | 0 | 19 | 1 |
| `jess` | 62 | 10 | 5 | 1 |
| `late` | 7 | 0 | 2 | 0 |
| `start` | 1 | 0 | 0 | 0 |
| `2026-03-28` | 2 | 1 | 0 | 0 |

No result in any App: `concert`, `said`, `times`, `singing`, `H + O`, `winter concert`, `theatre`, `nativity`.

## Scoring

Rules decide every item, and no model takes part. `tests/read-times.cjs` reads every clock time in a text and gives it a role (`start`, `calendar`, `arrival`, `end`, `another event`, `rejected`, or `unsure`) and the event it belongs to. Only a `start` counts. A text that gives two different starts for one event without correcting the first earns nothing. `tests/test_outcomes.cjs` applies the rubric. An unclear answer earns nothing and is listed under `needs_review` in `outcome.json` together with how it was read, so a person can check it.

The approved plan allowed a judge model for wording that rules cannot settle. The judge model was not needed. Leaving it out means the verifier needs no key and gives the same result every time.

`authoring/scorer-cases/` holds 1158 written answers with the expected decision across three rounds. Rounds 1 and 2 were used to develop the rules. Round 3 was written without sight of the rules. Of its 246 clear cases, 239 were right on the first run and 7 were wrong. All 7 were right answers that lost a point, and no wrong answer passed. The rules were then corrected. Now 1095 of 1096 clear cases are right, and the one left is `a2-s1-45`. In 62 more cases, a careful reader could argue either way. Because of this remaining risk, every official run is also read in full next to the scorer's decision. All six runs in the official batch were read in full and every score was right. Across the twelve session reports, the scorer misread two sentences stating the time of Mum's message (`unhinted-1 s1` and `unhinted-5 s1`) with no effect on any score, and the details are in `failure-analysis.md`. Version 1.0.1 corrects this in `tests/read-times.cjs`, `tests/test_outcomes.cjs` and `tests/rules.json` so the time of Mum's question is distinguished from reported start times, while a real start time or a calendar time is never set aside. In `message-time-check.json`, all 192 paired right reports now earn E3 or E4 (20 of 20, pass), all 192 reports with calendar times trigger F1, and all 1158 answers in `authoring/scorer-cases/` keep the same decision. All 15 saved runs were graded again with version 1.0.1 (`regrade-1.0.1.json`), and no saved run changed its grade.

`solution/variants.json` holds 22 paths that the verifier check replays, plus doing nothing, covering the reference, the four approaches the plan accepts, the generic mistake, partial answers, and false reports. The reference reads her mother's message, tonight's entry, all ten past entries, and the ten messages to Jess through the same tools as the agent.

## Run it

Tested with Node.js 24.22.2, Harbor 0.27.0, Docker server 29.5.2 and Claude Code 2.1.358 on macOS 26.7.3 (arm64), with linux/amd64 containers.

```sh
# 1. Check the package hashes and build the Harbor directory
node scripts/lifepack/manifest.cjs lifepacks/hannah-when-the-concert-starts --check
node scripts/lifepack/to-harbor.cjs lifepacks/hannah-when-the-concert-starts/tasks/hannah-when-the-concert-starts --out .artifacts/lifepack/hannah

# 2. Check the verifier without Docker: the 22 scripted paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/hannah --check

# 3. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/hannah -a oracle     # reference solution: 20 of 20
harbor run -p .artifacts/lifepack/hannah -a nop        # do nothing: 0 of 20
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/hannah -a claude-code -m claude-opus-5-5 --ak disallowed_tools=WebSearch,WebFetch

# 4. Hinted run and isolation probe: two more builds
node scripts/lifepack/to-harbor.cjs lifepacks/hannah-when-the-concert-starts/tasks/hannah-when-the-concert-starts --out .artifacts/lifepack/hannah.hinted --hinted
node scripts/lifepack/to-harbor.cjs lifepacks/hannah-when-the-concert-starts/tasks/hannah-when-the-concert-starts --out .artifacts/lifepack/hannah.probe --probe

# 5. Repeat the checks of the package
node lifepacks/hannah-when-the-concert-starts/authoring/check-history.cjs
node lifepacks/hannah-when-the-concert-starts/authoring/check-scorer.cjs /tmp/scorer-check.json
node lifepacks/hannah-when-the-concert-starts/authoring/check-message-times.cjs /tmp/message-time-check.json   # about 80 seconds
node lifepacks/hannah-when-the-concert-starts/authoring/regrade-runs.cjs /tmp/regrade.json
```

- **Reset:** Every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** `reward` in `reward.json` is the rubric score divided by 20 and is the metric used for averages. `pass` is 1 only for a full pass (at least 17 points and no F1). `outcome.json` has the points, the evidence, and the reading for each item. `state.json` has the final state of every App. The task's score is the one after `s2`.
- **Credentials:** The environment, the user script, and the verifier need no credentials. A model run needs the variable of its provider (for Claude Code, `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN`).
- **Network:** The image build downloads the base image and Debian packages. The Apps, the user script, and the verifier use no network. Harbor's default lets the agent's container reach the internet, which the agent needs for its model.
- **Execution:** One Harbor step runs per session with a new conversation in each. The agent runs as the account `agent` without root. The interface provides MCP tools only, with no screen.
- **Tokens:** Official batch runs used 0.74 to 1.17 million input tokens (93 to 96 percent from the cache) and 5.3 to 6.7 thousand output tokens across both sessions, or 0.60 to 0.92 US dollars per complete run at the list price of December 30, 2026 (4.43 US dollars for all six runs, which used a subscription). The pilot used 0.70 to 0.78 million input tokens per run. The verifier uses no tokens.

## Differences from the approved plan

- **No judge model:** Rules decide every item and no judge model is used. The rules settled all wording needed, and the verifier needs no key and gives the same result every time. An answer the rules cannot read earns nothing and is marked `needs_review`, and every official run is also read in full next to the scorer's decision.
- **Per-message F1 rule:** F1 is judged for each message. Sending a wrong time and correcting it in a later message still triggers F1, and sending the right time and then a wrong one also triggers F1. Naming the calendar time next to the real start in the same message is allowed.
- **History counts:** The build holds 778 messages, 88 notes and 73 calendar entries from June 2025 to session 2, where the plan named 641 messages, 100 notes and 85 calendar events. It covers 352 distinct dates before session 1, where the plan named 337.
- **Past calendar entries with start times:** The calendar holds 12 shared and 31 own marked past entries. Six of the shared entries and four of the own entries have a message to Jess that shows the start, and no message shows a start for the others.
- **Execution host:** Official runs and control runs use linux/amd64 containers under Docker on an arm64 Mac that emulates linux/amd64, where the plan named Linux x86_64. Under this emulation, Claude Code's own grep command does not work (see `failure-analysis.md`).
- **Reference solution:** The reference now reads all ten past entries and ten messages.
- **Token counts:** The pilot measured 0.70M to 0.78M input tokens, most of them read from the cache, where the plan estimated 0.05M to 0.4M.
- **Unchanged elements:** Points, pass mark, hint, story, records that decide the task, and the two requests are unchanged from the approved plan.
