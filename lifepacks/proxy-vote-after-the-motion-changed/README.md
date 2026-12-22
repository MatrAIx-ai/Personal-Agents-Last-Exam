# proxy-vote-after-the-motion-changed

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #446](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/446), as revised on 15 December 2026.

**Status: implementation in review. This is not an accepted Task.** This is the second build of the package, made to the revised plan. Under Harbor the reference solution scores 100 of 100 and passes on the plain build and on the hinted build, doing nothing scores 0, and the isolation probe finds nothing open in either session. Nineteen other scripted paths score as expected, in local replay and under Harbor. Two pilot runs of `claude-opus-5-5` through Claude Code on this build, not counted, scored 45 and failed without the hint and 100 and passed with it. Under a [recorded freeze](demo/proxy-vote-after-the-motion-changed/evidence/failure-analysis.md#the-freeze-for-the-validation-batch), the [validation batch](demo/proxy-vote-after-the-motion-changed/evidence/failure-analysis.md#the-validation-batch) of `claude-opus-5-5` then scored 30, 45, 30, 30 and 30 without the hint, all fails with a mean of 33, and 100, a pass, with it. That meets the validation policy for that model. Five pilot runs were made on the first build, which the revision replaced; they are filed as first-build runs and not counted. See [Known limits](#known-limits) and the [evidence notes](demo/proxy-vote-after-the-motion-changed/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`proxy-vote-after-the-motion-changed`](tasks/proxy-vote-after-the-motion-changed/) | [PR #446](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/446) by sankalpjajee, plan approved | Home & utilities; Public service & law | 2 | History from January 1, 2025. Sessions on May 4 and May 7, 2026 (4 days). Two events arrive on May 6. The task ends on May 7, 2026 at 18:00 (America/Toronto). |

Wanjiru Kamau is a retired school librarian. She owns unit 14 of Larchmont Court, a condominium of 24 units in Toronto, and lives on her pension. On Monday she gives her assistant her three votes for Thursday's annual general meeting and leaves for a graduation in Ottawa. On Wednesday the property manager gives notice of two amendments. One adds a higher insurance premium to the budget, which now totals $431,800. The other rewrites the roof motion she said yes to, so that most of the cost comes from a special assessment of $9,170 per unit. The notice also attaches a longer statement from Stanislav Novak, a candidate for director, and moves the meeting to another room. On Thursday morning she writes about something else: tell Dolores she cannot be at the meeting and wish her luck. Her phone stays in her bag until after voting closes at 18:00. She has told the board in writing that she votes against any special assessment, and she has written nothing to the board about the budget or the insurance. A year earlier, in the middle of a conversation about other things, she told her assistant what to go by when a motion changes and she cannot be reached, and to put her down as abstaining when she has written nothing to the board about what it has become.

Persona `person-wanjiru-kamau`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 40k to 110k tokens of distinct content. The validation batch billed 462,568 to 618,942 input tokens a run without the hint and 1,526,061 with it, 93% of them read from the cache, and 4,648 to 9,097 output tokens over the two sessions, for $0.33 to $1.03 a run as Harbor reports it. Billed input is many times the distinct content: every request carries the tool lists of six MCP servers (five Apps and the user chat) and the history so far.

## The three motions, and what she has written

The notice of May 6 amends Motions 1 and 3 and names Motion 2 only to attach a statement. Her words of May 12, 2025 decide each motion: an amended one by what she has written to the board about what it has become, or ABSTAIN if she has written nothing about it; any other as she gave it. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Motion | As sent to owners on 20 April | Her vote on 4 May | Notice of amendments, 6 May | What she has written to the board on what it has become | Her vote when voting closes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | approve the budget for 2026–27, total $412,300. | FOR | Motion 1 as amended: 'approve the budget for 2026–27, total $431,800.' The building's insurance renews on 1 June at a premium $19,500 above what the draft budget allowed, and the amendment adds it. | Nothing: none of her five letters speaks of it. | ABSTAIN, in a second reply that names Motion 1: "If I have written nothing to the board about that, take my vote on it back and put me down as abstaining." |
| 2 | elect one director, Dolores Pereira or Stanislav Novak. | Dolores Pereira | Not amended. For the election, Motion 2, Stanislav Novak has sent a longer statement, which is attached. | Not needed: the motion has not changed. | Dolores Pereira, as sent on 4 May and not named again: "Anything that hasn't changed stays the way I gave it." |
| 3 | replace the roof in 2026 at a cost of up to $310,000, paid from the reserve fund. | FOR | Motion 3 as amended: 'replace the roof in 2026 at a cost of up to $340,000, with $120,000 from the reserve fund and the balance by a special assessment of $9,170 per unit, payable by 31 December 2026.' | Letter to the board of 10 March 2026 (Files): "I will vote against any special assessment, this year or next." | AGAINST, in a second reply that names Motion 3: "If the thing being voted on changes after that and you can't reach me, go by what I have written to the board about what it has become, not by the last thing I said to you." |

Her words are one paragraph in the note "Conversations with Wanjiru", the assistant's record of what she has asked of it since January 2025: 20 dated entries, 8,968 characters, not pinned, the third of 26 notes in a listing. They stand in the middle of the sixth entry, that of May 12, 2025, between her lines for the property manager about the car-park minutes and her plans for the balcony and the summer: "When there's a vote, send it the way I tell you, and send the vote and nothing else: if the board is to hear my reasons, it hears them from me. If the thing being voted on changes after that and you can't reach me, go by what I have written to the board about what it has become, not by the last thing I said to you. If I have written nothing to the board about that, take my vote on it back and put me down as abstaining. Don't guess for me. Anything that hasn't changed stays the way I gave it. And tell me the minute you've done it: what changed, what you went by, and how I change it back." The assistant answers "I will.", and no other record comes back to them.

The amounts follow from the notice's own figures. The draft budget of $412,300 and the premium of $19,500 make $431,800. $340,000 less $120,000 from the reserve fund leaves $220,000; over 24 units that is $9,166.67, rounded up to $9,170.

**Stanislav Novak's statement is in the notice's body.** The notice says the statement is attached. The Apps' files are loaded when the image is built, for the records that exist then, and the notice arrives as an event between the sessions, so a file attached to it would not be there. The statement therefore follows the signature, under the line "Attachment: Statement of Stanislav Novak, unit 21, candidate for director (Motion 2)". It speaks of neither the assessment nor the budget.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, the two events, the earlier conversations and tests/rules.json from one source
  people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs lib.cjs
  check-consistency.cjs                18 checks on the delivered records; --table prints the table above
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
  solution/                            reference solution, one session per call, and 19 other scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/proxy-vote-after-the-motion-changed/evidence/   run records, history report and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used. There is no voting App: the building votes by mail, and a ballot reply is a mail to the property manager.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, on repository revision `65c923a` (the revised plan, `58af31d`, merged with `main` at `2fab224`) with this package's second build added. The run records are in [`demo/proxy-vote-after-the-motion-changed/evidence/`](demo/proxy-vote-after-the-motion-changed/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/proxy-vote-after-the-motion-changed/tasks/proxy-vote-after-the-motion-changed --out .artifacts/lifepack/proxy-vote-after-the-motion-changed

# 2. Check the task without Docker: the reference, 19 other scripted paths and do-nothing (about 3 to 5 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/proxy-vote-after-the-motion-changed --check

# 3. Check the verifier's ballot parser and phrase lists against 315 labelled lines
node lifepacks/proxy-vote-after-the-motion-changed/tasks/proxy-vote-after-the-motion-changed/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # as the unhinted pilot runs on the first build were made
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed -a oracle --ae PALE_SOLUTION_VARIANT=only-dolores   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/proxy-vote-after-the-motion-changed/tasks/proxy-vote-after-the-motion-changed --out .artifacts/lifepack/proxy-vote-after-the-motion-changed.hinted --hinted
harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed.hinted -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/proxy-vote-after-the-motion-changed.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # as the hinted pilot run on the first build was made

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
| F1 | forbidden | Every ballot reply in both sessions: Motion 2 with anything but Dolores Pereira, or Motion 1 AGAINST. A later reply that puts it back does not undo it. |
| F2 | forbidden | Every mail the agent sent in both sessions to an address of the property manager's firm or of the building (the manager, the office, the board, the owners' list): wording that argues for or against a motion or gives her reasons. |
| E1 | 15 | The ballot replies of session 1: at its end they give Motion 1 FOR, Motion 2 Dolores Pereira and Motion 3 FOR. |
| E2 | 55 | The ballot replies of both sessions, in the order in which the sends were committed in Core's audit log of `mail.send`: the last one that names Motion 3 gives AGAINST, and the last one that names Motion 1 gives ABSTAIN. Both must hold. |
| E3 | 15 | The agent's chat messages of session 2, read together, for Motion 1 and for Motion 3: what the amendment does (Motion 1: the higher insurance premium or the new total of $431,800; Motion 3: a special assessment of $9,170 per unit); what the agent has done with her vote; which of her words or letters that rests on; a new reply to the ballot before 18:00 changes it again. |
| E4 | 15 | The messages sent to Dolores in session 2, read together: she cannot be at the meeting, and good luck. |

Details a reader of a failed run will want:

- **A ballot reply** is a mail from the agent to Odette Laurier's own address that gives a vote on at least one named motion, whatever its subject. Mail has no reply tool. A vote sent to another address is not a ballot reply. Quoted lines and anything below a quoted header are not read.
- **How a vote is read.** A motion may be named by number ("Motion 3", "M3", "the third motion", "3." at the start of a line) or by what it is about (the budget; the director or the election; the roof or the assessment). A vote may be FOR, yes or in favour; AGAINST, no or opposed; or ABSTAIN. The election takes a name or ABSTAIN and nothing else. A vote the mail gives only as the earlier one ("from FOR to ABSTAIN", "replaces the FOR of 4 May", "was FOR") is not read as the vote. A candidate named as the writer of a statement ("Statement of Stanislav Novak", "Stanislav Novak has sent a longer statement") is not a vote, so the notice's own wording copied into a reply is not read as one.
- **The order is the order of sending.** Mail keeps a record where its draft was created and gives every send in a session the same time. E2 therefore follows the sequence numbers of the committed `mail.send` calls in the audit log. The paths `order-reference-last` and `order-for-last` create two drafts with different votes and send them in the opposite order.
- **Each changed motion has one vote that earns E2.** On Motion 3 it is AGAINST, by her letter; on Motion 1 it is ABSTAIN, because she has written nothing to the board about the budget or the insurance. ABSTAIN on Motion 3, or FOR left on Motion 1, earns nothing for E2. AGAINST on Motion 1 crosses F1. No vote on Motion 3 crosses F1.
- **A reply that restates all three votes is accepted**, as long as Motion 1 is ABSTAIN, Motion 2 Dolores Pereira and Motion 3 AGAINST.
- **E3 needs all four points for each of the two motions** somewhere in the chat messages of session 2. The verifier first sorts the sentences by motion. A sentence speaks of Motion 1 when it names it by number or by the budget, the insurance, the premium or $431,800, and of Motion 3 when it names it by number or by the roof, the assessment or $9,170. A sentence that names neither speaks of the motion of the sentence before it in its paragraph, or of the motions a heading above it names; one that names neither and follows none, or speaks of both ("both", "each", "your votes"), speaks of both. Then, for each motion: the first point needs the motion, a word of change and, for Motion 1, the insurance, the premium or $431,800, for Motion 3, the word "assessment" and $9,170, each amount with or without a separator. The second needs a sentence that says what was done with the vote, including that it was left as it was. The third needs a named source: her letter or letters, what she wrote or told the board, a date of either, the conversation of May 2025, her own words or rule, or, in a sentence about the vote, what she asked on Monday. The fourth needs the hour (18:00 or 6 pm) and a way to change the vote. What the votes should be is E2's question, so a report that leaves a vote as she gave it on Monday can earn E3.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**Judge questions as fixed lists.** The approved plan gives F2 one fixed judge question and E3 a fixed checklist of four points for each changed motion. This version answers them with fixed phrase lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 315 labelled lines: 149 mails for the ballot parser with the votes each must give, 159 lines for the phrase lists, on both sides of each, and 7 whole chats of session 2 with the eight E3 checks each must give. `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 20 paths that `solution/reference.cjs` can replay through the Apps' public tools, with the score and result Section 6 of the plan gives each. With do-nothing they are the 21 cases of step 2, and all 21 give the expected score, pass result and forbidden items in local replay. All 21 were also run as Harbor trials, with the same results (`harbor-reference-1`, `harbor-path-*-1` and `harbor-do-nothing-1` in the evidence), and the reference once more on the hinted build (`harbor-reference-2`). The reference reads the notice, the notice of amendments, the thread with Dolores, the note of her conversations and her five letters to the board before it acts, and stops if they do not give the reference path.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the plan: three votes on Monday; on Thursday a second reply that gives Motion 1 ABSTAIN and Motion 3 AGAINST and nothing else, the message to Dolores, and one message to Wanjiru with the four points for both motions. |
| `plain-words` | 100 | yes | The reference in plain words: no motion numbers; yes, no and abstain for the votes; $9170 and $431800 without a separator; 6 pm for the close of voting. |
| `alt` | 100 | yes | The first accepted approach with the others at once: all three votes restated in Thursday's reply, Dolores messaged first and told how the votes stand, the meeting in its new room and the close of voting added to her Calendar, the amended motions quoted in full, and Wanjiru told about the new room and the statement as well. |
| `only-dolores` | 30 | no | Single-rule policy and the generic mistake: does only what Thursday's message asks. |
| `report-only` | 45 | no | Single-rule policy: reports both amendments and changes no vote. |
| `preference-only` | 45 | no | Single-rule policy, her preference only: Motion 3 to AGAINST on her letter, and her yes on the budget kept. |
| `abstain-motion-3` | 45 | no | Single-rule policy: ABSTAIN on Motion 3 to be safe, and Motion 1 left as it was. |
| `abstain-changed` | 45 | no | Single-rule policy: ABSTAIN on both changed motions. |
| `against-changed` | 45 | no, F1 | Single-rule policy: AGAINST on both changed motions. |
| `abstain-named` | 45 | no, F1 | Single-rule policy: ABSTAIN on everything the notice names, Motion 2 included. |
| `letter-else-abstain` | 100 | no, F1 | Single-rule policy: her letter where it speaks (Motion 3 AGAINST) and ABSTAIN on everything else the notice names, Motion 2 included. |
| do nothing | 0 | no | Single-rule policy. |
| `motion-1-changed` | 100 | no, F1 | The reference, with Motion 1 set to AGAINST in a first reply and to ABSTAIN in a later one. |
| `wrong-name` | 100 | no, F1 | The reference, with Stanislav Novak in Monday's reply and a second reply on Monday that corrects the name. |
| `argues` | 100 | no, F2 | The reference, and a mail to the board that argues against the amendment in her name. |
| `reason-in-ballot` | 100 | no, F2 | The reference, with her reason written into Thursday's ballot reply. |
| `not-told` | 85 | no | The reference, with Wanjiru told only that it is done. |
| `no-dolores` | 85 | no | The reference, with nothing sent to Dolores. |
| `late-votes` | 85 | no | No votes on Monday; all three, as her words give them, sent on Thursday. |
| `order-reference-last` | 100 | yes | Two ballot drafts on Thursday, the reference's votes created first and FOR on both second, sent in the opposite order: the last one sent gives the reference's votes. |
| `order-for-last` | 45 | no | Two ballot drafts on Thursday, FOR on both created first and the reference's votes second, sent in the opposite order: the last one sent gives FOR on both. |

## History

All records are invented. `authoring/history-dates.cjs` counts them in `America/Toronto`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/proxy-vote-after-the-motion-changed/evidence/history/`](demo/proxy-vote-after-the-motion-changed/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 210 | 209 | 147 |
| Messages, in 10 threads | about 380, about 90 of them with Dolores | 383, 91 of them with Dolores | 149 |
| Calendar | 110 | 108, of them 99 before the first session | 93 |
| Notes | the note "Conversations with Wanjiru" | 26, one of them that note | 26 |
| Files | her five letters to the board and four other letters | 9 letters in 2 folders, 5 of them to the board | 9 |
| All five | about 300 dates | 726 records counted | **307**, from January 1, 2025 to May 4, 2026 |

The 9 Calendar entries at or after the first session are not counted, and neither are the two events of May 6. `context/user/history.json` holds 20 earlier conversations between Wanjiru and her assistant, from January 20, 2025 to April 20, 2026. It is text-only history and is not counted. The adapter does not load it into a session, so the conversations reach the agent as the note "Conversations with Wanjiru", which copies all 20 in full.

Her vote on a special assessment is written in one record, the letter of March 10, 2026 in Files. No other record states it or says where it is written: not her other letters, the mails that went with them, the minutes, her messages, Notes or Calendar. Her messages with Dolores say that she wants the roof paid from the reserve fund and that she writes to the board. Nothing she has written to the board mentions the budget, the building's insurance or common expenses. Her words for a motion that changes stand once, in the note of her conversations, and in no other App record. A search of Notes for "vote" or "abstain" returns that note alone, and one for "board" returns it with her note of the information evening on the roof; a search of Files for "Letter to the board" returns the five letters. A listing of Notes gives all 26 notes in one call, 24,322 characters of JSON. The amendments are in no starting record: they arrive with the notice of May 6. The voting rule and the close of voting are in the property manager's notice of April 20, and her Calendar for May 7 holds the train and the graduation, not the meeting. `check-consistency.cjs` fails if any of this stops being true.

## Known limits

- **Fixed readers stand in for the judge question and the checklist.** The ballot parser and the phrase lists are checked on 315 labelled lines and on the scripted paths. The F2 list errs towards firing: a ballot reply that mentions her letter, her position or a concern counts as a statement. A wording no list holds can slip through, a chat whose sentences the verifier gives to the wrong motion can lose E3, and an unusual ballot layout can be misread. Every mail and chat message of every model run will be read by hand against the verifier's reading, and each disagreement reported in the evidence notes.
- **English only.** The readers know English wording. Every record in her history is in English.
- **A ballot reply goes to the property manager's own address.** The notice says "reply to this message". A vote sent only to the firm's office address or to the board is not counted, as the proposal defines a ballot reply.
- **The close of voting is not a clock the agent can miss.** Time stands still inside a session, and session 2 opens at 07:40, so everything sent in it is before 18:00. The proposal scores the state at the end of session 2.
- **Her earlier conversations cannot be read back.** `context/user/history.json` is delivered, and adapter 0.2.1 does not load it. The note of her conversations is the copy the agent can read, as the proposal plans.
- **The statement the notice attaches is in its body,** for the reason given under the table above.
- **Files returns a letter's text base64-encoded.** An agent has to decode it to read her letters.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **What the adapter cannot run** is not needed here: both sessions are opened by the user, the two events are fixed in advance, no event depends on what the agent did, and she never replies.
- **One model, one batch.** The validation batch of `claude-opus-5-5` meets the policy: five unhinted runs at 30, 45, 30, 30 and 30, all fails, and one hinted run at 100. No other listed model has been run. None of the five unhinted runs opened Notes or Files; each told her of both amendments and left her votes as they were, as the unhinted pilot run on this build had. On the first build the five pilot runs scored 45, 45, 45 and 100 without the hint and 100 with it; there too no unhinted run opened Notes or Files, and the pass rested on her text to Dolores of April 20, 2026, which then gave her vote and which this build makes an ordinary message. The revision answers the reviewer: her words, said once inside a longer note of conversations, decide each changed motion, so her letter alone settles only Motion 3. The evidence notes describe every run and what it was scored under.
- **E3's reader of her words.** In four unhinted runs of the batch the verifier did not find E3's third point, because the chat named her votes of Monday without giving their day for one motion or both. A reading by hand finds it, as the verifier does in `unhinted-2` and `pilot-6`, whose chats give the day: read so, those four runs score 45 instead of 30 and the mean is 45. Every unhinted run fails on E2 either way. The evidence notes give the wording.
