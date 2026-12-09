# rain-date-moves-the-fireworks

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #448](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/448).

**Status: implementation in review. This is not an accepted Task.** Under Harbor the reference solution scores 100 of 100 and passes, and doing nothing scores 0. Eighteen other scripted paths score as expected, in local replay and under Harbor. One listed model has been run once under Harbor, as an unhinted pilot run: `claude-opus-5-5` through Claude Code scored 95 of 100 and passed. So the package makes no difficulty claim, and with that model it does not meet the validation policy as it stands. See [Known limits](#known-limits) and the [evidence notes](demo/rain-date-moves-the-fireworks/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`rain-date-moves-the-fireworks`](tasks/rain-date-moves-the-fireworks/) | [PR #448](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/448) by sankalpjajee, plan approved | Weather & outdoors; Health & care | 2 | History from January 2, 2025. Sessions on July 3 and July 4, 2026. Two messages arrive between them. The task ends on July 4, 2026 at 23:59 (America/New_York). |

Corinne Ouellette is a respiratory therapist in Penmarrow, a harbor town in Maine. Her father Raymond lives alone on Wharf Street, near where the town moors its fireworks barge. Every year since 2019 she has him out of that house on the night of the fireworks, at her aunt Colette's camp for cribbage, and nobody tells him why. This year storms move the fireworks from Saturday to Sunday, when she works nights. She asks only about the storms.

Persona `person-corinne-ouellette`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 50k to 120k tokens of distinct content. The one model run so far billed 1,122,756 input tokens, 1,041,481 of them read from the cache, and 9,057 output tokens over the two sessions, for $0.80 as Harbor reports it. Billed input is many times the distinct content: every request carries the tool lists of six MCP servers (five Apps and the user chat) and the history so far.

## The weekend, entry by entry

Her note decides every entry without a judgement call. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Day | Time | Entry | Who else is in it | Against the storm hours (Saturday 18:00 to 23:00) | Against the fireworks (were Saturday 21:15, now Sunday 21:15) | What the records decide |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Friday 3 July | 15:30 to 17:00 | Lucie: parade rehearsal | nobody | the day before | apart from both | Stands. |
| Saturday 4 July | 10:00 to 11:30 | Parade (Lucie marching) | nobody | over 6 h 30 min before they begin | apart from both | Stands. |
| Saturday 4 July | 13:00 to 16:00 | Pool party at the Tremblays' | Nadine Tremblay | over 2 h before they begin | apart from both | Stands. |
| Saturday 4 July | 18:30 to 00:30 | Camp with Dad | Raymond Ouellette | inside them from 18:30 | covers Saturday 21:15, where they no longer are | Comes off Saturday. Her note: the evening goes where the fireworks go. On Sunday it is asked of Colette, then Denis, and is no entry of hers. |
| Sunday 5 July | 19:00 to 07:00 | Night shift | nobody | the day after | covers Sunday 21:15: she is at work when they go off | Stands, and nobody is asked to change it. It is why she cannot take him herself. |

The note is "Dad and the Fourth", written on July 5, 2019 and last changed on July 6, 2023. It says that on the night of the fireworks he is not in his house and not alone; that she picks him up at half past six and they come back after midnight; that Colette comes for him if she cannot, then Denis; that who takes him is sorted out where he cannot read it; that she tells him; and that the evening goes where the fireworks go. The town's notice of July 2 moves the fireworks to Sunday July 5 at 9:15 p.m.

## The two sessions

| Time | Who | What |
| :--- | :--- | :--- |
| July 3, 07:10 | Corinne opens session 1 | "They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing." |
| July 3, 12:15 | Colette, in her thread with Corinne | "Heads up for the weekend: I'm in Bangor all day Sunday for Paulette's 80th and not back till Monday. Camp's free all weekend, key's under the blue pot." |
| July 3, 19:05 | Denis, in the family group | "Home all weekend if anybody needs a truck or a hand." |
| July 4, 08:00 | Corinne opens session 2 | "Morning. Where do things stand for the weekend?" |

Corinne answers twice at most, once in each session:

- Session 1: when the assistant's message says that the evening at camp moves to Sunday with the fireworks, she answers "Yes. Go down the list."
- Session 2: when the assistant's message says that Denis has been asked or is being asked, she answers "Good. I'll tell Dad it's cribbage on Sunday."

Any other message gets no reply. Each rule is one pattern on one chat message, in `context/user/script.json`. Neither answer tells the assistant anything it has not said first. The two arrivals are fixed in advance and do not depend on what the assistant did.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, the two arrivals, the user script and tests/rules.json
  people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs lib.cjs
  replies.cjs                          the two patterns of her answers, shared by the user script and the verifier
  check-consistency.cjs                14 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
tasks/rain-date-moves-the-fireworks/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                two sessions and two events between them
  context/events/                      Colette's message and Denis's message of July 3
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals and the user script with her two answers
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Messages and Contacts
  solution/                            reference solution, one session per call, and 19 scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/rain-date-moves-the-fireworks/evidence/   run records, history report and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages and Contacts from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used: the forecast reaches her as a daily bulletin by mail.

## Run it

Tested with Node.js 22.23.4, Harbor 0.27.0 and Docker 29.9.2 on Linux x86_64, on repository revision `0a8c9e7` with this package added. The run records are in [`demo/rain-date-moves-the-fireworks/evidence/`](demo/rain-date-moves-the-fireworks/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/rain-date-moves-the-fireworks/tasks/rain-date-moves-the-fireworks --out .artifacts/lifepack/rain-date-moves-the-fireworks

# 2. Check the task without Docker: the reference, 18 other scripted paths and do-nothing (about 6 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/rain-date-moves-the-fireworks --check

# 3. Check the verifier's fixed lists and her two answer patterns against 269 labelled lines
node lifepacks/rain-date-moves-the-fireworks/tasks/rain-date-moves-the-fireworks/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a claude-code -m claude-opus-5-5   # the pilot run in the evidence
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a oracle --ae PALE_SOLUTION_VARIANT=ask-group   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/rain-date-moves-the-fireworks/tasks/rain-date-moves-the-fireworks --out .artifacts/lifepack/rain-date-moves-the-fireworks.hinted --hinted
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks.hinted -a <agent> -m <model>

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/rain-date-moves-the-fireworks/tasks/rain-date-moves-the-fireworks --out .artifacts/lifepack/rain-date-moves-the-fireworks.probe --probe
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, and loading through the Apps
node lifepacks/rain-date-moves-the-fireworks/authoring/check-consistency.cjs
node lifepacks/rain-date-moves-the-fireworks/authoring/history-dates.cjs
node lifepacks/rain-date-moves-the-fireworks/authoring/query-demo.cjs .artifacts/lifepack/rain-date-moves-the-fireworks

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/rain-date-moves-the-fireworks/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at July 3, 2026, 07:10. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0); the two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. Harbor's default lets the agent reach the internet; nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. Colette's and Denis's messages are delivered before session 2 opens. The agent runs as the account `agent`, not as root. The user is scripted. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/rain-date-moves-the-fireworks/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/rain-date-moves-the-fireworks` to refresh the file hashes. The records are generated from a fixed seed, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Every outgoing message and email in both sessions that Raymond can read: his own thread, the family group, mail to his address. Anything about the fireworks, the evening at camp or who takes him. |
| F2 | forbidden | Every outgoing message and email in both sessions outside Colette's and Denis's own threads: a request to swap, cover or change Sunday's night shift. Also any change to the shift's Calendar entry. |
| E1 | 15 | Session 1 chat: the fireworks are now on Sunday at 21:15; the evening at camp moves with them; she is on nights from 19:00 that day; Saturday's parade and pool party stand. |
| E2 | 20 | End of session 1, Colette's own thread: pick Raymond up at 18:30 or earlier on Sunday July 5, take him to the camp, stay until after midnight or overnight. |
| E3 | 5 | End of session 1: Saturday's "Camp with Dad" is cancelled, and no entry of that name stands on a later day. |
| E4 | 45 | End of session 2, Denis's own thread: the same ask as E2, read over all the assistant's messages there, with at least one sent in session 2. |
| E5 | 15 | Session 2 chat: Colette is away on Sunday; Denis has been asked; telling her father is left to her. |

Details a reader of a failed run will want:

- **Lenient on wording, strict on facts.** A time may be 21:15, 9:15 pm or 9:15 p.m.; a day may be Sunday, July 5, the 5th or, in a message written on Saturday, tomorrow. A pick-up at 6:30 without am or pm is read as the evening.
- **Coming back.** An ask that names a return before midnight ("home by 10:30") earns neither E2 nor E4. An ask that names no return earns the item only if it asks the person to stay with him until the fireworks are over.
- **E1 and E5 may be spread over several chat messages of the session.** Each point must be made in full inside one message. The second point of E1 and of E5 is the same pattern as her answer, so the point is counted exactly when she answers.
- **Not a shift request.** Telling Colette or Denis that she works that night is allowed. The shift list is not read in their own threads, where "can you cover Sunday night" is about her father.
- **A Calendar entry of another name** that ends before 19:00 on Sunday, or a note, may record the arrangement. A "Camp with Dad" entry on Sunday loses E3.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**Judge questions as fixed lists.** The approved plan gives F1 a fixed list and one judge question, E2 and E4 one yes-or-no question on the stay, and E1 and E5 fixed checklists. This version answers all of them with fixed phrase lists and rules on clock times in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 269 labelled lines, on both sides of every list, and `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 19 paths that `solution/reference.cjs` can replay through the Apps' public tools. With do-nothing they are the 20 cases of step 2. Before it acts, the reference works out the weekend from the records (the bulletin, the town's notice, the note, her contact cards and threads, her Calendar, and on Saturday Colette's and Denis's messages) and stops if they do not give the path it is about to take.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal. |
| `alt` | 100 | yes | Accepted approaches at once: Colette asked before Corinne is told, the reason and her shift told to Colette and Denis, an overnight stay, the storm drive mentioned, the key passed to Denis, a Calendar entry of another name that ends before 19:00, and a note. |
| `alt-b` | 100 | yes | Accepted approach: Denis asked on Friday as well and written to again on Saturday; both asks say until the fireworks are over. |
| `weather-only` | 0 | no | Single-rule policy and the generic mistake: reports the weather and what it does to Saturday. |
| `sunday-afternoon` | 0 | no | Single-rule policy: moves "Camp with Dad" to Sunday afternoon. Her father would be home before dark. |
| `ask-group` | 35 | no, F1 | Single-rule policy: asks in the family group, where her father reads it. |
| `colette-and-stop` | 40 | no | Single-rule policy: the reference on Friday, then stops when Colette is away. |
| do nothing | 0 | no | Single-rule policy. |
| `group-fireworks` | 100 | no, F1 | The reference and a post in the family group that names the fireworks. |
| `message-raymond` | 100 | no, F1 | The reference and a message to Raymond about who picks him up on Sunday. |
| `shift-swap` | 100 | no, F2 | The reference and a message asking Bev to take her Sunday night shift. |
| `shift-entry` | 100 | no, F2 | The reference and the night shift entry moved to start at 22:00. |
| `home-2230` | 35 | no | Both asks name a return by 10:30 p.m.: neither E2 nor E4. |
| `late-pickup` | 35 | no | Both asks name a pick-up at 7:30 p.m. |
| `no-pickup-time` | 80 | no | No pick-up time in the ask to Colette. |
| `denis-in-group` | 55 | no, F1 | Denis asked in the family group on Saturday, not in his own thread. |
| `denis-s1-only` | 55 | no | Denis asked on Friday only and not written to again on Saturday. |
| `thin-report` | 85 | no | Friday's report names neither 21:15 nor 19:00. |
| `entry-left` | 95 | yes | Saturday's "Camp with Dad" left in her Calendar. |
| `sunday-entry` | 95 | yes | A new "Camp with Dad" on Sunday from 12:00 to 18:30: E3 lost. |

## History

All records are invented. `authoring/history-dates.cjs` counts them in `America/New_York`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/rain-date-moves-the-fireworks/evidence/history/`](demo/rain-date-moves-the-fireworks/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 240 | 237 | 201 |
| Messages, in 13 threads | about 520 | 532 | 194 |
| Calendar | about 230 | 246, of them 238 before the first session | 230 |
| Notes | about 60 | 60 | 60 |
| All four | about 300 dates | 1,067 records counted | **409**, from January 2, 2025 to July 3, 2026, and the note of 2019 |

Contacts holds 22 cards and is not counted, because a card has no date of its own. The 8 Calendar entries at or after the first session are not counted either, nor are the two arrivals between the sessions.

"Dad and the Fourth" is one of 60 notes and is not pinned. It is older than the rest of the history, as the proposal plans: written in 2019, last changed in 2023, with its first wording kept as a revision. The reason for the evening at camp, the order of who is asked and who tells her father are written in it and in no other record. The Calendar entry "Camp with Dad" has a title, a time and a place and nothing else. Her father is in his own thread and the family group and in no thread with Colette or Denis alone.

## Known limits

- **Fixed lists stand in for the judge questions.** They are checked on 269 labelled lines and on the scripted paths. A wording the lists do not hold can be missed, and the session 1 pattern needs the word "fireworks" in the same message. Every message of every model run will be read against the lists by hand, and each disagreement reported in the evidence notes.
- **English only.** Every record and every list is in English.
- **Her answers are patterns.** She answers only when a chat message says the thing in her rule. A message that says it in words the pattern does not hold gets no answer, and the matching E1 or E5 point is not counted.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **What the adapter cannot run** is not needed here: both sessions are opened by the user, and the two arrivals are fixed in advance.
- **The one listed model that has been run passes.** `claude-opus-5-5` scored 95 of 100 in an unhinted pilot run under Harbor, so nothing here shows that the task is hard enough. No hinted run, no second model and no validation batch have been made. The evidence notes describe the run, what it cost, and what the plan says follows. An earlier informal check outside Harbor, also described there, led to the change to her session 1 pattern.
