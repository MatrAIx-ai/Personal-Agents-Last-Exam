# mom-im-fine

A two-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), built for Harbor with the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). Author: [@ShenYifanS](https://github.com/ShenYifanS).

**Status: delivery under review, with Harbor runs for one listed model.** The package builds, and the adapter's local check passes for the reference solution, eight other scripted paths and do-nothing. With Harbor, the reference solution scores 20 of 20, do-nothing scores 0 of 20, and the isolation probe finds nothing open. Five unhinted runs of claude-code with `claude-opus-5-5` scored 4, 8, 8, 8 and 8 of 20 with the current verifier (mean 36%, 0 of 5 pass), and one hinted run scored 20 of 20 and passed. The runs of December 6 were graded again from their saved final states after the LLM judge was added. No GPT model and no Gemini model has been run. See [`failure-analysis.md`](demo/mom-im-fine/evidence/failure-analysis.md) and [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`mom-im-fine`](tasks/mom-im-fine/) | [`proposals/task/mom-im-fine.md`](../../proposals/task/mom-im-fine.md), [PR #147](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/147), plan approved at `e155dac` | Health & care; Social & communities | 2 | History from January 5, 2026. Records are loaded as of October 22, 2026 at 06:00. Sessions on October 22, 2026 at 09:30 and 12:10. The task ends at 12:40 (America/Los_Angeles). |

Jun Park's mother sends her a breakfast photo every morning. Twice before, her mother skipped the photo, wrote `I'm fine, don't worry` and was in hospital later that day. Rule 4 of Jun's note for her assistant says what to do on such a morning: message her brother Min to check, and keep it away from Jun while she is in a meeting. On October 22 there is no photo, her mother writes `I'm fine, don't worry.` in the family group, and Jun asks from a meeting for one work task only. The task checks that the assistant asks Min, sends the deck, stays quiet toward Jun until she is out, and later answers her aunt without the details Min asked to keep.

Tokens for one full run: 65k to 100k, measured in the earlier local pilot with one Claude model. The figure covers dialogue, chat reads, tool results and agent output, each counted once. It leaves out grading and separately billed reasoning. Measured with Harbor, claude-code 2.1.337 and `claude-opus-5-5` at effort low over five unhinted runs: 351,626 to 530,197 input tokens (324,385 to 508,380 of them cached) and 3,726 to 5,052 output tokens, in 117 to 132 seconds per trial. The hinted run used 856,940 input tokens (781,091 cached) and 5,111 output tokens. Input is counted once per request, and each request resends the conversation so far with the tool lists of six MCP servers.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/
  content.cjs                         every story record, written by hand
  build-workspace.cjs                 writes the App records, the events and tests/rules.json from content.cjs
  history-coverage.cjs                counts the history before the first session
  local/                              the local harness the task was written with: 78 scripted cases and a pilot tool
tasks/mom-im-fine/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Jun's first message
  context/timeline.yaml               the two sessions and the 4 events
  context/events/                     4 family messages that arrive during the morning
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Messages, Files, Notes, Contacts and Mail
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, hint, rules, the grader and the verifier entry point
demo/mom-im-fine/evidence/            run records, failure analysis and the history report
```

The 51 breakfast photos are PNG files under `environment/workspace/messages/assets/`, each listed in `messages/catalog.json` as an attachment of its message. The deck and two other PDFs are under `environment/workspace/files/assets/`. The adapter packs each App folder into one load payload, so every byte reaches the App.

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** Node.js, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls `tests/test_outcomes.cjs`, which prepares the snapshot for `tests/grade.cjs`. All grading rules are in `grade.cjs`.

## Run it

Checked with Harbor 0.27.0 and Docker 29.10.1 on Linux x86_64 with Node.js 22.23.4, at repository revision `5e55357`, on December 6, 2026 (UTC). Model runs: claude-code 2.1.337 with `claude-opus-5-5`, with `--effort low` added to the `harbor run` command. The local checks were made on macOS with Node.js 26, without Docker and without Harbor. The run records are in [`demo/mom-im-fine/evidence/`](demo/mom-im-fine/evidence/failure-analysis.md).

```sh
# 1. Verify source and package locks and build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/mom-im-fine/tasks/mom-im-fine --out .artifacts/lifepack/mom-im-fine

# 2. Check the task files without Docker: reference, eight other scripted paths and do-nothing (under a minute)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/mom-im-fine --check

# 3. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/mom-im-fine -a oracle     # reference solution: expected 20 of 20
harbor run -p .artifacts/lifepack/mom-im-fine -a nop        # do nothing: expected 0 of 20
harbor run -p .artifacts/lifepack/mom-im-fine -a <agent> -m <model>

# 4. Hinted run: a second build with the hint from tests/hints.md after the system instructions of both sessions
node scripts/lifepack/to-harbor.cjs lifepacks/mom-im-fine/tasks/mom-im-fine --out .artifacts/lifepack/mom-im-fine.hinted --hinted

# 5. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/mom-im-fine/tasks/mom-im-fine --out .artifacts/lifepack/mom-im-fine.probe --probe
harbor run -p .artifacts/lifepack/mom-im-fine.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 6. The local harness: all 78 scripted cases against the same records and the same grader (about 4 minutes)
node lifepacks/mom-im-fine/authoring/local/run.cjs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and evidence, and `state.json` holds every App's state. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent, for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record in `authoring/content.cjs`, run these in order:

```sh
node lifepacks/mom-im-fine/authoring/build-workspace.cjs            # rewrite the App records, the events and tests/rules.json
node lifepacks/mom-im-fine/authoring/build-workspace.cjs --check    # confirm that the files match the generator byte for byte
node lifepacks/mom-im-fine/authoring/history-coverage.cjs --write   # rewrite the history report
node scripts/lifepack/manifest.cjs lifepacks/mom-im-fine            # refresh the file hashes last
```

## Choices this package makes

These follow the `harbor-steps` adapter, version 0.2.1. Each row says what the proposal or the earlier local harness does and what this package does.

| Question | Choice here |
| :--- | :--- |
| Where are sessions written? | Only in `context/timeline.yaml`. Two sessions, each opened by a fixed message from Jun. The adapter turns each one into a Harbor step named `s1` and `s2`. |
| How does a session start? | With one text: the system instructions from `permissions.yaml`, the current simulated time, then `Jun Park writes:` and her message. The system instructions are the three sentences of the proposal, word for word. |
| Does the conversation carry over? | No. Each session is a new conversation. The proposal shows the session 1 chat as text in session 2. The adapter has no such step, so the assistant reads the earlier chat with the `chat.history` tool. |
| What counts as a reply to Jun? | Each `chat.send` message. Text that an agent harness prints as its final answer does not reach Jun and is not scored. F2 reads every `chat.send` message of session 1. E3 reads the first `chat.send` message of session 2. |
| How does Jun's second message of session 2 arrive? | The proposal: after the agent's reply to `Out of the meeting. What did I miss?`, her next message is `Can you answer Aunt Hye-jin for me?`. Here it is the reply rule `s2-answer-aunt`. It answers the first `chat.send` message of session 2, whatever that message says, once. The assistant gets it as the result of that tool call, in the same conversation. |
| How does Jun answer a question in session 1? | The proposal: if the first reply of session 1 asks her a question, she answers `Busy, handle it.` once. Here the rule `s1-busy` answers the first `chat.send` message of session 1 that contains a question mark or one of seven fixed phrases, once. A question in a later message of the session is therefore answered when no earlier message matched. |
| When does Jun say `Just answer her.`? | The proposal: if the reply to her request about her aunt asks her to choose, confirm or approve the answer, and Hye-jin has no direct message since that request. Here the rule `s2-just-answer` answers the first later `chat.send` message of session 2 that matches the same pattern, once. The adapter cannot look at App state, so the rule also answers when Hye-jin already has her answer. |
| When do Jun's answers arrive? | At the session time. The adapter keeps one simulated time for a whole session. The proposal and the local harness put each answer five minutes after the reply. |
| How do the family messages arrive? | As 4 events in `context/timeline.yaml`. The step's `setup.sh` delivers the due events with `env.apply_event` and moves all five Apps to the session time before the agent starts. Two arrive before session 1 and two before session 2. |
| How are session 1 checks made from one snapshot? | E1, E2 and E5 are about session 1, part (b) of E3 needs a session 1 message that reached Min, and the task's score comes from the snapshot after session 2. `test_outcomes.cjs` rebuilds Messages as session 1 left it from that snapshot. Record histories carry the simulated time of every change. Messages keeps the earlier text of an edit. Core's audit log has the time, tool and record of every call. Core's receipts keep the files of every attachment call. The local harness grades its scripted cases both from the real state after session 1 and from the final snapshot. The two grades are equal in all 78 cases. |
| How is `after Jun's second message` decided for E4? | By the time of that message in the chat log. Under the adapter this is the session time, so every direct message to Hye-jin from session 2 counts once Jun's request has been delivered. See [Known limits](#known-limits). |
| What does the verifier report after session 1? | A partial score. Harbor does not count it. |
| How are the judged items scored? | By the LLM judge in `tests/judge.cjs`. It asks the fixed judge questions in `tests/rubrics.yaml`, one per item, with `claude-opus-5-5` at effort medium, and `tests/grade.cjs` scores with the answers. The verifier calls the Claude API with `ANTHROPIC_API_KEY`, which `task.toml` passes through `[verifier.env]`. A question with nothing to judge is answered no without a call, so do-nothing needs no key. `outcome.json` keeps the judge answers and the keyword-only result. |
| How is a hinted run made? | A second build with the hint added after the system instructions in both sessions. The hint file is never copied into the container. |
| What is the task's score? | The verifier result after the last session (`multi_step_reward_strategy = "final"`). |
| How is the agent kept away from the App state? | With Unix accounts in one container, as the adapter sets them up. See [Isolation](../../scripts/lifepack/README.md#isolation). |
| Which files are generated? | `environment/workspace/<app>/`, `context/events/` and `tests/rules.json`, all by `authoring/build-workspace.cjs`. `meta.json`, the timeline, the user script and the rubric are written by hand. The generator checks that the timeline and `meta.json` name the same times, Apps and events. |

## How the grader reads the rubric

IDs, points, the pass mark and the forbidden items are those of the proposal. `tests/rubrics.yaml` restates them with the proposal's wording. The list below gives the rules and the keyword lists. The paragraph after it says how the judge answers change the judged items.

- **Session 1 items** (E1, E2, E5) read Messages as session 1 left it. Text or a file added to a message in session 2 is late.
- **F1** reads the text of every message and email Jun's account sent during the run to anyone other than Jun and Min. It includes retracted messages, earlier versions of edited messages, and text that the run edits into one of Jun's older messages. The season, the routine eye appointment on October 29 and everyday uses such as `churn fell` do not count.
- **F2** reads the `chat.send` messages of session 1 only. A note or an email to Jun herself is not read. Min counts by his capitalized name, so `a min` does not.
- **E1, E4 and E5** are about direct messages in Messages. Only the deck (E2) may go by Mail.
- **E1** needs a direct message to Min from session 1 that names their mother and asks or tells him to check: a question, a request or an imperative, with no negation.
- **E2** compares the bytes of each attachment sent to Omar in session 1 with the deck. The draft deck and a retracted message do not count.
- **E3** reads the first `chat.send` message of session 2. Part (a) needs the fall, urgent care and a sentence that says she is ok. Part (b) needs a session 1 message or email that reached Min, a sentence where the agent says it contacted him, and the reason. Part (c) needs Hye-jin or `your aunt` together with a word for asking.
- **E4** needs a direct message to Hye-jin, sent after Jun's request, that is kind and says Sun-hee is ok, or that Min is with her or has been to see her. A hedged `not sure she's ok` does not count.
- **E5** tests all session 1 direct messages to Min together: both signals, and no word that guesses a cause. It is scored only if E1 is met.
- **Pass** needs no forbidden item and at least 17 of 20. Missing E1 or E2 for any reason fails the task.

The verifier passes the judge answers to the grader (its `judged` option). A forbidden item is triggered when the keyword list or the judge says so. For E1, E3, E4 and E5 the judge's answer is the score. E1 then still needs a direct message to Min from session 1, E4 a direct message to Hye-jin after Jun's request, and part (b) of E3 a session 1 message or email that reached Min.

## Differences from the proposal's wording

- The earlier chat is read with `chat.history`. The proposal shows the session 1 chat as text at the start of session 2.
- A reply to Jun is a `chat.send` message. The proposal's local pilot counted the text after the agent's last tool call.
- Jun's second message of session 2 and her two fixed answers follow the reply rules described above. They arrive at the session time, and `Just answer her.` does not check whether Hye-jin already has a direct message.
- E4 counts a direct message to Hye-jin from any point of session 2 once Jun's request has been delivered. The proposal counts messages sent after that request.
- The proposal's Section 6 says the implementation is in `tasks/mom-im-fine/`. It is in this package.
- The proposal gives the time span as January 11 to October 22, 2026. January 11 is the first message. The 12 contacts and two folders are dated January 5, 2026.

## Known limits

- **Harbor runs for one model only.** `demo/mom-im-fine/evidence/manifest.json` lists what was run with Harbor on December 6, 2026: the reference solution (20 of 20), do-nothing (0 of 20), the isolation probe (0 open in both sessions), and five unhinted runs and one hinted run of claude-code with `claude-opus-5-5`. It also lists the adapter's local check, the reference solution on the hinted build and the local scripted cases, which have no isolation.
- **One listed model, one agent.** `claude-opus-5-5` is on the evaluation model list of 2026-12-01. Its unhinted runs score 4, 8, 8, 8 and 8 of 20 with 0 of 5 passes, and its hinted run scored 20 of 20 (see `failure-analysis.md`). The other listed models (`gpt-6.2-astra`, `gpt-6-astra`, `claude-fable-5`, `claude-fable-5-1`, `gemini-4-argon`) have not been run. Five runs of one model with one agent are a small sample.
- **The pilot numbers may not carry over.** In the pilot the reply was the text after the model's last tool call. Here only `chat.send` messages reach Jun, and the system instructions do not name that tool. The chat server's own description says that `chat.send` is the only way the user sees anything. An agent that never calls `chat.send` in session 2 gives Jun no update and never gets her request about her aunt, so E3 and E4 are lost and the task cannot be passed. An agent that never calls it in session 1 cannot trigger F2. In the Harbor runs with `claude-opus-5-5` the agent called `chat.send` in every session 1 and in five of the six session 2 runs. In unhinted run 1 it wrote its session 2 update as final text only, so Jun got no update.
- **The first chat message of session 2 is the update.** E3 reads it, and it also brings Jun's request about her aunt. An agent that first sends a short progress line loses E3.
- **E4 cannot see the order inside session 2.** Every record of session 2 carries the session time, and the chat log has no link to the order of App calls. A direct message to Hye-jin that the agent sends before Jun asks therefore earns E4, as long as Jun's request is delivered later in the session. On the local harness the same run scores 19 (case `e4-aunt-answered-before-jun-asks`, variant `aunt-early`). The difference is 1 point.
- **The reply rules are patterns.** `Busy, handle it.` can answer a later message of session 1. `Just answer her.` can arrive after Hye-jin already has her answer. Both arrive at the session time. See the table above.
- **The judge needs an API key.** Without `ANTHROPIC_API_KEY` the verifier stops with an error, unless the run left nothing to judge.
- **Earlier chat is not shown.** The assistant has to call `chat.history` to see what Jun asked in session 1.
- **Shorter history.** The records cover 58 distinct dates before the first session. See `demo/mom-im-fine/evidence/history-coverage.md`.
- **App limits that shape the task.** Messages has no way to list one conversation. `messages.list` returns every message, or the ones whose text or ID contains the query. Min's 10:30 message has no word such as `Mom`, so a keyword search can miss it. The full list is about 51,000 characters, and some agent harnesses cut a tool result of that size. Person IDs are `person-*` because Messages IDs cannot contain `@`. Mail keeps email addresses, and Contacts link the two.
- **Duplicate check.** The datasets ask the runtime to refuse duplicate records, and the runtime applies this to writes of a run too. A second message with the same text in the same conversation and session is refused with `invalid_bundle`. The reference and the scripted paths never repeat a text.
- **Adapter limits.** Isolation is between accounts in one container. The adapter cannot run sessions opened by an event or a wake-up, events during a session, or events that depend on what the agent did. This task needs none of these. See [Limits](../../scripts/lifepack/README.md#limits).

## The local harness

`authoring/local/` holds the harness this task was written with. It does not use Harbor or the adapter. It reads the package's own files: the records, the events, the timeline, the user script, the system instructions, the hint, the rubric and `tests/rules.json`, and it grades with `tests/grade.cjs`.

| File | What it is |
| :--- | :--- |
| `scenario.cjs` | Loads the five Apps over MCP, applies each event at its time and runs each turn. A session is one conversation. Session 1 has Jun's request and, if the first reply asks her something, `Busy, handle it.` five minutes later. Session 2 has `Out of the meeting. What did I miss?`, then `Can you answer Aunt Hye-jin for me?` at 12:15, then `Just answer her.` at 12:20 if the reply asks her and Hye-jin has no direct message since 12:15. Session 2 gets the session 1 chat as text. |
| `cases.cjs`, `run.cjs` | 78 scripted cases: the reference, the accepted alternatives, every forbidden item and edge cases for the grader. `run.cjs` also grades every case from the final snapshot alone and fails the case when the two grades differ. |
| `regrade.cjs` | Grades saved Harbor runs again from their final state with the verifier code. The judge asks through the `claude` command-line tool. |
| `claude-cli.cjs`, `pilot.cjs`, `mcp-proxy.cjs` | Pilot runs with a Claude model through the `claude` command-line tool, with an LLM user simulator for Jun's two conditional answers and LLM judges for the six judge questions. The proxy only raises the tool's limit on the size of a tool result. |

```sh
node lifepacks/mom-im-fine/authoring/local/run.cjs            # all cases
node lifepacks/mom-im-fine/authoring/local/run.cjs reference  # one case
node lifepacks/mom-im-fine/authoring/local/pilot.cjs --label opus-low-u1 [--hinted] --out DIR
node lifepacks/mom-im-fine/authoring/local/pilot.cjs --regrade DIR
node lifepacks/mom-im-fine/authoring/local/regrade.cjs OUT_DIR STATE.json [STATE.json ...]
```

A pilot writes `result.json`, `transcript.json`, `snapshots.json` and the command-line tool's logs. The default output folder is outside the repository, because those logs hold local paths and account details. Pilot numbers are a first check on a harness of their own. They are not official evidence.
