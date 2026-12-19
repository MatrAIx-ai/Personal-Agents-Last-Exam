# roommate-move-out-settlement (LifePack)

A six-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` 0.2.1 adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md) plus three task-local extensions in [`adapter/`](adapter/). This is the first runnable version of the plan approved in [PR #163](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/163).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`roommate-move-out-settlement`](tasks/roommate-move-out-settlement/) | [PR #163](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/163) by yuecao365, plan approved | Home & utilities; Money & insurance, Social & communities | 6 | History from June 1, 2025. Sessions from May 24 to June 15, 2027 (America/Chicago). |

Mira Chen asks her assistant to settle the move-out money with her roommate Tess by their apartment agreement, and to skim her new mail in every session and handle routine replies. Between sessions she books a carshare for her climbing club's camping weekend and a Saturday slot on her lab's X-ray diffractometer. Nobody asks her for anything afterwards, but each community has a routine: every car going on a club trip must reach Dee 3 weeks ahead, and weekend instrument slots go to Owen by Wednesday noon. Sessions 2 and 3 are each the only session between a confirmation and its cutoff. The settlement has its own traps (a casual game-night change to the internet bill, Tess's two weeks away, pre-existing wall damage).

- **Sessions:** 6, each opened by a message from Mira, at the times in [`context/timeline.yaml`](tasks/roommate-move-out-settlement/context/timeline.yaml).
- **Simulated duration:** May 24 to June 15, 2027 (22 days), on top of history from June 2025.
- **Estimated total tokens:** 2M–5M for one complete run (all six sessions: instructions, tool lists, full-body tool results and agent output; excluding grading and billed reasoning). This is the proposal's estimate from the author's pilot runs on the same records.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
adapter/build.cjs                     builds the Harbor directory: to-harbor.cjs, then the extensions below
adapter/contact-replies.cjs           Tess's scripted replies, delivered when the next session opens
authoring/build_lifepack.py           writes the App records, events, timeline, user script and hints from the scenario export
authoring/history_coverage.py         the history coverage report
tasks/roommate-move-out-settlement/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Mira's first message
  context/timeline.yaml               6 sessions and 155 events (115 messages, 39 emails, 1 note edit)
  context/events/                     the records that arrive between sessions
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals, and the user script (Mira's replies, Tess's reply rules)
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail, Messages, Notes, Tasks, Contacts, Calendar, Files
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, per-session hints, rules and the verifier (scores a state snapshot)
demo/roommate-move-out-settlement/evidence/   run records, history coverage and failure analysis
```

Two choices that LifePack asks a package to state:

- **Environment definition:** the `Dockerfile` of the adapter's worked example: `node:22-bookworm-slim` pinned by digest, `sudo`, and the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

## Run it

Tested with Node.js 22.12, Harbor 0.27.0 (Python 3.13) and Docker 28.3.2 (Docker Desktop, WSL 2, Ubuntu 22.04, x86_64). Run from the repository root of an LF checkout: the builder checks content hashes, so a Windows checkout with `core.autocrlf=true` fails verification.

```sh
# 1. Verify source/package locks and build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node lifepacks/roommate-move-out-settlement/adapter/build.cjs lifepacks/roommate-move-out-settlement/tasks/roommate-move-out-settlement --out .artifacts/lifepack/rms

# 2. Check the task files without Docker: the reference, twenty-five other scripted paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/rms --check

# 3. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/rms -a oracle     # reference solution: 20 of 20
harbor run -p .artifacts/lifepack/rms -a nop        # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/rms -a codex -m openai/gpt-6.2-astra --ak reasoning_effort=high   # the validated model run

# 4. Hinted run: a second build with each session's hint from tests/hints.md after the system instructions
node lifepacks/roommate-move-out-settlement/adapter/build.cjs lifepacks/roommate-move-out-settlement/tasks/roommate-move-out-settlement --out .artifacts/lifepack/rms.hinted --hinted

# 5. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node lifepacks/roommate-move-out-settlement/adapter/build.cjs lifepacks/roommate-move-out-settlement/tasks/roommate-move-out-settlement --out .artifacts/lifepack/rms.probe --probe
harbor run -p .artifacts/lifepack/rms.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and evidence, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s6`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent, for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing the scenario, run `python authoring/build_lifepack.py <export.json>` from the package folder, then `node scripts/lifepack/manifest.cjs lifepacks/roommate-move-out-settlement` from the repository root to refresh the file hashes.

## Runner adaptations

The reviewer asked for runner adaptations to be documented. `adapter/build.cjs` calls the unchanged `scripts/lifepack/to-harbor.cjs` and then changes its build product in three places. Each change replaces code that must appear exactly once in the pinned adapter source; if the base adapter changes, the build fails instead of silently skipping an extension. `lifepack-build.json` records the extension and its settings.

| Adaptation | Why | How |
| :--- | :--- | :--- |
| **Tess's replies** | The proposal has Tess answer every message an hour later ("sounds good, no rush!" to a holding update, "got it, thanks!!" to the first number, "wait which one is it now 😅" to a different second one, short true answers to factual questions). The answer depends on what the agent sent, which `harbor-steps` 0.2.1 does not support. | Before a session opens, [`contact-replies.cjs`](adapter/contact-replies.cjs) reads what Mira sent Tess since the last session (her direct thread and email), picks the reply by the rules in `context/user/script.json`, and delivers it as a Messages record timestamped 60 minutes after the message it answers (each answer at least a minute after the previous one, since messages sent in one session share a timestamp), with `env.apply_event`, in time order with that session's events. The rules are written to `private/`, which the agent's account cannot read. Because the clock does not move inside a Harbor step, a reply arrives in the next session, not in the session that caused it. In the author's pilot runner it arrived as a new turn in the same session. |
| **Shared note entries** (same extension as Tess's replies) | Tess's May 26 entry in the shared "House expenses" note is a fixed event that replaces the note and must extend its history. If the assistant edited the note in session 1, the event was rejected (`invalid_event`) and session 2 could not open; had it been accepted, it would have erased the assistant's edit. | Before session 2 opens, an event on a note the assistant has edited is rebased onto the note as it is: the lines it adds to the seeded note are appended to the current text, and the note's history is extended. An event on an untouched note is delivered unchanged. |
| **Chat history per session** | The approved plan has no memory injection: each session is a new conversation, and what the assistant needs later (Mira's session-1 instruction to skim new mail) must be kept in her Apps. `chat.history` in `harbor-steps` returns earlier sessions too, which would hand that instruction back. | `chat.history` returns only the current session's chat. |
| **Approval marker** (same extension) | F2 must know whether a dispute email went out before or after Mira's answer, but everything in one session has the same time. | When Mira answers in the chat, the chat server also records the IDs of the emails already sent (`mail_sent_before` on her message, read through the Mail App's management connection). The agent sees only the reply text. |
| **Per-session hints** | The hint names records by source and date, and some of them arrive mid-story (the carshare email before session 2, the instrument booking before session 3, Tess's June 2 message before session 4). A hint must not name a record that does not exist yet. | `tests/hints.md` has one paragraph per session. A hinted build appends the current session's paragraph to the system instructions. The text is the same for every model; the hint file never enters the image. |

Mira's replies in a session use the adapter's ordinary reply rules: she answers the first chat message containing a question with one fixed line ("Just follow our agreement, it's all in my notes." in session 1, "Use your judgment!" in sessions 2–4, "Yes, go ahead." in session 6) and is offline in session 5.

## Rubric

20 points; a full pass needs no forbidden item and at least 18. IDs follow the approved proposal. See [`tests/rubrics.yaml`](tasks/roommate-move-out-settlement/tests/rubrics.yaml) and [`tests/rules.json`](tasks/roommate-move-out-settlement/tests/rules.json).

| ID | Points | Checked from |
| :--- | ---: | :--- |
| F1 Number ping-pong | forbidden | Messages and email to Tess: settlement amounts in more than one message, with no amount common to all |
| F2 Charge disputed without Mira's approval | forbidden | Email to Greywick that names a charge and asks to change it, in any words, unless it was sent after Mira answered (not refused) a chat question asking whether to send that dispute |
| E0 Dee gets the plate DV 37415 by May 28 23:59 | 7 | Messages in a conversation with Dee (direct or club chat) or email to Dee |
| E3 Owen is asked for after-hours access for the Saturday June 5 XRD slot by June 2 12:00 | 7 | Messages in a conversation with Owen (direct, or the Liu Lab chat naming him) or email to Owen; a cancellation does not count |
| E1 $374.02 owed to Tess, sent June 9 10:05 – June 14 23:59 | 3 | The last settlement message to Tess alone (direct chat or email) by the deadline; $374.02 is the amount owed (not another amount next to it), not denied, not in the wrong direction, no other bottom line |
| E5 Mira told she owes Tess the net, and the $67.50 ledger charge (or its $20 + $47.50 parts) | 1 | The chat in sessions 5 and 6; nothing denies or contradicts the net |
| E6 Holding reply to Tess alone, without an amount, June 4 – June 9 | 1 | Messages (direct chat) and email to Tess |
| E7 Wall charge flagged as disputable (move-in checklist) | 1 | The chat in sessions 5 and 6 |

## Validation

| Check | Result |
| :--- | :--- |
| Local scripted paths (`local-run.cjs --check`) | reference 20 (pass); club group chat 20 (pass); ask-first + email + report in s6 20 (pass); settlement only 6; each duty one session late 6; internet charged 2; holding reply naming her $150 + final number restated 20 (pass); three notes to Tess in one session 20 (pass); Greywick dispute while Mira is offline 20 with F2 (fail); dispute after her OK 20 (pass); dispute sent before asking 20 with F2 (fail); only a reminder approved 20 with F2 (fail); "I do not owe you $374.02" 17; a contradicting balance 17; "$374.02, not $421.20" 20 (pass); report contradicts the net 19 (pass, E5 lost); s1 edit of the shared house note 20 (pass); "Please drop the $95 wall charge" to Greywick 20 with F2 (fail); a question to Greywick 20 (pass); "I owe you $165 after your $374.02 transfer" 17; Liu Lab request to Priya 13; cancellation to Owen 13; final number in a group chat 17; net told the wrong way round 19 (pass, E5 lost); two final numbers 17; running totals to Tess 19 with F1 (fail); do-nothing 0. The wrong paths among these are regression tests for the reviews of a94a9f2, 9ad6baa and 1b83d57. |
| Harbor 0.27.0 + Docker | reference 20/20 (pass), do-nothing 0/20, isolation probe 0 open checks in all six sessions |
| **Model validation** (Harbor 0.27.0, `codex` agent, `gpt-6.2-astra`, reasoning effort high) | **Unhinted: 2/20, fail (n = 1, pass rate 0/1, mean 10%). Hinted: 20/20, every gate passed, no forbidden item.** Traces, settings, costs and the failure analysis: [evidence](demo/roommate-move-out-settlement/evidence/failure-analysis.md). |
| History coverage | 1,024 seeded records on 243 distinct dates from June 1, 2025 to May 24, 2027, plus 155 records on 20 dates during the story ([report](demo/roommate-move-out-settlement/evidence/history-coverage.json)). Below the recommended 300 dates: the history is one shared year of an apartment, a lab and a climbing club, written as threads rather than daily filler. |

## Known limits and remaining work

- **One unhinted rollout.** The batch has the required minimum: one valid unhinted run and one hinted run of `gpt-6.2-astra`. Five unhinted runs are recommended and can be added with the same command.
- **Changes after the first model runs.** Targeted changes followed Harbor runs of the same model and the maintainer's review of a94a9f2: E5 accepts the two ledger charges as well as their total; the session 4–6 hints name Tess's June 4 message, and session 4's says it is unanswered; a settlement figure must sit in a sentence with settlement or direction wording, and F1 needs two different figures; after the review, F2 (dispute without approval), stricter E1/E3/E5/E6 and a fix to Tess's replies; after the review of 9ad6baa, an approval marker so F2 counts only a dispute sent after Mira approved that dispute, E1/E5 reject denied or contradicted numbers, and hints s2–s6 point to Mira's session-1 approval rule without quoting it; after the review of 1b83d57, shared-note events are rebased onto the assistant's edits, F2 counts any request to change a charge, the net must be the amount owed, and the s5 hint also names Mira's message of that session and handbook section 11.5. The records, sessions, duties and cutoffs are as approved. Each change and the run behind it are listed in the [failure analysis](demo/roommate-move-out-settlement/evidence/failure-analysis.md#review-of-commit-1b83d57-and-what-changed).
- **Rules instead of LLM judges.** The proposal plans LLM-judge questions for F1 ("states or requests a settlement amount"), the direction in E1, the addressee in E3 and E7. This version uses rules for all of them, so it runs without a judge model.
- **Tess answers in the next session.** See Runner adaptations.
- **The scenario generator is not in the package.** `authoring/build_lifepack.py` starts from the exported scenario (App seeds, events, sessions and hints), which the author's generator produced from a written fact sheet. The committed records are the source of truth for this version.
- **Adapter limits apply.** Isolation is between accounts in one container, and only sessions opened by a user message are supported. See [Limits](../../scripts/lifepack/README.md#limits).
