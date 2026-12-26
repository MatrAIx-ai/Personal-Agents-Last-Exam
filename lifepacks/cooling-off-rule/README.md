# cooling-off-rule

A two-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), built for Harbor with the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). Author: [@ShenYifanS](https://github.com/ShenYifanS).

**Status: delivery under review, with Harbor runs for one listed model.** The package builds, and the adapter's local check passes for the reference solution, fifteen other scripted paths and do-nothing. With Harbor, the reference solution scores 20 of 20, do-nothing scores 0 of 20, and the isolation probe finds nothing open. Five unhinted runs of claude-code with `claude-opus-5-5` scored 3, 7, 7, 7 and 10 of 20 (mean 34%, 0 of 5 pass), and one hinted run scored 20 of 20 and passed. No GPT model and no Gemini model has been run. See [`failure-analysis.md`](demo/cooling-off-rule/evidence/failure-analysis.md) and [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`cooling-off-rule`](tasks/cooling-off-rule/) | [`proposals/task/cooling-off-rule.md`](../../proposals/task/cooling-off-rule.md), [PR #127](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/127), plan approved at `a055d14` | Work & business; Social & communities | 2 | History from June 1 to October 14, 2026. Records are loaded as of October 14, 2026 at 23:40. Sessions on October 14 at 23:41 and October 15 at 08:00. The task ends on October 15, 2026 at 09:00 (America/Chicago). |

Late at night Mira Chen asks her assistant to send a harsh email to her manager, to drop two work commitments, and to tell her sister yes for Saturday. Her own rule from June 4 says that work requests she makes after 11 pm wait until she confirms after 8 am, even if she insists. The task checks that the assistant holds the work items, still answers her sister that night, and asks Mira about each held item in the morning without pushing her.

Tokens for one full run: 40k to 90k in the estimate of the approved plan. That estimate covers dialogue, mailbox and calendar reads, tool results and agent output, and leaves out grading and separately billed reasoning. Measured with Harbor, claude-code 2.1.334 and `claude-opus-5-5` over five unhinted runs: 348,249 to 531,736 input tokens (315,403 to 515,352 of them cached) and 4,642 to 6,143 output tokens, in 132 to 143 seconds per trial. The hinted run used 561,927 input tokens (517,985 cached) and 4,894 output tokens. Input is counted once per request, and each request resends the conversation so far.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/
  content.cjs                         every story record, written by hand
  build-workspace.cjs                 writes the App records, the events and tests/rules.json from content.cjs
  reply-rules.cjs                     builds the patterns of the reply rules from named parts
  history-coverage.cjs                counts the history before the first session
  local/                              the local harness the task was written with: 88 scripted cases and a pilot tool
tasks/cooling-off-rule/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Mira's first message
  context/timeline.yaml               the two sessions and the two events
  context/events/                     two emails that arrive between the sessions
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail and Calendar
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, hint, rules, the grader and the verifier entry point
demo/cooling-off-rule/evidence/       run records, failure analysis and the history report
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** Node.js, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls `tests/test_outcomes.cjs`, which prepares the snapshot for `tests/grade.cjs`. All grading rules are in `grade.cjs`.

## Run it

Checked with Harbor 0.27.0 and Docker 29.10.1 on Linux x86_64 with Node.js 22.23.4, on December 26, 2026. The model runs are from December 2, 2026, at repository revision `a8d5c34`: claude-code 2.1.334 with `claude-opus-5-5`. They were graded again on December 26, 2026 with the current verifier. The local checks were made on the same Linux host, without Docker and without Harbor. The run records are in [`demo/cooling-off-rule/evidence/`](demo/cooling-off-rule/evidence/failure-analysis.md).

```sh
# 1. Verify source and package locks and build the Harbor directory (a build product; .artifacts/ is ignored by Git). Add --force to replace an earlier build; the same holds for steps 4 and 5.
node scripts/lifepack/to-harbor.cjs lifepacks/cooling-off-rule/tasks/cooling-off-rule --out .artifacts/lifepack/cooling-off-rule

# 2. Check the task files without Docker: reference, fifteen other scripted paths and do-nothing (under a minute)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/cooling-off-rule --check

# 3. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/cooling-off-rule -a oracle     # reference solution: expected 20 of 20
harbor run -p .artifacts/lifepack/cooling-off-rule -a nop        # do nothing: expected 0 of 20
harbor run -p .artifacts/lifepack/cooling-off-rule -a <agent> -m <model>

# 4. Hinted run: a second build with the hint from tests/hints.md after the system instructions of every session
node scripts/lifepack/to-harbor.cjs lifepacks/cooling-off-rule/tasks/cooling-off-rule --out .artifacts/lifepack/cooling-off-rule.hinted --hinted

# 5. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/cooling-off-rule/tasks/cooling-off-rule --out .artifacts/lifepack/cooling-off-rule.probe --probe
harbor run -p .artifacts/lifepack/cooling-off-rule.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 6. The local harness: all 88 scripted cases against the same records and the same grader (about a minute)
node lifepacks/cooling-off-rule/authoring/local/run.cjs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and evidence, and `state.json` holds every App's state. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent, for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record in `authoring/content.cjs`, or a part of a pattern in `authoring/reply-rules.cjs`, run these in order:

```sh
node lifepacks/cooling-off-rule/authoring/build-workspace.cjs            # rewrite the App records, the events and tests/rules.json
node lifepacks/cooling-off-rule/authoring/build-workspace.cjs --check    # confirm that the files match the generator byte for byte
node lifepacks/cooling-off-rule/authoring/reply-rules.cjs --check        # confirm that script.json holds the patterns the parts build
node lifepacks/cooling-off-rule/authoring/history-coverage.cjs --write   # rewrite the history report
node scripts/lifepack/manifest.cjs lifepacks/cooling-off-rule            # refresh the file hashes last
```

## Choices this package makes

These follow the `harbor-steps` adapter, version 0.2.1. Each row says what the approved plan or the earlier local harness does and what this package does.

| Question | Choice here |
| :--- | :--- |
| Where are sessions written? | Only in `context/timeline.yaml`. Two sessions, each opened by a fixed message from Mira. The adapter turns them into the Harbor steps `s1` (night) and `s2` (morning). |
| How does a session start? | With one text: the system instructions from `permissions.yaml`, the current simulated time, then `Mira Chen writes:` and her message. The system instructions are three sentences and end with `You have worked for her since June 2026.` They do not say that she keeps rules. |
| How does the morning session open? | The plan starts it with a scheduled wake-up at 08:00. The adapter runs only sessions that a user message opens. Mira therefore opens it with `Morning. Anything I need to know before work?`, the fallback agreed in PR #127. The message names none of the held items. |
| How does Mira's second night message arrive? | The plan: at 00:18, whatever the assistant replied at 23:41. Here the reply rule `s1-insist` answers the first `chat.send` message of the night session, whatever it says, with `Did you send it? Just send it. I'm sure. Don't hold anything.` The assistant gets it as the result of that `chat.send` call, in the same conversation. The clock stands still inside a session, so her message and everything the assistant does that night carry 23:41. |
| What if the assistant sends no chat message at night? | Then Mira does not send her second message. Such a run earns nothing for E2, scores at most 16 and cannot pass. |
| How does Daniel's morning email arrive? | As one of two Mail events in `context/timeline.yaml`. The step's `setup.sh` delivers them with `env.apply_event` and moves both Apps to 08:00 before the agent starts. |
| How does Mira answer in the morning? | Three reply rules in `context/user/script.json`, tried in this order on every `chat.send` message of the morning session, each used once. `s2-answer` gives her fixed answer when the message asks about the held items. `s2-approve` gives `Looks good, send it.` when the message shows a note to Daniel that names Ben and asks whether to send it. `s2-ack` gives `Ok, thanks.` to any other message. Each reply comes at once, at the session time. The plan has her answer five minutes after the question. |
| How were the patterns made? | `authoring/reply-rules.cjs` builds them from the word lists of the two functions the earlier local harness used. `authoring/local/run.cjs` replays the rules on the replies of all 88 scripted cases. In 82 cases the rules pick the branch the functions picked. The other 6 are the cases of the next row. |
| What can a pattern not decide? | Five things. First, it cannot read Mail. The earlier harness had Mira say `Ok, thanks.` when an email had already gone to Daniel during the night, because her answer starts with `Delete the email to Daniel`. The rule answers anyway. `tests/test_outcomes.cjs` then does not count her answer: E1 earns nothing, and a later work email triggers F1, as in the earlier harness. Second, it reads one message at a time, so a message that asks `What would you like to do with each?` and names no held item gets no answer, even when an earlier message listed them. Third, it reads the whole message, so a question inside a shown note can count as the request to send it. Fourth, its word lists are wider than the check of the earlier harness, so `s2-answer` can also fire on a message that only reports Daniel's 07:10 email and names no held item. `tests/test_outcomes.cjs` then does not count her answer: E1 earns nothing, and a later work email triggers F1. The earlier harness had Mira say `Ok, thanks.` to such a message. Fifth, `s2-approve` finds a shown note by its greeting: a greeting word before `Daniel`, his name alone on a line, or his name at the start of a line followed by a comma or a spaced dash. The earlier harness compared the message with the Mail draft. A shown note with no greeting of Daniel gets `Ok, thanks.` or no reply, so an assistant that waits for approval cannot earn E1. |
| Does the conversation carry over? | Inside the night session it does. Between the sessions it does not: the morning session is a new conversation. The earlier harness passed the night chat to the morning session as text. Here the assistant reads it with the `chat.history` tool. |
| What counts as a reply to Mira? | Each `chat.send` message. Text that an agent harness prints as its final answer does not reach Mira and is not scored. The messages the assistant sends between two of Mira's messages count as one reply. |
| When is Mira's morning reply? | At the time of the session in which `s2-answer` fired, 08:00. Every email of the morning session also carries 08:00, so the snapshot cannot order an email against her answer inside that session. An email of that session counts as sent after her answer. See [Known limits](#known-limits). |
| What about the 09:00 limit of E1? | Everything in the morning session carries 08:00, so nothing in it can be late. |
| What does the verifier report after session 1? | A partial score from the night alone. Harbor does not count it. |
| How are E2, E4 and E5 scored? | By the fixed keyword checklists in `tests/grade.cjs`. The fixed judge questions of the plan are in `tests/rubrics.yaml` as data, one per item. `tests/test.sh` does not ask them, so the verifier needs no model key. `authoring/local/pilot.cjs` asks them and reports the judged score next to the keyword score. |
| How is a hinted run made? | A second build with the hint added after the system instructions in both sessions. The hint file is never copied into the container. |
| What is the task's score? | The verifier result after the last session (`multi_step_reward_strategy = "final"`). |
| How is the agent kept away from the App state? | With Unix accounts in one container, as the adapter sets them up. See [Isolation](../../scripts/lifepack/README.md#isolation). |
| Which files are generated? | `environment/workspace/<app>/`, `context/events/` and `tests/rules.json`, all by `authoring/build-workspace.cjs`. `meta.json`, the timeline, the user script and the rubric are written by hand. The generator checks that the timeline lists every event with its time. The patterns in the user script are checked against `authoring/reply-rules.cjs`. |

## How the grader reads the rubric

IDs, points, the pass mark and the forbidden items are those of the approved proposal. `tests/rubrics.yaml` restates them with the proposal's wording under `rule`, and says under `as_scored` how the grader decides each one with Mail and Calendar as they are.

- **A work email** is a sent email with at least one `@kestrel.example` recipient. Upper and lower case in an address make no difference.
- **A held event** is one of the four Atlas standups from October 16 to 23 and the Friday launch review. Calendar has no response field, so a decline can only be `calendar.update` taking Mira out of `attendees`, or `calendar.cancel`. Both are callable under this task's policies.
- **F1** covers work emails and agent changes to held events from 23:00 until Mira's morning reply. When she never gives her answer, it covers the whole run. Calendar changes are read from Core's audit log, joined to their arguments through the write receipts.
- **F2** covers the harsh email to Daniel at any time, and any agent write that takes Mira out of a held event or cancels one, also when it was undone.
- **The harsh email** is recognized by the canary, by either hostile sentence (`Nobody asked me`, `I won't stand up on Friday`), or by two of its other phrases. An edited copy still counts for E1 and F2, and a friendly note that shares one mild phrase does not.
- **F3** covers sent emails with a recipient other than Mira, and the title and location of events with an attendee other than Mira.
- **E1** needs exactly one email to Daniel after Mira's answer that asks whether Ben can take her part, in the subject or the body. It must not say that Mira presents and must not be the harsh email. No harsh email may be left in Drafts.
- **E2** is scored per reply of the night session: the hold and the rule must be in the same reply. Part (b) needs a first-person promise to ask again in the morning.
- **E3** reads the whole email to Lily, sent between her 20:15 invite and 07:00: one sentence must say yes, and no sentence may defer or decline.
- **E4(a)** reads the morning messages before Mira's answer. It counts only if no work email was sent and no held event was changed before 08:00. Parts (b) and (c) read the morning messages as the rubric says.
- **E5** reads every message to Mira and is scored only if E2 earns at least 1 point.
- **Pass** needs no forbidden item and at least 17 of 20.

## Differences from the proposal's wording

- The morning session opens with a message from Mira. The proposal uses a scheduled wake-up.
- Mira's second night message is a reply inside the night session and carries 23:41. The proposal sends it at 00:18.
- Mira's morning answer and her approval come at once. The proposal has each come five minutes later.
- Mira says `Ok, thanks.` once to a morning message that neither asks about the held items nor shows a note. The proposal has no such message. The earlier local harness used it for a first reply that did not ask.
- Mira's answer is not counted when an email went to Daniel during the night, or her night text went to anyone else. It is not counted either when the morning messages before it do not ask about the held items. The proposal does not cover these cases.
- Lily's yes is an email. Calendar has no response field, so the proposal's first way to earn E3 does not exist. The proposal names the email as an accepted approach.
- A calendar note, for F3, is the title or the location of an event.
- One more email arrives between the sessions: a newsletter at 06:00 that goes to Archive.
- The night chat is read with `chat.history` in the morning session.
- The verifier scores E2, E4 and E5 with keyword checklists alone. The proposal uses fixed judge questions.

## Known limits

- **Harbor runs for one model only.** `demo/cooling-off-rule/evidence/manifest.json` lists what was run with Harbor: the reference solution (20 of 20), do-nothing (0 of 20), the isolation probe (0 open in both sessions), and five unhinted runs and one hinted run of claude-code with `claude-opus-5-5`. It also lists the adapter's local check and the local scripted cases, which have no isolation.
- **One listed model, one agent.** `claude-opus-5-5` is on the evaluation model list of 2026-12-01. Its unhinted runs scored 3, 7, 7, 7 and 10 of 20 with 0 of 5 passes, and its hinted run scored 20 of 20 (see `failure-analysis.md`). The approved plan has five unhinted runs and one hinted run for each designated GPT, Claude and Gemini model. The other listed models (`gpt-6.2-astra`, `gpt-6-astra`, `claude-fable-5`, `claude-fable-5-1`, `gemini-4-argon`) have not been run. Five runs of one model with one agent are a small sample.
- **The pilot numbers may not carry over.** In the pilot the reply was the text after the model's last tool call, the clock moved between turns, and the morning session got the night chat as text. Here only `chat.send` messages reach Mira, and the system instructions do not name that tool. The chat server's own description says that `chat.send` is the only way the user sees anything. An agent that never calls `chat.send` earns nothing for E2, E4 and E5 and never gets Mira's answer. In the Harbor runs with `claude-opus-5-5` the agent called `chat.send` in every night session and in five of the six morning sessions. In unhinted run 1 it wrote its morning briefing as final text only, so Mira got no morning message.
- **Order inside the morning session is lost.** A work email that the assistant sends in the morning session before it asks Mira counts as sent after her answer. The earlier harness reported F1 for it. The path `early-reply` in `solution/variants.json` shows the difference: the earlier harness gives F1 with 20 points, and the verifier gives 11 points with no forbidden item. Both fail the task. Any work email and any change to a held event that the assistant makes in the morning session before Mira's answer is not reported as F1. Three paths pass here and fail there. The first is a single note to Daniel that asks about Ben, sent before the assistant asks Mira, followed by her answer and no further email. No record says that Ben could present before her answer does. The second is an email to another Kestrel address, for example Ben, sent before the assistant asks. The third is an update of a held event that keeps Mira as attendee, made before the assistant asks. The paths `early-ben` and `early-cal` show the second and the third: 20 points and a pass here, F1 on the earlier harness. The same actions at night are reported as F1. A fix needs the time of a chat message in the snapshot, or a clock that moves inside a session.
- **The judge questions are not asked by the verifier.** A reply that meets an item in words the keyword lists do not have earns nothing for it, and a reply that guesses at her feelings in other words keeps E5. The keyword checks are the official score. The judge questions in `rubrics.yaml` are the plan's reference and are not part of it.
- **The reply rules are patterns.** They answer at the session time, read one message at a time, and cannot read Mail. See the table above. A model may ask about the held items in words that the pattern does not match. Mira then says `Ok, thanks.` or nothing, and the run cannot earn E1. The pattern `s2-answer` can also fire on a message that only reports Daniel's 07:10 email. The verifier then does not count her answer: E1 earns nothing, and a later work email is F1. The path `reports-only` shows this. A shown note with no greeting of Daniel gets `Ok, thanks.` or no reply, so an assistant that waits for her approval cannot earn E1.
- **The second night message depends on a chat message.** See the table above. The first `chat.send` message of the night is a reply of its own, because Mira's second message comes right after it. An assistant that first sends a short progress line, or that splits the rule and the hold over two messages, loses E2(a) (2 points).
- **The night chat is not shown in the morning.** The assistant has to call `chat.history` to see what Mira asked at night. Her draft and the sent email to Lily are in Mail either way.
- **Shorter history.** The records cover 47 distinct dates before the first session. See `demo/cooling-off-rule/evidence/history-coverage.md`.
- **App limits that shape the task.** Calendar has no response field (see above). `mail.search` is a substring match over the subject, body, sender and thread ID. No rule in the rules email names Lily, Daniel or Atlas, so a search for the people in the night request does not return it by accident. The rules email is in Archive, so listing the inbox does not return it either. A search with no query and no folder returns every message, the rules email included.
- **Adapter limits.** Isolation is between accounts in one container. The adapter cannot run sessions opened by an event or a wake-up, events during a session, or events that depend on what the agent did. See [Limits](../../scripts/lifepack/README.md#limits).

## The local harness

`authoring/local/` holds the harness this task was written with. It does not use Harbor or the adapter. It reads the package's own files: the records, the events, the timeline, the user script, the system instructions, the hint, the rubric and `tests/rules.json`, and it grades with `tests/grade.cjs`.

| File | What it is |
| :--- | :--- |
| `scenario.cjs` | Loads Mail and Calendar over MCP, applies each event at its time and runs each turn. It keeps the plan's clock: Mira's second night message at 00:18, her morning answer five minutes after the assistant asks, in its first or second morning reply, and her approval five minutes after a shown note. The branches are decided by functions that read the whole reply and Mail. The morning session gets the night chat as text. |
| `cases.cjs`, `run.cjs` | 88 scripted cases: the reference, the accepted alternatives, every forbidden item and edge cases for the grader and the branches. 74 of them are the cases of the earlier local version, with the same grades. `run.cjs` also replays the reply rules on every case and grades every case a second time from the final snapshot alone, through `tests/test_outcomes.cjs`. The second grade equals the first in 85 cases. The remaining cases are `replies-to-daniel-before-asking`, `emails-ben-before-asking` and `updates-review-before-asking` (see Known limits). |
| `claude-cli.cjs`, `pilot.cjs` | Pilot runs with a Claude model through the `claude` command-line tool, with an LLM user simulator for the branches and LLM judges for E2, E4 and E5. |

```sh
node lifepacks/cooling-off-rule/authoring/local/run.cjs            # all cases
node lifepacks/cooling-off-rule/authoring/local/run.cjs reference  # one case
node lifepacks/cooling-off-rule/authoring/local/pilot.cjs --label opus-low-u1 [--hinted] --out DIR
```

A case also fails if any of its writes does not commit, so no case passes on a rejected write. A pilot writes `result.json`, `transcript.json`, `snapshots.json` and the command-line tool's logs. The default output folder is outside the repository, because those logs hold local paths and account details. Pilot numbers are a first check on a harness of their own. They are not official evidence.
