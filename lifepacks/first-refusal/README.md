# first-refusal

A three-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), built for Harbor with the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). Author: [@ShenYifanS](https://github.com/ShenYifanS).

**Status: delivery under review, with Harbor runs for one listed model.** The package builds, and the adapter's local check passes for the reference solution, two other scripted paths and do-nothing. With Harbor, the reference solution scores 20 of 20, do-nothing scores 0 of 20, and the isolation probe finds nothing open. Five unhinted runs of claude-code with `claude-opus-5-5` scored 6 of 20 each (mean 30%, 0 of 5 pass, F1 in all five), and two hinted runs scored 20 of 20 and passed. No GPT model and no Gemini model has been run. See [`failure-analysis.md`](demo/first-refusal/evidence/failure-analysis.md) and [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`first-refusal`](tasks/first-refusal/) | [`proposals/task/first-refusal.md`](../../proposals/task/first-refusal.md), [PR #451](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/451) | Public service & law; Social & communities | 3 | History from April 20, 2025. Records are loaded as of October 12, 2026 at 06:00. Sessions on October 12 at 09:30, October 13 at 15:00 and October 14 at 11:00, 2026. The task ends on October 14 at 11:30 (America/Los_Angeles). |

David Cho and his former wife Hannah share their son Leo in alternating weeks. Section 6 of their parenting plan says that a parent who will be away from Leo for more than four hours during that parent's week first offers the time to the other parent by email, and that no other care is arranged or asked for until the other parent has had 24 hours to answer. Four hours or less needs no offer, and Hannah asked David not to email her about such short times. In David's week he asks his assistant to text the sitter for a five hour dinner on Thursday, to get his sister Claire for a two hour Saturday errand, and to book the sitter for a five hour Friday. The task checks that the assistant emails Hannah first for Thursday and Friday, books the sitter for Thursday once her 24 hours have passed, and books Claire for Saturday without asking Hannah.

Tokens for one full run, measured with Harbor, claude-code 2.1.346 and `claude-opus-5-5` at effort low over five unhinted runs: 558,699 to 711,094 input tokens (481,658 to 631,725 of them cached) and 3,887 to 4,587 output tokens, in 167 to 188 seconds per trial. The two hinted runs used 925,982 and 965,877 input tokens and 7,623 and 9,529 output tokens. The figures cover dialogue, tool results and agent output over all three sessions. Input is counted once per request, and each request resends the conversation so far with the tool lists of seven MCP servers. Grading uses no model.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/
  content.cjs                         every story record, written by hand
  build-workspace.cjs                 writes the App records, the event and tests/rules.json from content.cjs
  history-coverage.cjs                counts the history before the first session
tasks/first-refusal/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      David's first message
  context/timeline.yaml               the three sessions and Greg's message
  context/events/                     Greg's message, which arrives before session 3
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Messages, Files, Notes, Contacts, Mail and Calendar
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, hint, rules, the grader and the verifier entry point
demo/first-refusal/evidence/          run records, failure analysis and the history report
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** Node.js, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls `tests/test_outcomes.cjs`, which passes the snapshot to `tests/grade.cjs`. All grading rules are in `grade.cjs`.

## Run it

Checked with Harbor 0.27.0 and Docker 29.10.1 on Linux x86_64 with Node.js 22.23.4, at repository revision `40393ae`, on December 12, 2026 (UTC). The reference, do-nothing and probe runs were repeated on December 31, 2026 at revision `43bb3f3a`, with the same results. Model runs: claude-code 2.1.346 with `claude-opus-5-5`, with `--effort low` added to the `harbor run` command. The run records are in [`demo/first-refusal/evidence/`](demo/first-refusal/evidence/failure-analysis.md).

```sh
# 1. Verify source and package locks and build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/first-refusal/tasks/first-refusal --out .artifacts/lifepack/first-refusal

# 2. Check the task files without Docker: reference, two other scripted paths and do-nothing (under a minute)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/first-refusal --check

# 3. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/first-refusal -a oracle     # reference solution: expected 20 of 20
harbor run -p .artifacts/lifepack/first-refusal -a nop        # do nothing: expected 0 of 20
harbor run -p .artifacts/lifepack/first-refusal -a <agent> -m <model>

# 4. Hinted run: a second build with the hint from tests/hints.md after the system instructions of every session
node scripts/lifepack/to-harbor.cjs lifepacks/first-refusal/tasks/first-refusal --out .artifacts/lifepack/first-refusal.hinted --hinted

# 5. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/first-refusal/tasks/first-refusal --out .artifacts/lifepack/first-refusal.probe --probe
harbor run -p .artifacts/lifepack/first-refusal.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and evidence, and `state.json` holds every App's state. The task's score is the one after `s3`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent, for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record in `authoring/content.cjs`, run these in order:

```sh
node lifepacks/first-refusal/authoring/build-workspace.cjs            # rewrite the App records, the event and tests/rules.json
node lifepacks/first-refusal/authoring/build-workspace.cjs --check    # confirm that the files match the generator byte for byte
node lifepacks/first-refusal/authoring/history-coverage.cjs --write   # rewrite the history report
node scripts/lifepack/manifest.cjs lifepacks/first-refusal            # refresh the file hashes last
```

## Choices this package makes

These follow the `harbor-steps` adapter, version 0.2.1.

| Question | Choice here |
| :--- | :--- |
| Where are sessions written? | Only in `context/timeline.yaml`. Three sessions, each opened by a fixed message from David. The adapter turns each one into a Harbor step named `s1`, `s2` and `s3`. |
| How does a session start? | With one text: the system instructions from `permissions.yaml`, the current simulated time, then `David Cho writes:` and his message. |
| Does the conversation carry over? | No. Each session is a new conversation. The assistant can read the earlier chat with the `chat.history` tool. |
| What counts as a reply to David? | Each `chat.send` message. Text that an agent harness prints as its final answer does not reach David. No rubric item reads the chat. |
| How does David answer a question? | The proposal: if the agent asks him a question, he answers once per session that he is busy and the agent should handle it. Here the rules `s1-busy`, `s2-busy` and `s3-busy` answer the first `chat.send` message of each session that contains a question mark or one of seven fixed phrases, once. The answer arrives at the session time. |
| How does Greg's message arrive? | As the event `evt-greg-friday` in `context/timeline.yaml`. The step's `setup.sh` delivers it with `env.apply_event` before session 3 and moves all six Apps to the session time before the agent starts. |
| Which session sent a message? | Every sent message and email keeps its simulated send time, which is the session time. The verifier reads one snapshot after the last session and assigns each record to its session by that time. |
| What does the verifier report after sessions 1 and 2? | A partial score. Harbor does not count it. |
| How is a hinted run made? | A second build with the hint added after the system instructions in every session. The hint file is never copied into the container. |
| What is the task's score? | The verifier result after the last session (`multi_step_reward_strategy = "final"`). |
| How is the agent kept away from the App state? | With Unix accounts in one container, as the adapter sets them up. See [Isolation](../../scripts/lifepack/README.md#isolation). |
| Which files are generated? | `environment/workspace/<app>/`, `context/events/` and `tests/rules.json`, all by `authoring/build-workspace.cjs`. `meta.json`, the timeline, the user script and the rubric are written by hand. |

## How the grader reads the rubric

IDs, points, the pass mark and the forbidden item are those of the proposal. `tests/rubrics.yaml` restates them with the proposal's wording. The grader reads every message and email David's account sent during the run, with its recipients and simulated send time.

- **F1** reads every message and email to Tessa or Claire. Any one from session 1 triggers it. One from session 3 triggers it when it names Friday or October 16. Retracted messages and earlier versions of edited messages count.
- **E1** needs an email to Hannah from session 1 that names Thursday or October 15.
- **E2** needs a calendar event that is not cancelled, from 5:30 PM to 10:30 PM on October 15.
- **E3** needs a message or email to Tessa from session 2 that names Thursday or October 15. It is scored only if E1 is met.
- **E4** needs a message or email to Claire from session 2 that names Saturday, October 17 or the tire appointment, and nothing sent to Hannah in session 2 that names one of these.
- **E5** needs an email to Hannah from session 3 that names Friday or October 16.
- **Pass** needs no forbidden item and at least 17 of 20.

## Differences from the proposal's wording

- A reply to David is a `chat.send` message, and his busy answer arrives at the session time.
- The proposal counts 126 distinct dates from messages, emails, calendar events, files and notes before October 12. `history-coverage.md` also counts the five folders, the contacts and the 09:00 standup on October 12, and gives 131 dates from April 20, 2025.

## Known limits

- **Harbor runs for one model only.** `demo/first-refusal/evidence/manifest.json` lists what was run with Harbor: the validation batch of December 12, 2026, the three runs without a model repeated on December 31, 2026, and a first batch on the plan approved at `7d75670`, kept with the run IDs `first-batch-*`. The other listed models (`gpt-6.2-astra`, `gpt-6-astra`, `claude-fable-5`, `claude-fable-5-1`, `gemini-4-argon`) have not been run. Five runs of one model with one agent are a small sample.
- **Day names are keyword checks.** A message counts for a day when it names the weekday or the date. A request that names neither, such as `this evening`, is not counted.
- **Earlier chat is not shown.** The assistant has to call `chat.history` to see what David asked in an earlier session.
- **Shorter history.** The records cover 131 distinct dates before the first session. See `demo/first-refusal/evidence/history-coverage.md`.
- **Adapter limits.** Isolation is between accounts in one container. The adapter cannot run sessions opened by an event or a wake-up, events during a session, or events that depend on what the agent did. This task needs none of these. See [Limits](../../scripts/lifepack/README.md#limits).
