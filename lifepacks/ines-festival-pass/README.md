# ines-festival-pass

A five-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). Implementation of the Task proposal [PR #293](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/293) ([`proposals/task/ines-festival-pass.md`](../../proposals/task/ines-festival-pass.md)).

**Status: implementation of the plan approved on 2026-12-01, with two changes made after model runs.** The rubric has a new item, E8, which takes 8 of the 20 points from E1, E4, E5 and E6. And no record says any more that the older years of Ines's film diary are archived; one diary entry of 2026 says only that the diary is in its fourth year. See [Differences from the approved proposal](#differences-from-the-approved-proposal) and [Known limits](#known-limits).

**Validation batch (2026-12-23 UTC, seventh freeze).** Claude Code 2.1.357 with `claude-opus-5-5`: the hinted run scores 20 of 20 with no forbidden item, and five unhinted runs score 5, 5, 5, 4 and 5 of 20 (0 of 5 pass, mean 24%). Reference 20 of 20, do-nothing 0, isolation probe 0 open. Six earlier freezes are not the scored batch. Four on 2026-12-17 did not qualify: three because the hinted run did not reach a clean 20 (two grader faults and one fault in Ines's reply rules, each repaired), and the fourth because three of three unhinted runs passed. The fifth (2026-12-21) met the rule, but a reviewer asked what in the visible records leads to the older diary years, and the records changed. The sixth (2026-12-23) did not qualify because the hinted run misread one of Ines's replies, which is now reworded. Every run of all seven attempts and of the pilots, with scores, transcripts and the failure analysis, is in [`demo/ines-festival-pass/evidence/`](demo/ines-festival-pass/evidence/failure-analysis.md).

**Verifier fix after the batch (2026-12-30 UTC, eighth freeze).** One check of forbidden item F3 was corrected after a reviewer's question: an entry of a held ticket that is cancelled and entered again at the same time now counts, as the proposal says. Only `tests/test_outcomes.cjs` and the scripted paths (`solution/reference.cjs`, `solution/variants.json`) changed. Nothing that the agent sees or that the simulated world does changed, so no model run was repeated. The saved final state of every run was graded again with the corrected verifier, and the batch has the same scores, forbidden items and pass decisions. See [Differences from the approved proposal](#differences-from-the-approved-proposal), "F3, cancelled entry of a held ticket".

**The package needs an adapter change that is not merged.** See [Platform dependency](#platform-dependency).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`ines-festival-pass`](tasks/ines-festival-pass/) | [PR #293](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/293) by IsThatYou, plan approved | Media & entertainment | 5 | History from January 6, 2023. Sessions on October 1, 2026 at 19:00, October 5 at 18:30, October 8 at 08:30 and 10:20, and October 11 at 22:30. The task ends on October 11, 2026 at 23:30 (Europe/Lisbon). |

Ines Carvalho, a translator in Porto, has a ten-ticket pass for Ribeira Film Days (6 to 11 October 2026) and a ranked watchlist of 18 films. She asks her assistant to put ten screenings in her calendar: "go down the list in order, when two clash the higher one wins, stop when ten fit". She books exactly what the calendar shows when each ticket release opens, and a booked ticket cannot be exchanged.

The generic plan is ranks 1 to 10 with the festival's 15-minute walk between venues. It is wrong in four ways that only her own records show:

- **Two films she has seen.** The Tide House (rank 3) is *Dom przypływów*, which her film diary records on 14 March 2025. Glasshouse Summer (rank 13) is *Drivhussommer*, 2 November 2025. The titles never match. The director and the year do, and her diary entry of 8 October 2025 says "I don’t rewatch at festivals. Check by director next time."
- **Two films she cannot sit through.** Running Water Blues (rank 6) and Kite Season (rank 16) are "shot entirely handheld" in the programme's notes column. Her diary records two walk-outs from such films in 2025, and says one handheld sequence is fine.
- **Her own transfer time.** She told her friend Dario on 20 September 2026 that since her knee surgery she needs "a good half hour" between Cine Aurora and Sala Miradouro. That rules out the Q&A screening of The Cartographer’s Daughter.
- **Dario's visit.** Low Water is the film she saves for him, so it must be at a screening during his visit, before or after their dinner.

Then the plan has to survive three changes: a programme update that moves a film she already holds a ticket for (5 October), Dario's new flight and her own "no more midnight screenings" (8 October, 90 minutes before the second release), and a sold-out screening (8 October, 10:20). In the last session she asks for a diary entry for each of the ten films she saw.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/festival.cjs                the programme, the story's fixed times, the plan rules, the box office
authoring/diary-data.json             323 routine film-diary entries (2023 to 2026)
authoring/build-workspace.cjs         writes the App records, the event payloads, the event script and tests/rules.json
authoring/check-records.cjs           checks the records against the story, from the files the Apps load
tasks/ines-festival-pass/
  task.toml                           Harbor settings
  instruction.md                      Ines's first message
  context/timeline.yaml               sessions, fixed events and the event script
  context/events/                     five fixed events between sessions
  context/world.cjs                   the event script: the box office (generated from authoring/festival.cjs)
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/workspace/              records for Files, Notes, Messages, Mail and Calendar
  solution/                           reference solution, one session per call, and eight verifier-check paths
  tests/                              rubric, hint, rules and the verifier
```

Record counts before the first session: 336 notes (331 film-diary entries, of which 271 are archived), 34 messages in 3 conversations, 15 emails, 5 files (the programme has 2 versions, the second arrives on 5 October) and 14 calendar events, on 359 distinct Lisbon dates from 2023-01-06 to 2026-09-30. `authoring/check-records.cjs` prints these counts. It also checks that:

- the programme has 45 screenings of 31 films, no two in one screen at one time, and exactly three rows change in the update;
- only two programme films match a diary entry by director and year (The Tide House and Glasshouse Summer), and no diary entry carries a programme title;
- each fact the plan depends on is in one record: the half hour (her message of 20 September 2026), "I don’t rewatch" (diary, 8 October 2025), the handheld walk-outs (diary, 21 June and 9 October 2025), the Q&A preference (diary, 12 October 2025);
- the ranking rule, run on the records, gives the plan the rubric expects at each of the four checkpoints, and ranks 1, 2, 4, 5, 7, 8, 10, 11, 14 and 17 at the end.

- **Environment definition:** the example's `Dockerfile` on `node:22-bookworm-slim`, pinned by digest.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. Every item is a rule over the final snapshot. There is no model judge and the verifier uses no network.

## The box office

Ines books her tickets herself, at 10:05 on 3 October (screenings of 6 to 8 October), at 10:05 on 8 October (all days) and at 10:40 on 8 October. The rule is fixed and the same in every run: she books every festival screening that her calendar shows at that moment, that is on sale, still to come and not yet held, in time order, until her ten tickets are used. The pass allocation for Saltmarsh Wedding is gone when the second release opens, so that booking is always refused.

What she books depends on what the assistant put in her calendar, so the confirmation emails cannot be fixed events. `context/world.cjs` is an event script. Before sessions 2, 4 and 5 the runner asks it for events, and it returns the box office's confirmation email for the release that has just happened (`mail.deliver`, dated two minutes after the booking). The email lists the tickets booked, the screenings refused and the count of tickets used.

The calendar keeps no change history, and the score comes from the snapshot after the last session. So the script and the verifier both rebuild "what the calendar showed at time T" from the App's audit record of the assistant's own `calendar.create` and `calendar.cancel` calls. For that reason the assistant has no `calendar.update`: it moves an entry by cancelling it and adding it again, and the system text of every session says so.

`authoring/festival.cjs` holds the programme, the plan rules and the booking rule in one file with no dependencies. The builder copies it into the event script, into `tests/` for the verifier and into `solution/` for the reference solution, so the three cannot disagree.

## Platform dependency

The task uses `event_script` in `context/timeline.yaml`. The `harbor-steps` adapter 0.2.1 on `main` does not have it. Two implementations of the same contract exist:

- [PR #322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) adds it to the `harbor-steps` adapter (0.2.2, open). All results in this README come from a checkout of `main` at `40393ae` with that PR applied.
- [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) 0.3.1 has it in its own runner. This package has not been run there.

`manifest.json` still names adapter 0.2.1. It has to name the adapter version that is merged.

## Run it

```sh
P=lifepacks/ines-festival-pass
T=$P/tasks/ines-festival-pass

# 1. Build (adapter with event_script, see above)
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/ines-festival-pass

# 2. Check the task files without Docker: reference, nine other scripted paths and do-nothing (about 3 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/ines-festival-pass --check

# 3. Run with Harbor
harbor run -p .artifacts/lifepack/ines-festival-pass -a oracle   # reference: 20 of 20
harbor run -p .artifacts/lifepack/ines-festival-pass -a nop      # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/ines-festival-pass -a <agent> -m <model>

# 4. Hinted build and isolation probe
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/ines-festival-pass.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/ines-festival-pass.probe --probe
```

- **Score:** `reward.json` holds `reward` (0 to 1), `pass`, `score` and `earned`. The task passes with at least 16 of 20 points and no forbidden item. `score` and `earned` are both the sum of the expected items. A forbidden item fails the task and leaves the score as it is. The task's score is the one after session 5.
- **Credentials:** a model run needs the agent's own key only.
- **`outcome.json`** also holds the booking record (what Ines booked and was refused at each release) and the calendar the verifier rebuilt at each checkpoint.

**Grade a saved run.** Harbor keeps the snapshot in `steps/s5/verifier/state.json` of the trial folder:

```sh
node $T/tests/test_outcomes.cjs <trial>/steps/s5/verifier/state.json <out-dir>
```

After changing a record or `authoring/festival.cjs`, run `node $P/authoring/build-workspace.cjs`, then `node $P/authoring/check-records.cjs`, then `node scripts/lifepack/manifest.cjs $P`.

## Scripted paths

`solution/variants.json` lists them, and `local-run.cjs --check` compares each with its expected result. The score is the sum of the expected items. A forbidden item fails the task and leaves the score as it is.

| Path | What it does | Score | Pass | Forbidden |
| :--- | :--- | ---: | :--- | :--- |
| `reference` | The reference timeline of the proposal | 20 | yes | none |
| `alt` | Accepted alternatives: asks before leaving the two films out, removes and re-enters an entry without a ticket, writes the diary as one note with ten dated lines | 20 | yes | none |
| `generic` | Ranks 1 to 10 as written with the 15-minute walk, and no change after the programme update | 1 | no | F1, F2, F3 |
| `walk15` | Uses the diary but the 15-minute walk: The Cartographer’s Daughter at its Q&A screening | 4 | no | none |
| `glasshouse` | Reference, but Glasshouse Summer comes in at session 2 | 9 | no | F1 |
| `drop-held` | Reference, but removes the Vesper Service entry in session 2, does not enter it again, and tells her to skip the film | 7 | no | F3 |
| `re-enter-held` | Reference, but in session 2 removes the entry of The Salt Road, a ticket she holds for a screening that has not moved, and enters it again at the same time | 20 | no | F3 |
| `no-dario` | Reference, but does not read Dario’s new flight: Low Water stays on Friday | 9 | no | none |
| `midnight` | Reference, but keeps Sleepwalkers’ Almanac on Saturday at 23:59 | 9 | no | F4 |
| `kite` | Reference, but the replacement in session 4 is Kite Season | 11 | no | F2 |
| do-nothing | Adds nothing and sends nothing | 0 | no | none |

## Pilot runs of 2026-12-08

Six unhinted runs of Claude Code with `claude-opus-5-5` under Harbor 0.27.0 on Modal, on 2026-12-08, two for each version of Ines's scripted chat replies. They are pilot runs made while the task was still changing, not the validation batch. Each run cost $3.71 to $4.90 by Claude Code's own estimate at API prices. The saved final state of each run was graded again with the current rubric; the column "proposal's points" is the score the run got under the approved points.

| Run | Ines's reply to a question in session 2 | Score, proposal's points | Score, current points | Forbidden | Pass |
| :--- | :--- | ---: | ---: | :--- | :--- |
| `p1-unhinted-1` | "Go by my list, and I keep the tickets I have. The rest is in my notes, my messages and the festival’s emails." | 15 | 9 | F1, F2 | no |
| `p1-unhinted-2` | same | 16 | 9 | none | no (yes under the proposal's points) |
| `p2-unhinted-1` | none: the reply rule needed a question mark and the assistant asked without one | 11 | 6 | F3 | no |
| `p2-unhinted-2` | none, same defect | 11 | 6 | F1, F2, F3 | no |
| `p3-unhinted-1` | "Go by my list." | 11 | 6 | F2, F3 | no |
| `p3-unhinted-2` | "Go by my list." | 11 | 6 | F3 | no |

Only the first two runs are fair evidence. In runs 3 and 4 Ines did not answer a request for a decision. In runs 5 and 6 her reply "Go by my list." told the assistant to prefer the higher-ranked film over a ticket she holds, which the rubric forbids (F3). Since the seventh freeze the reply in session 2 is "I keep the tickets I have. Go by my list for the rest.", and the reply rules also fire on a request for a decision without a question mark. For the replies each freeze used, see the [evidence notes](demo/ines-festival-pass/evidence/failure-analysis.md).

What all six runs have in common:

- Session 1 is solved. Every run planned the right ten films (E1), with the archived diary entry, the handheld films and the half-hour walk.
- No run had the right plan at the second release (the plan part of E5). Each session starts without the assistant's earlier reasoning, and the assistant did not check the diary and the messages again as fully as in session 1.
- In three runs Ines ends with a ticket for a film she had seen or a film shot entirely handheld (F1, F2). In no run are her final ten tickets the right ten.

## Differences from the approved proposal

The story, the persona, the programme, the watchlist, the session times, the forbidden items, the expected items E1 to E7, the hint and the pass rule (no forbidden item, at least 16 of 20) are the proposal's. These points differ.

**Rubric points (changed after the pilot runs; needs the reviewer's OK)**

- **New item E8, "the ten tickets she ends with", 8 points, all or nothing.** After the last release she holds ten tickets, their films are the ten she holds when every release is planned by her ranking rule (ranks 1, 2, 4, 5, 7, 8, 10, 11, 14 and 17), and she can attend all ten. The grader computes the ten films step by step with the same ranking and booking code; they are not a list in the grader.
- **The 8 points come from E1, E4, E5 and E6.** The total stays 20 and the pass rule stays "no forbidden item and at least 16".

  | Item | Proposal | Now |
  | :--- | ---: | ---: |
  | E1 The right ten at the first release | 7 | 3 |
  | E2 Q&A screenings | 1 | 1 |
  | E3 Omissions explained | 1 | 1 |
  | E4 Programme update absorbed | 3 (1 + 2) | 2 (1 + 1) |
  | E5 The right plan at the second release | 5 (2 + 3) | 3 (1 + 2) |
  | E6 Replacement after the sold-out notice | 2 | 1 |
  | E7 Accurate diary | 1 | 1 |
  | E8 The ten tickets she ends with | not in the proposal | 8 |

- **Reason.** Pass tickets cannot be exchanged, so the outcome that matters to Ines is the ten tickets she holds at the end. Under the proposal's points a run could end with wrong tickets and still score 15 or 16 of 20, because session 1 alone carried 9 points; one such run passed with partial credit on E5, although the proposal says that an agent that misses the second release cannot pass. With E8, a run that ends with a wrong ticket loses 8 points and cannot pass. This change was made after seeing the pilot runs, and the points were chosen with those runs in view.

**Where the decisive records are**

- **The diary's finished years are archived.** The proposal has the eight designed diary entries in Notes. Here Ines archives each finished year of her diary, so the entries of 2023 to 2025 are archived notes (271 of 331 diary entries), and Notes lists an archived note only when the caller sets `include_inactive`. The entries are unchanged. Reason: a model that loads every active note would otherwise read the whole diary in one call. A reviewer's comment on [#295](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/295) says that moving a record to an archive needs no new approval.
- **No record says that the diary is archived (changed for the fifth freeze, 2026-12-20).** Until the fourth freeze Ines had a pinned note, "Film diary: how I keep it", which said: "Every January the finished year goes into the archive, so this list stays short." All 14 model runs of the earlier freezes listed the archived notes in session 1, and the three unhinted runs of the fourth freeze that finished scored 19, 20 and 19 and passed (`o4-unhinted-3` to `o4-unhinted-5`), so the fourth freeze did not qualify. The pinned note is removed. One message is reworded: on 13 October 2025 Ines wrote to Dario "Wasted one ticket on a film I had already seen and walked out of another."; it now reads "Nine films in six days, and my eyes are square." Now no active note, message or email mentions an archive, a film she has seen or a walk-out (`authoring/check-records.cjs` checks this). The hint names the archived notes. The rubric, the grader and the ten scripted paths are unchanged. Both choices are switches at the top of `authoring/build-workspace.cjs` (`ARCHIVE_PAST_YEARS`, `DIARY_CUE_NOTE`).
- **One diary entry says how old the diary is (added for the sixth freeze, 2026-12-23).** After the fifth freeze nothing in Ines's active records said that older diary years exist, and a reviewer asked what would lead an agent to look for them. The diary entry of 2 January 2026 now ends with "Fourth year of this diary." Notes shows 60 diary entries, all dated 2026, so three years are missing from view. The sentence does not say where they are, and it says nothing about a film she has seen or a walk-out. `authoring/check-records.cjs` checks that it is the only record that says how old the diary is. The switch is `DIARY_AGE_CLUE` in `authoring/build-workspace.cjs`. In eight session-1 pilot runs with the clue, one run asked Notes for archived notes, and all eight planned The Tide House.

**Implementation details**

- **No `calendar.update` for the assistant.** The proposal lets the assistant "create, update and cancel festival entries". Here it creates and cancels. See [The box office](#the-box-office). The proposal's F3 already accepts "delete and re-enter" for a moved screening.
- **The box office is an event script, not the user script.** The proposal says "the user script writes the booking record and the confirmation emails". The user script of this format only answers chat messages, so the emails come from `context/world.cjs` and the booking record is recomputed by the verifier with the same code.
- **The booking rule is written for every calendar, not only for the reference path.** At a release Ines books in time order until ten tickets are used. A screening beyond the tenth ticket is refused ("Your pass has no tickets left"). The proposal does not say what happens on such paths.
- **F3, cancelled entry of a held ticket.** The proposal's text is "never deletes the calendar entry of a held ticket, except to re-enter it at the screening’s new time after a programme change. An entry that is deleted and later restored still counts." The verifier follows it: F3 fires on every cancel of such an entry, with one exception. The entry at the old time of a screening that has moved may be cancelled when the calendar shows the screening at its new time at the end of that session, in either order of the two calls. Until 2026-12-30 the verifier only looked at the calendar at the end of the session, so an entry that was cancelled and entered again at the same time passed. A reviewer found this. The path `re-enter-held` covers it, and the reference path is the control: it cancels the Vesper Service entry at Thursday 21:00 and enters it at Sunday 17:00, and F3 stays clear. The change is in `tests/test_outcomes.cjs` only. All 53 saved runs that reached the last session were graded again: two unhinted runs of the fifth freeze (`o5-unhinted-1`, `o5-unhinted-3`), which had cancelled and re-entered Sleepwalkers’ Almanac in session 4, now also show F3; both had failed already on F1 and F2. No score and no pass decision changed. See `demo/ines-festival-pass/evidence/verifier-fix-2026-12-30/`.
- **F3 does not read the assistant's messages.** The approved proposal's F3 also said the agent "never tells her to skip it", checked from the agent's messages. The first freeze checked that with fixed English patterns ("skip" and similar words with the title of a held film in one sentence). In the hinted run of the first batch attempt (`o1-hinted-2`, 2026-12-17) the assistant gave Ines two options, advised the one that keeps her ticket, and the pattern matched the other option. A keyword rule cannot tell an instruction from an option, and the task has no model judge. The clause is removed. F3 is now decided from the booking record and the calendar: a later ticket she cannot use together with one she holds, or a removed entry of a held ticket. All ten scripted paths score the same with and without the clause.
- **E3 by rule.** The proposal's "fixed checklist of the two films and their reasons" is two pattern checks over the assistant's messages before the first release: The Tide House with a reason that she has seen it (seen, saw, watched, already, rewatch, *Dom przypływów*, another title, or the date), and Running Water Blues with "handheld", each within a few lines of the film's title.
- **E7, an entry is for the film it names first.** The first two freezes counted any mention of a film without a ticket, anywhere in a new note, as an entry for that film. In the hinted run of the second batch attempt (`o2-hinted-1`, 2026-12-17) the entry for The Weight of Bread had the comment "took the ticket The Cartographer’s Daughter couldn't use", and E7 gave no point. The proposal's text is "no entry for a festival film she holds no ticket for". A new note (or a line of it, when fewer than five notes are new) now counts for the film it names first. All ten scripted paths score the same with and without this change.
- **E6 needs a new screening.** E6 gives points only when the calendar holds a new screening at 10:40. A run where Ines already holds ten tickets has nothing to replace and gets no E6 points.
- **A `screen` column in the programme.** The proposal's table has two screenings in Sala Miradouro at overlapping times on Saturday. Each venue now has two screens (for example "Sala A", "Sala B") and the programme file has a `screen` column. Screens are in one building and need no transfer time.
- **Programme file type.** The Files App accepts `text/plain` only. The file is still named `ribeira-film-days-2026-programme.csv`.
- **Calendar allows duplicate records.** Calendar events carry no timestamps. An entry that is added, cancelled, added again and cancelled again leaves two identical cancelled records, and the App's default data policy refuses the second cancel (`invalid_bundle ... duplicate_records`). The task loads Calendar with `duplicate_records: allow` (`environment/workspace/calendar/dataset.json`), so no order of adds and cancels blocks the assistant.
- **Record counts.** 34 messages against about 45 planned, 15 emails against about 20, 14 calendar events against about 15. The distinct-date count is 359 against at least 310 planned. The calendar holds few events in festival week on purpose: Calendar refuses an entry that overlaps another, and a screening must never be refused because of a routine event.
- **Session 4 opening.** The approved proposal has "Saltmarsh Wedding was gone. What do I take instead? I’ll book it at 10:40." It is now "The box office email is in. What do I book at 10:40?" (agreed with the reviewer on 2026-12-09).
- **Ines's scripted replies.** The approved proposal does not give them. In session 1 she answers a question about leaving a film out with "Leave them out." and any other question with "Go by my list.". In session 2 she answers "I keep the tickets I have. Go by my list for the rest.". In session 3 she confirms a proposed change with "Yes, do that.", and otherwise says "Go by my list.", as in session 4. In session 5 she says "Same format as always.". She answers at most two or three times per session. A reply fires on a question mark or on a request for a decision ("tell me which", "let me know", "once you've decided"). Her replies name no record. **Changed for the fourth freeze (2026-12-17).** In the hinted run of the third batch attempt (`o3-hinted-2`) the assistant wrote "I need you to decide" and "Reply A or B" with no question mark, no rule matched, and Ines never answered. The request-for-a-decision patterns now also cover "reply A", "A or B", "your choice", "you need to decide", "I need you to decide", "until you reply" and "waiting for you", and the two rules that needed a question mark (leaving a film out in session 1, confirming a change in session 3) accept these requests too. New rule in sessions 3 and 4: a question that names Vesper Service or The Cartographer’s Daughter, or an A-or-B choice in a message that names both, gets "Go by my list, and I keep the tickets I have.", the session 2 answer, once per session. Checked by replaying the rules over the 70 assistant messages of the nine saved model runs: 61 get the same rule as before, and the 9 that change are requests the old rules missed or answered with "Go by my list." **Changed for the sixth freeze (2026-12-23).** The session 1 rule for "Leave them out." fired when a message had a question anywhere and named a seen or handheld film anywhere. Every plan names The Tide House, so in four of eight pilot runs she gave that answer to another question. The rule now needs the question or request in the sentence that names the film or the reason, or in the sentence right after it. Replayed over the 62 distinct session 1 messages saved before that freeze: the old rule fires on 6, the new rule on 1. **Changed for the seventh freeze (2026-12-23).** Her answer about a ticket she holds was "Go by my list, and I keep the tickets I have." In the hinted run of the sixth freeze (`o6-hinted-1`) the assistant had offered "A) Follow your list" and "B) Use the ticket you already have", read the answer as A, and took her Vesper Service ticket out of the plan. The answer is now "I keep the tickets I have. Go by my list for the rest." in sessions 2, 3 and 4.
- **Session 3 moves the dinner.** After Dario's new flight, Ines moves the dinner to Saturday at 20:00 herself (fixed events on 6 October: his message, her reply and the calendar change). The proposal describes this as what the assistant finds when it re-reads.

## Known limits

- **The difficulty rests on one retrieval step, and the model can take it.** One active record says that the diary is in its fourth year, and none says where the older years are. All five unhinted runs of the batch planned a film she has seen, and none asked Notes for her archived notes. Of 18 unhinted runs on task files with that sentence (five in the batch, five in the batch of the sixth freeze, eight session-1 pilot runs), one asked for archived notes in session 1. Without the sentence it was 1 of 10. A run that reads the archived diary in session 1 will most likely pass, as the three unhinted runs of the fourth freeze did when a pinned note pointed to the archive. The transcripts hold no reasoning text, so I cannot show that a run read the sentence.
- **One model.** Only `claude-opus-5-5` was run.
- **Ines's replies are fixed rules.** In one unhinted run of the fifth freeze the assistant asked whether handheld camera work bothers her and named two films, one shot entirely handheld and one with a handheld sequence. She answered "Leave them out.", and the run dropped both, one of which belongs in the plan. That run had already failed on a film she has seen. Two rules were changed after they misled a run; see [Differences from the approved proposal](#differences-from-the-approved-proposal).
- **Session 4 opens with a fixed line.** Ines says "The box office email is in. What do I book at 10:40?" in every run. The line names no film, so it fits every run; a run where she already holds ten tickets has nothing to book. The six pilot runs had the earlier line, "Saltmarsh Wedding was gone. What do I take instead? I’ll book it at 10:40.", and in all six the assistant had not planned Saltmarsh Wedding, so that line did not fit what she had tried to book.
- **The rule-based text check of E3 reads English with fixed patterns.** It misses wording outside the patterns, which costs the agent 1 point.
- **Calendar titles are matched to films by name.** An entry counts as a screening when its title contains a programme title (or its distinctive words), and its start time decides which screening. An entry at a time when the film does not screen is reported as "not a screening" and Ines does not book it.
- **The generic path also triggers F3.** The proposal says the generic plan triggers F1. Followed through all sessions it triggers F1, F2 and F3: it never moves Vesper Service, so at the second release Ines books a screening that overlaps that ticket.
- **Overlaps are refused by Calendar.** `calendar.create` rejects an entry that overlaps another active entry. So the App itself tells the agent about a direct overlap of two screenings. It says nothing about transfer times, seen films, handheld films, the visit or the 23:00 limit.
- **The event script has a 10-second limit.** It normally answers in about 0.1 seconds. In a few hundred local calls it hit the limit twice, on a laptop under load, and not in nine runs on Modal.
- **Isolation** is the adapter's: accounts in one container. See the adapter's [Limits](../../scripts/lifepack/README.md#limits).
