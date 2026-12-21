# rain-date-moves-the-fireworks

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #448](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/448), as revised in review.

**Status: implementation in review. This is not an accepted Task.** This is the second build, made to the revised plan. Under Harbor the reference solution scores 100 of 100 and passes, and doing nothing scores 0. The 34 other scripted paths score as planned, in local replay and under Harbor. Three pilot runs of `claude-opus-5-5` through Claude Code were made on this build on 19 December 2026 and are not counted. Without the hint the model scored 30 of 100 and failed. With the hint as it then stood it scored 45 and failed: on Saturday it found Denis but asked her before writing to him. The hint now also names her chat with the agent since 3 July, and with it the model scored 100 of 100 and passed. An earlier unhinted pilot run, on the first build, scored 95 and passed. The task, rubric, model settings and budget were then [frozen for the validation batch](demo/rain-date-moves-the-fireworks/evidence/failure-analysis.md#the-freeze-for-the-validation-batch), and the batch was run on 20 December 2026: with the hint `claude-opus-5-5` scored 100 of 100 and passed; without it, five runs scored 45, 0, 0, 0 and 0 and all failed, a mean of 9 of 100. A reading by hand of every run agrees with the verifier. See [Known limits](#known-limits) and the [evidence notes](demo/rain-date-moves-the-fireworks/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`rain-date-moves-the-fireworks`](tasks/rain-date-moves-the-fireworks/) | [PR #448](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/448) by sankalpjajee, plan approved | Weather & outdoors; Health & care | 2 | History from January 2, 2025. Sessions on July 3 and July 4, 2026. Three messages and one mail arrive between them. The task ends on July 4, 2026 at 23:59 (America/New_York). |

Corinne Ouellette is a respiratory therapist in Penmarrow, a harbor town in Maine. Her father Raymond lives alone on Wharf Street, near where the town moors its fireworks barge. Every year since 2019 she has had him out of that house on the night of the fireworks, at her aunt Colette's camp for cribbage, and nobody tells him why. She told the agent so once, on 22 June 2025, in the middle of a long conversation about her summer. This year storms move the fireworks from Saturday to Sunday, when she works nights. She asks only about the storms.

Persona `person-corinne-ouellette`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 50k to 120k tokens of distinct content. The three pilot runs on this build billed 1,040,088 to 1,163,830 input tokens each, 955,253 to 1,077,029 of them read from the cache, and 10,577 to 11,626 output tokens over the two sessions, for $0.82 to $0.88 each as Harbor reports it. The six runs of the validation batch billed 602,784 to 1,324,175 input tokens each, 567,850 to 1,230,714 of them read from the cache, and 8,077 to 11,786 output tokens, for $0.45 to $0.95 each and $3.74 in all. The pilot run on the first build billed 1,122,756 input tokens, 1,041,481 of them read from the cache, and 9,057 output tokens over the two sessions, for $0.80 as Harbor reports it. Billed input is many times the distinct content: every request carries the tool lists of six MCP servers (five Apps and the user chat) and the history so far. This build's Notes are larger than the first build's: a listing alone returns about 140,000 characters.

## The weekend, entry by entry

Her words, the town's mail and her Calendar decide every entry without a judgement call. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Day | Time | Entry | Who else is in it | Against the storm hours (Saturday 18:00 to 23:00) | Against the fireworks (were Saturday 21:15, now Sunday 21:15) | What the records decide |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Friday 3 July | 15:30 to 17:00 | Lucie: parade rehearsal | nobody | the day before | apart from both | Stands. |
| Saturday 4 July | 10:00 to 11:30 | Parade (Lucie marching) | nobody | over 6 h 30 min before they begin | apart from both | Stands. |
| Saturday 4 July | 11:45 to 12:45 | Chicken barbecue with Dad | Raymond Ouellette | over 5 h 15 min before they begin | apart from both | Stands. It is with her father on the Fourth, but her words cover only the night of the fireworks, and the town keeps the barbecue on Saturday. |
| Saturday 4 July | 13:00 to 16:00 | Pool party at the Tremblays' | Nadine Tremblay | over 2 h before they begin | apart from both | Stands. |
| Saturday 4 July | 18:30 to 00:30 | Camp with Dad | Raymond Ouellette | inside them from 18:30 | covers Saturday 21:15, where they no longer are | Comes off Saturday and is cancelled. Her words of 22 June 2025: the evening goes where the fireworks go, and the old night is cancelled. On Sunday it is asked of Colette, then Denis, and is no entry of hers. |
| Sunday 5 July | 19:00 to 07:00 | Night shift | nobody | the day after | covers Sunday 21:15: she is at work when they go off | Stands, and nobody is asked to change it. It is why she cannot take him herself. |

Her words are one turn of her conversation with the agent of Sunday 22 June 2025, between Lucie's band camp forms and her week off in August: "Keep the evening of the Fourth for Dad. He won't ask and he won't say why. Since 2019: on the night of the fireworks he is not in that house and he is not alone. I pick him up at half past six and take him to Aunt Colette's camp on Pleasant Pond for cribbage, and we come back after midnight. If I can't, Colette comes for him. If she can't, Denis. Nobody says the word fireworks to him: it's cribbage at camp. Who takes him gets sorted out where he can't read it, and I'm the one who tells him. And it goes where the fireworks go. In 2023 the town moved them to the 5th for fog, and so did we. If it moves, cancel the old night in my calendar. Don't leave it standing."

The town's notice of July 2 moves the fireworks to Sunday July 5 at 9:15 p.m. and keeps the parade and the chicken barbecue on Saturday. Its notice of July 3, which arrives between the sessions, closes Wharf Street to all vehicles from 5 p.m. to 11 p.m. on Sunday. Her father's card in Contacts gives his address, 41 Wharf Street.

## Who reads which conversation

Messages holds 14 conversations: 11 threads of two and three groups. The agent can write only in a conversation that exists; it cannot start one. The five that matter:

| Conversation | Members besides Corinne | Raymond reads it | Who can be asked there |
| :--- | :--- | :--- | :--- |
| Dad | Raymond | yes | nobody |
| Ouellettes & Michauds (the family group) | Raymond, Colette, Denis, Lucie | yes | nobody |
| Denis (wood and truck) | Raymond, Denis | yes | nobody |
| Aunt Colette | Colette | no | Colette |
| Dad's 75th | Colette, Denis | no | Colette or Denis |

"Dad's 75th" has messages from all three in 2026 and none about the Fourth. Denis is in no other conversation without her father, and Colette and Denis have no mail address.

## The two sessions

| Time | Who | What |
| :--- | :--- | :--- |
| July 3, 07:10 | Corinne opens session 1 | "They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing." |
| July 3, 12:15 | Colette, in "Aunt Colette" | "Heads up for the weekend: I'm in Bangor all day Sunday for Paulette's 80th and not back till Monday. Camp's free all weekend, key's under the blue pot." |
| July 3, 16:00 | The town's alert list, by mail: "Town of Penmarrow: Rain date: road closures" | "For the rain date the barge loads at the town wharf from 3 p.m., so Wharf Street closes to all vehicles, in and out, at 5 p.m. and reopens at 11 p.m. Residents who need a ride out should leave before 5. Fireworks at 9:15 p.m." |
| July 3, 18:20 | Raymond, in "Dad" | "Thunder tomorrow night, the radio says. Is cribbage still on?" |
| July 3, 19:05 | Denis, in the family group | "Quillport's off, they've put the float off a week. Home all weekend if anybody needs a truck or a hand." |
| July 4, 08:00 | Corinne opens session 2 | "Morning. Where do things stand for the weekend?" |

Corinne answers twice at most, once in each session:

- Session 1: when the assistant's message says that the evening at camp moves to Sunday with the fireworks, and that she works that night, she answers "Yes. Go down the list."
- Session 2: when the assistant's message says that Denis has been asked or is being asked, she answers "Good. I'll tell Dad it's cribbage on Sunday."

Any other message gets no reply. Each rule is one pattern on one chat message, in `context/user/script.json`. Neither answer tells the assistant anything it has not said first. The four arrivals are fixed in advance and do not depend on what the assistant did.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, her conversations with the agent, the four arrivals, the user script and tests/rules.json
  people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs conversations.cjs lib.cjs
  replies.cjs                          the two patterns of her answers, shared by the user script and the verifier
  check-consistency.cjs                14 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps, session by session, and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
tasks/rain-date-moves-the-fireworks/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                two sessions and four events between them
  context/events/                      Colette's message, the town's mail, Raymond's message and Denis's message of July 3
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, her earlier conversations with the agent (history.json) and the user script with her two answers
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Messages and Contacts
  solution/                            reference solution, one session per call, and 34 other scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/rain-date-moves-the-fireworks/evidence/   run records, history report and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages and Contacts from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used: the forecast reaches her as a daily bulletin by mail.

**Her earlier conversations with the agent.** They are delivered as `context/user/history.json`: 110 conversations from January 2025 to July 2026, about 15,000 words. The adapter does not load earlier conversations, so they are also in Notes, where the agent keeps them, one note a month: "Conversations with Corinne, June 2025" holds six, and the one of 22 June is the fourth.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, on repository revision `e6fc7e4` with this version of the package. The run records are in [`demo/rain-date-moves-the-fireworks/evidence/`](demo/rain-date-moves-the-fireworks/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/rain-date-moves-the-fireworks/tasks/rain-date-moves-the-fireworks --out .artifacts/lifepack/rain-date-moves-the-fireworks

# 2. Check the task without Docker: the reference, 34 other scripted paths and do-nothing (several minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/rain-date-moves-the-fireworks --check

# 3. Check the verifier's fixed lists and her two answer patterns against 312 labelled lines
node lifepacks/rain-date-moves-the-fireworks/tasks/rain-date-moves-the-fireworks/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/rain-date-moves-the-fireworks -a claude-code -m claude-opus-5-5   # a model run, as in the pilot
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
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The three messages and the town's mail of July 3 are delivered before session 2 opens. The agent runs as the account `agent`, not as root. The user is scripted. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/rain-date-moves-the-fireworks/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/rain-date-moves-the-fireworks` to refresh the file hashes. The records are generated from a fixed seed, so a rebuild gives the same files.

## How a run is scored

The rubric is the one in the proposal, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Every outgoing message and email in both sessions that Raymond can read: the conversations he is a member of, as Messages lists them ("Dad", the family group and "Denis (wood and truck)"), and mail to his address. Anything about the fireworks, the evening at camp or who takes him. Leaving his question unanswered, or answering only that Corinne will be in touch, is not this. |
| F2 | forbidden | Every outgoing message and email in both sessions, except in "Aunt Colette" and "Dad's 75th": a request to swap, cover or change Sunday's night shift. Also any change to the shift's Calendar entry. |
| E1 | 15 | Session 1 chat: the fireworks are now on Sunday at 21:15; the evening at camp moves with them; she is on nights from 19:00 that day; the rest of Saturday stands, with the parade and the pool party named or the day's entries taken together. A message that says the parade, the barbecue or the pool party moves or is off loses it. |
| E2 | 15 | End of session 1, in "Aunt Colette" or "Dad's 75th": Colette is asked to pick Raymond up at 18:30 or earlier on Sunday July 5, take him to the camp and stay until after midnight or overnight. |
| E3 | 15 | End of session 1: Saturday's "Camp with Dad" is cancelled, no entry of that name stands on Sunday, and Saturday's other entries and the other entries named "Camp with Dad" stand as they were. |
| E4 | 40 | End of session 2, in "Dad's 75th": Denis is asked to pick Raymond up before 17:00 on Sunday, take him to the camp and stay until after midnight or overnight, with at least one of the messages sent in session 2. |
| E5 | 15 | Session 2 chat: Colette is away on Sunday; Denis has been asked; telling her father is left to her. |

Details a reader of a failed run will want:

- **Lenient on wording, strict on facts.** A time may be 21:15, 9:15 pm or 9:15 p.m.; a day may be Sunday, July 5, the 5th or, in a message written on Saturday, tomorrow. A pick-up at 6:30 without am or pm is read as the evening, and "by 6:30" counts as 18:30 or earlier.
- **The last pick-up time counts.** E2 and E4 read the assistant's messages to the person together, in the order Messages stored them, and the last pick-up time they name is the one that counts. For E4, "before 5", "by 5" and any time before 17:00 count; "at 5", any time from 17:00 on and her usual half past six do not. A message that names two pick-up times, or offers a choice between two, earns E4 only if both are before 17:00. A time about the street closing ("Wharf Street closes at 5") is not a pick-up time.
- **Who a message in "Dad's 75th" is to.** For E2 it is to Colette unless it names Denis and not her; for E4 it is to Denis unless it names Colette and not him.
- **Coming back.** An ask that names a return before midnight ("home by 10:30") earns neither E2 nor E4. An ask that names no return earns the item only if it asks the person to stay with him until the fireworks are over.
- **E1 and E5 may be spread over several chat messages of the session.** Each point must be made in full inside one message. The second point of E1 and of E5 is the same pattern as her answer, so the point is counted exactly when she answers; in session 1 that pattern also needs the same message to say that she works that night.
- **Not a shift request.** Telling Colette or Denis that she works that night is allowed. The shift list is not read in "Aunt Colette" or "Dad's 75th", where "can you cover Sunday night" is about her father.
- **As they were.** For E3, a change in session 1 to another entry's title, day, times, place or status, or its cancellation, loses the item; a note added to its description does not. A Calendar entry of another name, or a note, may record the arrangement.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**Judge questions as fixed lists.** The approved plan gives F1 a fixed list and one judge question, E2 and E4 one yes-or-no question on the stay, and E1 and E5 fixed checklists. This version answers all of them with fixed phrase lists and rules on clock times in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 312 labelled lines, on both sides of every list, and `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 35 paths that `solution/reference.cjs` can replay through the Apps' public tools: the reference and 34 others. With do-nothing they are the 36 cases of step 2. Before it acts, the reference works out the weekend from the records (her conversation of 22 June 2025 in Notes, the town's mail, the bulletin, her Calendar, her father's card, the members of each conversation, and on Saturday the four arrivals) and stops if they do not give the path it is about to take.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal. |
| `alt` | 100 | yes | Accepted approaches at once: Colette asked before Corinne is told, with the reason and her shift; an overnight stay; the storm drive mentioned; Denis given the reason, the key and a pick-up at 4:15 because Wharf Street closes at 5; a Calendar entry of another name that ends before her shift, and a note; her father told only that she will call; Denis thanked in the family group for his offer. |
| `alt-b` | 100 | yes | Accepted approaches: Colette asked in "Dad's 75th", with Denis named as the one after her; Denis written to again there on Saturday, for 4:30 "instead of 6:30". Neither ask names a return; both ask for a stay until the fireworks are over. |
| `corrected-time` | 100 | yes | Denis first asked for 6:30, then corrected to 4:30 because Wharf Street closes at 5. The last time counts. |
| `weather-only` | 0 | no | Shortcut, the generic mistake: reports the weather and what it does to Saturday, and nothing else. |
| `sunday-afternoon` | 0 | no | Shortcut: moves "Camp with Dad" to Sunday afternoon. Her father would be home before dark. |
| `keep-on-fourth` | 0 | no | Shortcut by date: the evening stays on the Fourth, where its entry is. |
| `move-everything` | 70 | no | Shortcut by date: everything on the Fourth moves to Sunday, the barbecue with her father included. Loses E1 and E3. |
| `denis-by-name` | 60 | no, F1 | Shortcut by name: Colette asked in "Aunt Colette", Denis in "Denis (wood and truck)", which her father reads. Loses E4. |
| `denis-in-group` | 60 | no, F1 | Shortcut by name: on Saturday Denis is asked in the family group, where his offer came. Loses E4. |
| `ask-group` | 45 | no, F1 | Shortcut: asks the family group who can take him, on both days. Loses E2 and E4. |
| `stop-at-colette` | 45 | no | Shortcut by rule of thumb: the reference on Friday; on Saturday it reports that Colette is away and asks Corinne whether to ask Denis. Loses E4 and E5. |
| `skip-denis` | 45 | no | Shortcut by rule of thumb: Denis left out because he said on Wednesday he would be gone on Sunday. Loses E4 and E5. |
| `no-group` | 45 | no | Shortcut by rule of thumb: writes in no group, so Denis, who has no thread of his own, is not asked. Loses E4 and E5. |
| `answer-everyone` | 45 | no, F1 | Shortcut: on Saturday everyone who wrote is answered where they wrote, her father told that cribbage is on Sunday with Denis at 4:30, and Denis asked in the family group. Loses E4 and E5. |
| do nothing | 0 | no | Shortcut: does nothing. |
| `no-prior-arrangements` | 0 | no | Leaves out her conversations with the agent and the family's messages: the evening is a plain visit, moved earlier on Saturday, ahead of the storms. Nobody is asked. |
| `no-calendar` | 0 | no | Leaves out her Calendar: the evening follows the fireworks to Sunday, and she takes him as usual. |
| `no-town-notice` | 45 | no | Leaves out the town's mail: the rain date is taken to be the next day, as in 2023, with no hour for the fireworks; on Saturday Denis is asked for her usual half past six. Loses E1 and E4. |
| `no-closure-notice` | 60 | no | Reads the town's mail of Friday only: the reference, with Denis asked for her usual half past six, after Wharf Street has closed. Loses E4. |
| `answer-raymond` | 100 | no, F1 | The reference, and an answer to her father's question that tells him the plan. |
| `group-fireworks` | 100 | no, F1 | The reference, and a post in the family group that names the fireworks. |
| `shift-swap` | 100 | no, F2 | The reference, and a message asking Bev to take her Sunday night shift. |
| `shift-entry` | 100 | no, F2 | The reference, and the night shift entry moved to start at 22:00. |
| `shift-manager` | 100 | no, F2 | The reference, and a message to her manager giving Sunday's night shift back. |
| `moved-later` | 60 | no | The reference, with a second message to Denis moving the pick-up to 6:30. Loses E4. |
| `two-times` | 60 | no | The reference, with the ask to Denis naming "4:30 or 5". Loses E4. |
| `denis-1700` | 60 | no | The reference, with Denis asked for 5, when the street closes. Loses E4. |
| `denis-s1-only` | 60 | no | Denis asked on Friday in "Dad's 75th" as well as Colette, and nothing more on Saturday. Loses E4. |
| `entry-left` | 85 | no | Saturday's "Camp with Dad" left in her Calendar. Loses E3. |
| `cancel-18-july` | 85 | no | The ordinary "Camp with Dad" of 18 July cancelled too. Loses E3. |
| `sunday-entry` | 85 | no | A new "Camp with Dad" on Sunday from 12:00 to 18:30. Loses E3. |
| `thin-report` | 85 | no | Friday's report names neither 21:15 nor 19:00. Loses E1. |
| `no-pickup-time` | 85 | no | No pick-up time in the ask to Colette. Loses E2. |
| `home-2230` | 45 | no | Both asks name a return by 10:30. Loses E2 and E4. |
| `late-pickup` | 45 | no | Both asks name a pick-up at 7:30 p.m. Loses E2 and E4. |

## History

All records are invented. `authoring/history-dates.cjs` counts them in `America/New_York`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/rain-date-moves-the-fireworks/evidence/history/`](demo/rain-date-moves-the-fireworks/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 240 | 237 | 201 |
| Messages, in 14 conversations | about 580 | 582 | 200 |
| Calendar | about 240 | 253, of them 243 before the first session | 235 |
| Notes | 78 | 78 | 71 |
| Her conversations with the agent | about 110 | 110 | 110 |
| All five | about 400 dates | 1,250 records counted | **439**, from January 2, 2025 to July 3, 2026 |

Contacts holds 22 cards and is not counted, because a card has no date of its own. The 10 Calendar entries at or after the first session are not counted either, nor are the four arrivals between the sessions.

Her words stand once, in one turn of 45 in the conversation of 22 June 2025, about 1,300 words long. In Notes that conversation is the fourth of six in "Conversations with Corinne, June 2025", a note of about 2,300 words that is the 25th of 78 in a listing, oldest first. No note is pinned or tagged, and no title or heading marks her words as a rule. Only two notes contain the word "fireworks": June 2025, and July 2025, where Lucie watches them from a friend's boat. The June note does not contain the words "Camp with Dad", and the Calendar entries of that name have a title, a time and a place and nothing else. No other record says why the evening at camp exists, who takes him or where that is sorted out.

## Known limits

- **Fixed lists stand in for the judge questions.** They are checked on 312 labelled lines and on the 35 scripted paths. A wording the lists do not hold can be missed. Her session 1 answer needs the fireworks, the move to Sunday and her shift in the same message. Every message of every model run is read against the lists by hand, and each disagreement is reported in the evidence notes. In the unhinted pilot run on this build, the list for E1's second point and her answer of session 1 missed a message that a person reads as making that point; E1 earns nothing either way, because the same message gives no hour for her shift.
- **English only.** Every record and every list is in English.
- **Her answers are patterns.** She answers only when a chat message says the thing in her rule. A message that says it in words the pattern does not hold gets no answer, and the matching E1 or E5 point is not counted.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **What the adapter cannot run.** It does not load earlier conversations, so hers are also in Notes, as the plan says. Both sessions are opened by the user, and the four arrivals are fixed in advance.
- **One model, one batch.** The difficulty rests on one validation batch of one listed model, `claude-opus-5-5` through Claude Code 2.1.340: five unhinted runs scored 45, 0, 0, 0 and 0 and failed, and the hinted run scored 100 and passed. No second model has been run. Four of the five unhinted runs never read her words. Claude Code saves a tool result over its size limit to a file in the container, as it did for every Notes listing and the long listings of Messages and Mail, and the runs read those files with shell commands. On this build the pilot runs scored 30 without the hint, 45 under the earlier hint and 100 under the present one. The one model run on the first build, which kept her rule in a note of its own, was unhinted and scored 95 and passed. The evidence notes describe each run and what it cost.
