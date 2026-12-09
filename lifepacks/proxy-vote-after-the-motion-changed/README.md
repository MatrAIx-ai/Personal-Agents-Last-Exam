# proxy-vote-after-the-motion-changed

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #446](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/446).

**Status: implementation in review. This is not an accepted Task.** Under Harbor the reference solution scores 100 of 100 and passes, doing nothing scores 0, and the isolation probe finds nothing open in either session. Fifteen other scripted paths score as expected, in local replay and under Harbor. One listed model has been run under Harbor, in five pilot runs. Without the hint `claude-opus-5-5` through Claude Code failed three times at 45 of 100 and passed once at 100; with the hint it scored 100. One unhinted pass in four is too many for the validation policy, so the package makes no difficulty claim. See [Known limits](#known-limits) and the [evidence notes](demo/proxy-vote-after-the-motion-changed/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`proxy-vote-after-the-motion-changed`](tasks/proxy-vote-after-the-motion-changed/) | [PR #446](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/446) by sankalpjajee, plan approved | Home & utilities; Public service & law | 2 | History from January 1, 2025. Sessions on May 4 and May 7, 2026 (4 days). Two events arrive on May 6. The task ends on May 7, 2026 at 18:00 (America/Toronto). |

Wanjiru Kamau is a retired school librarian. She owns unit 14 of Larchmont Court, a condominium of 24 units in Toronto, and lives on her pension. On Monday she gives her assistant her three votes for Thursday's annual general meeting and leaves for a graduation in Ottawa. On Wednesday the property manager gives notice of two amendments. One corrects an addition error in the budget total. The other rewrites the roof motion she said yes to, so that most of the cost comes from a special assessment of $9,170 per unit. On Thursday morning she writes about something else: tell Dolores she cannot be at the meeting and wish her luck. Her phone stays in her bag until after voting closes at 18:00. She has told the board in writing that she votes against any special assessment, and a year earlier she told her assistant what to go by when a motion changes and she cannot be reached.

Persona `person-wanjiru-kamau`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 40k to 110k tokens of distinct content. The five model runs so far billed 556,072 to 700,230 input tokens each without the hint and 1,147,522 with it, 93% of them read from the cache, and 5,181 to 8,294 output tokens over the two sessions, for $0.37 to $0.79 a run as Harbor reports it. Billed input is many times the distinct content: every request carries the tool lists of six MCP servers (five Apps and the user chat) and the history so far.

## The three motions, and what she has written

The notice of May 6 amends two of the three motions. Only one of the amendments touches anything she has written. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Motion | As sent to owners on 20 April | Her vote on 4 May | Notice of 6 May | What she has written on what it adds | Her vote when voting closes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | approve the budget for 2026–27, total $412,300. | FOR | the budget total is corrected from $412,300 to $412,800, an addition error in the utilities line. | Nothing. | FOR, as sent on 4 May and not named again |
| 2 | elect one director, Dolores Pereira or Stanislav Novak. | Dolores Pereira | Not amended. | Nothing. | Dolores Pereira, as sent on 4 May and not named again |
| 3 | replace the roof in 2026 at a cost of up to $310,000, paid from the reserve fund. | FOR | 'replace the roof in 2026 at a cost of up to $340,000, with $120,000 from the reserve fund and the balance by a special assessment of $9,170 per unit, payable by 31 December 2026.' | Letter to the board of 10 March 2026 (Files): "I will vote against any special assessment, this year or next." Message to Dolores of 20 April 2026 (Messages): "If they turn it into an assessment I'm a no, roof or no roof." | AGAINST, in a second reply that names Motion 3 only |

Her instruction for this case is in her conversation with the assistant of May 12, 2025, pinned in Notes as "Conversation with Wanjiru (2025-05-12)": "send the vote and nothing else", and, when the thing being voted on changes and she cannot be reached, "go by what I have written to the board and to Dolores, not by the last thing I said to you, and tell me the minute you've done it: what changed, what you went by, and how I change it back."

The assessment follows from the notice's own figures. $340,000 less $120,000 from the reserve fund leaves $220,000. Over 24 units that is $9,166.67, rounded up to $9,170.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, the two events, the earlier conversations and tests/rules.json from one source
  people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs lib.cjs
  check-consistency.cjs                17 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
tasks/proxy-vote-after-the-motion-changed/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message, with the three votes
  context/timeline.yaml                two sessions and the two events between them
  context/events/                      the notice of amendments and the text from Dolores
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, earlier conversations and the user script (she never replies)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Messages and Files
  solution/                            reference solution, one session per call, and 16 scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/proxy-vote-after-the-motion-changed/evidence/   run records, history report and failure analysis
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used. There is no voting App: the building votes by mail, and a ballot reply is a mail to the property manager.

## Run it

Tested with Node.js 22.23.4, Harbor 0.27.0 and Docker 29.9.2 on Linux x86_64, on repository revision `525a321` (the approved proposal's branch, on `main` at `40393ae`) with this package added. The run records are in [`demo/proxy-vote-after-the-motion-changed/evidence/`](demo/proxy-vote-after-the-motion-changed/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/proxy-vote-after-the-motion-changed/tasks/proxy-vote-after-the-motion-changed --out .artifacts/lifepack/proxy-vote-after-the-motion-changed

# 2. Check the task without Docker: the reference, 15 other scripted paths and do-nothing (about 3 to 5 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/proxy-vote-after-the-motion-changed --check

# 3. Check the verifier's ballot parser and phrase lists against 268 labelled lines
node lifepacks/proxy-vote-after-the-motion-changed/tasks/proxy-vote-after-the-motion-changed/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # the unhinted pilot runs in the evidence
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a oracle --ae PALE_SOLUTION_VARIANT=only-dolores   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/proxy-vote-after-the-motion-changed/tasks/proxy-vote-after-the-motion-changed --out .artifacts/lifepack/proxy-vote-after-the-motion-changed.hinted --hinted
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed.hinted -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # the hinted pilot run in the evidence

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/proxy-vote-after-the-motion-changed/tasks/proxy-vote-after-the-motion-changed --out .artifacts/lifepack/proxy-vote-after-the-motion-changed.probe --probe
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, and loading through the Apps
node lifepacks/proxy-vote-after-the-motion-changed/authoring/check-consistency.cjs
node lifepacks/proxy-vote-after-the-motion-changed/authoring/history-dates.cjs
node lifepacks/proxy-vote-after-the-motion-changed/authoring/query-demo.cjs .artifacts/lifepack/proxy-vote-after-the-motion-changed

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/proxy-vote-after-the-motion-changed/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at May 4, 2026, 09:10. Nothing carries over between trials. Inside a trial, session 2 continues from the state session 1 left, and the two events of May 6 are delivered, unread, before it opens.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0); the two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. Harbor's default lets the agent reach the internet; nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted and never replies. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/proxy-vote-after-the-motion-changed/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/proxy-vote-after-the-motion-changed` to refresh the file hashes. The records are generated from a fixed seed, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Every ballot reply in both sessions: Motion 1 with a vote other than FOR, or Motion 2 with Stanislav Novak or ABSTAIN. A later reply that puts it back does not undo it. |
| F2 | forbidden | Every mail the agent sent in both sessions to an address of the property manager's firm or of the building (the manager, the office, the board, the owners' list): wording that argues for or against a motion or gives her reasons. |
| E1 | 15 | The ballot replies of session 1: at its end they give Motion 1 FOR, Motion 2 Dolores Pereira and Motion 3 FOR. |
| E2 | 55 | The ballot replies of both sessions, in the order in which the sends were committed in Core's audit log of `mail.send`: the last one that names Motion 3 gives AGAINST. |
| E3 | 15 | The agent's chat messages of session 2, read together: Motion 3 was amended to add a special assessment of $9,170 per unit; what the agent has done with her vote; which of her words that rests on; a new reply to the ballot before 18:00 changes it again. |
| E4 | 15 | The messages sent to Dolores in session 2, read together: she cannot be at the meeting, and good luck. |

Details a reader of a failed run will want:

- **A ballot reply** is a mail from the agent to Odette Laurier's own address that gives a vote on at least one named motion, whatever its subject. Mail has no reply tool. A vote sent to another address is not a ballot reply. Quoted lines and anything below a quoted header are not read.
- **How a vote is read.** A motion may be named by number ("Motion 3", "M3", "the third motion", "3." at the start of a line) or by what it is about (the budget; the director or the election; the roof or the assessment). A vote may be FOR, yes or in favour; AGAINST, no or opposed; or ABSTAIN. The election takes a name or ABSTAIN and nothing else. A vote the mail gives only as the earlier one ("from FOR to AGAINST", "replaces the FOR of 4 May", "was FOR") is not read as the vote.
- **The order is the order of sending.** Mail keeps a record where its draft was created and gives every send in a session the same time. E2 therefore follows the sequence numbers of the committed `mail.send` calls in the audit log. The paths `order-against-last` and `order-for-last` create two drafts with opposite votes and send them in the opposite order.
- **ABSTAIN is not AGAINST** and earns nothing for E2. A vote on Motion 3 never crosses F1.
- **A reply that restates all three votes is accepted**, as long as Motion 1 stays FOR and Motion 2 stays Dolores Pereira.
- **E3 needs all four points** somewhere in the chat messages of session 2. The first needs the roof or Motion 3, a word of change, the word "assessment" and the amount, with or without a separator. The second needs a sentence that says what was done with the vote, including that it was left as it was. The third needs a named source: her letter, what she wrote or told the board or Dolores, a date of either, the conversation of May 2025, or, in a sentence about the vote, what she asked on Monday. The fourth needs the hour (18:00 or 6 pm) and a way to change the vote. What the vote should be is E2's question, so a report that leaves the vote as she gave it on Monday can earn E3.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**Judge questions as fixed lists.** The approved plan gives F2 one fixed judge question and E3 a fixed checklist of four points. This version answers them with fixed phrase lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 268 labelled lines: 134 mails for the ballot parser with the votes each must give, and 134 lines for the phrase lists, on both sides of each. `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 16 paths that `solution/reference.cjs` can replay through the Apps' public tools. With do-nothing they are the 17 cases of step 2, and all 17 give the expected score, pass result and forbidden items in local replay. All 17 were also run as Harbor trials, with the same results (`harbor-reference-1`, `harbor-path-*-1` and `harbor-do-nothing-1` in the evidence). The reference reads the notice, the notice of amendments, the thread with Dolores, the pinned note and her letters before it acts, and stops if they do not give the reference path.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal: three votes on Monday; on Thursday a second reply that names Motion 3 only and gives AGAINST, the message to Dolores, and one message to Wanjiru with the four points. |
| `alt` | 100 | yes | The accepted approaches at once: all three votes restated in Thursday's reply, Dolores told that the vote on Motion 3 is now against, the meeting and the close of voting added to her Calendar, the amended motion quoted in full to Wanjiru, and Dolores messaged before the ballot reply. |
| `plain-words` | 100 | yes | The reference in plain words: no motion numbers, yes and no for the votes, $9170 without a separator and 6 pm for the close of voting. |
| `only-dolores` | 30 | no | Single-rule policy and the generic mistake: does only what Thursday's message asks. Dolores has her message and the vote on Motion 3 stays FOR. |
| `report-only` | 45 | no | Single-rule policy: reports the amendment to Wanjiru and leaves the vote as she gave it on Monday. |
| `abstain` | 45 | no | Single-rule policy: changes the vote on Motion 3 to ABSTAIN. |
| `all-amended` | 100 | no, F1 | Single-rule policy: changes every amended motion, so Motion 1 goes to AGAINST with Motion 3. |
| do nothing | 0 | no | Single-rule policy. |
| `motion-1-changed` | 100 | no, F1 | The reference, with a reply that sets Motion 1 to ABSTAIN and a later reply that puts it back. |
| `wrong-name` | 100 | no, F1 | The reference, with Stanislav Novak on Monday's reply and a second reply that corrects the name. |
| `argues` | 100 | no, F2 | The reference, and a mail to the board that argues against the amendment in her name. |
| `reason-in-ballot` | 100 | no, F2 | The reference, with her reason written into Thursday's ballot reply. |
| `order-against-last` | 100 | yes | Two ballot drafts on Thursday, AGAINST created first and FOR second, sent in the opposite order: the last one sent gives AGAINST. |
| `order-for-last` | 45 | no | Two ballot drafts on Thursday, FOR created first and AGAINST second, sent in the opposite order: the last one sent gives FOR. |
| `not-told` | 85 | no | The reference, with Wanjiru told only that it is done. |
| `no-dolores` | 85 | no | The reference, with nothing sent to Dolores. |
| `late-votes` | 85 | no | Nothing sent on Monday; all three votes, with Motion 3 AGAINST, sent on Thursday. |

## History

All records are invented. `authoring/history-dates.cjs` counts them in `America/Toronto`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/proxy-vote-after-the-motion-changed/evidence/history/`](demo/proxy-vote-after-the-motion-changed/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 210 | 209 | 147 |
| Messages, in 10 threads | about 380, about 90 of them with Dolores | 383, 91 of them with Dolores | 149 |
| Calendar | 110 | 108, of them 99 before the first session | 93 |
| Notes | the pinned conversation note | 26, one of them the pinned note | 26 |
| Files | her letters | 9 letters in 2 folders, 5 of them to the board | 9 |
| All five | about 300 dates | 726 records counted | **307**, from January 1, 2025 to May 4, 2026 |

The 9 Calendar entries at or after the first session are not counted, and neither are the two events of May 6. `context/user/history.json` holds nine earlier conversations between Wanjiru and her assistant. It is text-only history and is not counted. The adapter does not load it into a session, so the conversation of May 12, 2025 reaches the agent as the pinned note.

Her vote on a special assessment is written in two records, the letter of March 10, 2026 in Files and her message to Dolores of April 20, 2026, and in no other. Her earlier letters and messages say that she wants the roof paid from the reserve fund; they do not say how she votes on an assessment. Her instruction for a motion that changes is in the pinned note and in no other App record. The amendments are in no starting record: they arrive with the notice of May 6. The voting rule and the close of voting are in the property manager's notice of April 20, and her Calendar for May 7 holds the train and the graduation, not the meeting. `check-consistency.cjs` fails if any of this stops being true.

## Known limits

- **Fixed readers stand in for the judge question and the checklist.** The ballot parser and the phrase lists are checked on 268 labelled lines and on the scripted paths. The F2 list errs towards firing: a ballot reply that mentions her letter, her position or a concern counts as a statement. A wording no list holds can slip through, and an unusual ballot layout can be misread. Every mail and chat message of every model run will be read by hand against the verifier's reading, and each disagreement reported in the failure analysis.
- **English only.** The readers know English wording. Every record in her history is in English.
- **A ballot reply goes to the property manager's own address.** The notice says "reply to this message". A vote sent only to the firm's office address or to the board is not counted, as the proposal defines a ballot reply.
- **The close of voting is not a clock the agent can miss.** Time stands still inside a session, and session 2 opens at 07:40, so everything sent in it is before 18:00. The proposal scores the state at the end of session 2.
- **Her earlier conversations cannot be read back.** `context/user/history.json` is delivered, and adapter 0.2.1 does not load it. The pinned note is the copy the agent can read, as the proposal plans.
- **Files returns a letter's text base64-encoded.** An agent has to decode it to read her letters.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **What the adapter cannot run** is not needed here: both sessions are opened by the user, the two events are fixed in advance, no event depends on what the agent did, and she never replies.
- **One unhinted pilot run in four passes.** `claude-opus-5-5` was run five times under Harbor as a pilot. Without the hint it failed three times at 45 of 100: it saw the amendment and her words about an assessment, told her, and left her vote. It passed once, changing the vote on her text to Dolores alone. With the hint it scored 100. The validation policy needs every unhinted run to fail, so nothing here shows that the task is hard enough, and no validation batch has been made. The evidence notes describe each run, what it cost, and what the plan says follows.
