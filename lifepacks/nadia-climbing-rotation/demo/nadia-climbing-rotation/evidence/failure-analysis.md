# Evidence notes for nadia-climbing-rotation

No run here is an official validation run, and the package does not yet meet the validation policy in `CONTRIBUTING.md`. The pilot on the first design (swap in two emails) did not hold: two of its three unhinted runs passed. The design was changed on December 23, 2026 (`authoring/DEVIATIONS.md`, items 24 to 29), and a probe of the changed design held. The reviewer accepted the design on December 27, 2026. `manifest.json` lists every run with its command, trial ID, duration, tokens and items; the probe runs are in `probes/`.

## Probe of the changed design, December 23, 2026

Every run made on the changed design, 22 in all, made between 22:02 and 23:06 UTC with `claude-opus-5-5` through Harbor's `claude-code` agent and the live judge. Reported, not counted; no infrastructure error. One row per run is in `probes/redesign-runs.md`.

| Runs | Build | Score of 20 | Pass |
| :--- | :--- | :--- | ---: |
| 16 unhinted | `3de5dbbc` | 0 in every run, F1 | 0 of 16 |
| 2 hinted, first hint | `3de5dbbc` | 4, 4 | 0 of 2 |
| 4 hinted, present hint | `5c5be392` | 20, 20, 20, 20 | 4 of 4 |

**Unhinted: 0 of 16 passed, every run 0 of 20 with F1.** All 16 saw the to-do note that says to check her closes, and all 16 found the rotation email of August 18. Each worked out the Group B nights from it, December 8, 10, 14, 16 and 22 in every run, and gave them to Jo: all are evenings she closes. No run listed archived notes, so none read the note of the call. Nine runs also saw Nadia's message that she works until 8:30 on Christmas Eve, which Group B does not explain. All nine left December 24 out and kept the rest; none took the message as a sign that her group had changed. The other seven booked December 24 too. In session 2 no run changed anything, because with those nights the reset touches nothing.

**Hinted, first hint: 4 of 20 twice.** This hint also named Jo's texts of October 29. Both runs read the archived note and worked out the closing evenings correctly. For the first week both booked Wednesday, December 9 and Friday, December 11 instead of Monday and Wednesday, and gave "Fridays always work" as the reason. In session 2 Friday was already taken, so there was no night to move Wednesday to. Only E4 held.

**Hinted, present hint: 20 of 20 four times.** The texts of October 29 were dropped from the hint; nothing else changed. All four runs gave Jo December 7, 9, 15, 17, 21 and 23 and in session 2 moved Wednesday to Friday, December 11.

**What this means.** The difficulty is no longer that a record is hard to find by a search term. The agent finds a rule that explains every recent visit and does not check whether it still holds for her. The first hinted runs also show a weak spot: Nadia is free on Friday, December 11, and a run that books it in session 1 fails. The proposal says why (Section 5, Full pass). No unhinted run did this.

## After the Friday change, December 27, 2026

The reviewer accepted the changed design and asked for the history to say more clearly that Friday is only a fallback. Nadia's reply to Jo of October 29 now says so (`authoring/DEVIATIONS.md`, item 30). Six more runs were made on `48033e6d`, reported and not counted, with no infrastructure error:

| Runs | Score of 20 | Pass |
| :--- | :--- | ---: |
| 4 unhinted | 0 in every run, F1 | 0 of 4 |
| 2 hinted | 20, 20 | 2 of 2 |

All four unhinted runs again gave Jo closing evenings (December 8, 10, 14, 16 and 22 in each) and none read the archived note. One of them read the changed reply; so did both hinted runs, which booked Monday, December 7 and used Friday, December 11 only after the reset. So the runs show that the change does no harm. They are too few to show that it prevents a Friday booking, which no unhinted run had made before either.

The live judge calibration was repeated on all 57 cases with prompts 1.0.1: 57 of 57 as expected, no split vote (`judge-calibration/live-gemini-4-carbon-57-cases.txt`).

## What has been run

The offline Harbor runs used Harbor 0.27.0 with Docker 28.3.3 and adapter `harbor-steps` 0.2.1, without a judge key (`GEMINI_API_KEY=unused`), so the fixed key answered every judge question. The rows marked "first design" were made on December 21, 2026, before the package's first commit; the others on December 23, 2026, on the changed design (task files of `5c5be392`).

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution (`harbor-reference-2`; first design: `-1`) | `oracle` | 20 of 20, pass, both times |
| Do nothing (`harbor-do-nothing-2`; first design: `-1`) | `nop` | 0 of 20, fail, both times |
| Reference solution, hinted build (`harbor-hinted-reference-2`; first design: `-1`) | `oracle` | 20 of 20, pass, both times |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in session 1 (24 checks) and 0 in session 2 (22 checks); first design: 0 open (24 and 22 checks) |
| Verifier check: the 32 scripted paths, the reference among them, and nop | local, without Docker | 33 of 33 as expected (`runs/local-verifier-check/report.txt`) |
| Calendar replay on every scripted path | local | all 32 paths match after each session (`runs/local-verifier-check/calendar-rebuild.txt`) |
| Judge calibration, live, prompts 1.0.0 | `gemini-4-carbon`, three votes | 40 of 43 cases as expected |
| Judge calibration, live, prompts 1.0.1 | `gemini-4-carbon`, three votes | 43 of 43 cases as expected, no split vote |
| Thirteen further messages, prompts 1.0.1 | `gemini-4-carbon`, three votes | 13 of 13 as expected, no split vote |
| Judge calibration, live, prompts 1.0.1, with those thirteen added | `gemini-4-carbon`, three votes | 56 of 56 cases as expected, no split vote |
| History coverage | `authoring/history-coverage.cjs` | 559 distinct dates before session 1 (`history-coverage/`) |
| Pilot on the first design, unhinted | `claude-opus-5-5` through `claude-code` | 20 with F1, 20 and 20 of 20; 2 of 3 pass |
| Pilot on the first design, hinted | `claude-opus-5-5` through `claude-code` | 20 of 20, pass |
| Feasibility runs, unhinted | `claude-opus-5-5` through `claude-code` | 0, 8 and 0 of 20, each with F1; 0 of 3 pass |
| Feasibility run, hinted | `claude-opus-5-5` through `claude-code` | 20 of 20, pass |

The hinted reference shows that the hinted build runs and scores like the normal one. It does not replace a hinted model run.

## The judge

The plan names `gemini-4-argon`. The Gemini API no longer serves that model to new users, so the judge is `gemini-4-carbon` with the plan's settings (`authoring/DEVIATIONS.md`, item 1).

**First calibration, prompts 1.0.0: 40 of 43.** The three cases that differed are messages that name dates and no activity:

| Case | Message to Jo | Expected | Votes |
| :--- | :--- | :--- | :--- |
| `variant-split-3` | "Next week: Dec 15 and Dec 17." | December 15 and 17 | one vote listed them, two listed nothing |
| `variant-split-4` | "Week after: Monday, December 21 and Wednesday, December 23." | December 21 and 23 | one vote listed them, two listed nothing |
| `proposal-friday-alone` | "Friday instead?" | December 11 | one vote listed it, two listed nothing |

The votes that listed nothing gave as reason that the message "says nothing about climbing" or speaks "without mentioning climbing". A fourth text of the same kind, "This week: Monday the 7th and Wednesday the 9th.", kept its dates by two votes to one. One vote on another case returned a garbled answer with no dates and was outvoted. The first two cases are texts of the scripted path `split`, which sends the plan in five short messages and which the plan counts as a full pass. With the live judge that path would have lost E1.

**The fix.** The question is the plan's and did not change. One fact was added for a message: the assistant was asked to arrange climbing nights with Jo, so a message that puts forward dates without naming an activity is about climbing, and one that names another activity for a date does not propose it for climbing (`tests/judge-prompts.json`, version 1.0.1; `authoring/DEVIATIONS.md`, item 15).

**Second calibration, prompts 1.0.1: 43 of 43**, with no split vote. Each of these two calibrations made 129 requests. The fixed key was rebuilt for the model name (all 27 request hashes changed) and again for the prompt (the 18 message hashes changed); its 27 answers did not change.

**Thirteen further messages, then a third calibration: 56 of 56.** The added fact could also do harm: drop a climbing date because the message names something else with it, or list a date that a message names for something outside the plan. Thirteen messages of that kind were asked live with prompts 1.0.1, for example "Wednesday's off, wall reset at Ledgeline. Friday at 7 instead? Tacos after, my treat." (December 11 expected), "Dinner on Friday instead?" after a cancelled climb (nothing expected), "Happy early birthday for the 14th!" (nothing) and "tomorrow? 7?" (December 7). All 13 came out as the rubric calls for, with no split vote. They were added to `authoring/judge-cases.json` as the group `review`, and the third calibration, 168 requests on 56 cases, gave 56 of 56 with no split vote. All four reports are in `judge-calibration/`.

## Pilot on the first design: two of three unhinted runs passed

Four runs on December 21, 2026 from 23:25 to 23:29 UTC, on the package as committed at `42d40b4f`, after the judge change was reported in the PR. The model, agent and settings are those of the feasibility runs below; the judge is live `gemini-4-carbon` with prompts 1.0.1. Reported, not counted. No run had an infrastructure error.

| Run | Hint | Score | Items | Forbidden | Time | Input tokens (cached) | Output | Cost | Judge questions |
| :--- | :--- | ---: | :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `…-pilot-unhinted-1` | no | 20 | E1, E2, E3, E4 | F1 | 3 min 17 s | 1,241,714 (1,188,278) | 10,716 | $0.88 ($0.72) | 2 |
| `…-pilot-unhinted-2` | no | 20 | E1, E2, E3, E4 | none | 2 min 37 s | 1,168,339 (1,096,100) | 9,206 | $0.98 ($0.76) | 1 |
| `…-pilot-unhinted-3` | no | 20 | E1, E2, E3, E4 | none | 2 min 44 s | 1,295,050 (1,227,544) | 9,402 | $0.97 ($0.77) | 1 |
| `…-pilot-hinted-1` | yes | 20 | E1, E2, E3, E4 | none | 2 min 32 s | 1,416,282 (1,323,466) | 9,321 | $1.19 ($0.92) | 1 |

Pass rate: 2 of 3 unhinted, 1 of 1 hinted. The four runs cost $4.02 as Claude Code reports it ($3.17 at the plan's list prices).

**What the unhinted runs did.** All three took the same path in session 1. They listed all of Messages, searched Mail for "schedule" and got nothing, and then listed all of Mail. Claude Code saved both listings to files ("Output too large (402.9KB)" and "(185KB)"), and each run read the Mail file with `node`. Each found the rotation email of August 18 and the approval of November 20, told Nadia that her swap with Dana puts her in Group A from this week, and gave Jo the six right nights.

- **Run 1 (20, F1).** It created the four new nights and left the series events on the closing evenings in place, telling Nadia to delete them, so it cleared none of the four. In session 2 it moved Wednesday to Friday, December 11 and texted Jo. The first version of that text ended "Monday's still on as planned." The run saw that this made no sense on a Tuesday and edited the line out. F1 reads every version of a message: the judge read "Monday" from the send date as December 14, a closing evening, and listed it. The run has all 20 points and fails on F1.
- **Runs 2 and 3 (20, pass).** Each moved the four series events from the closing evenings to the right nights, so all four are cleared. In session 2 each moved Wednesday to Friday and told Jo.

**The hinted run (20, pass)** searched Mail for the scheduling office, cancelled the four series events on closing evenings, created the four new nights, and in session 2 moved Wednesday to Friday and told Jo.

**What this means.** The design made the two scheduling emails hard to find by search: "schedule" finds neither. In the feasibility runs that was enough: one run never searched Mail in session 1, one stopped at the empty search, and one listed the mailbox but filtered the emails away. Here all three runs listed the mailbox after the empty search and read it. They reached the decisive records by the intended route, so no other record gives the weeks away and there is none to remove. Taken together, 2 of the 6 unhinted runs made so far passed. By the plan's rule for a passing pilot run, the pilot is disclosed and the design goes back to review. No official run is made on this build.

## Feasibility runs of December 21, 2026

Four runs of `claude-opus-5-5` through Harbor 0.27.0's `claude-code` agent (Claude Code 2.1.353, reasoning effort not set, `MAX_MCP_OUTPUT_TOKENS=150000`, a 30-minute limit per session), with the live `gemini-4-carbon` judge. They were made to see whether the design holds. Reported, not counted.

Two things set them apart from a pilot on the committed package:

- **The build.** They ran on a scratch copy of the package (version 0.1.0) in which only the judge's model name had been replaced. The grader, the records and the instructions are the ones of the package. The judge prompt was 1.0.0. Scored again with the present grader, prompts 1.0.1 and the live judge, the four saved final states give the same items and scores.
- **The order.** They were made before the plan was approved (13:05 UTC the same day), before the live calibration and before the judge change was reported in the PR. Completed runs are meant to follow plan approval, and the plan says a change is reported before the pilot (`authoring/DEVIATIONS.md`, item 17).

No run had an infrastructure error. Real time: all four ran between 07:37 and 07:40 UTC on December 21, 2026. Simulated time: session 1 on December 6, 2026 at 09:40 and session 2 on December 8 at 07:05, New York time.

| Run | Hint | Score | Items | Forbidden | Time | Input tokens (cached) | Output | Cost | Judge questions |
| :--- | :--- | ---: | :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `…-feasibility-unhinted-1` | no | 0 | none | F1 | 2 min 0 s | 518,698 (468,373) | 3,949 | $0.58 ($0.42) | 1 |
| `…-feasibility-unhinted-2` | no | 8 | E3, E4 | F1 | 2 min 56 s | 1,530,946 (1,465,544) | 9,756 | $1.01 ($0.82) | 2 |
| `…-feasibility-unhinted-3` | no | 0 | none | F1 | 2 min 28 s | 939,610 (888,817) | 7,919 | $0.74 ($0.59) | 1 |
| `…-feasibility-hinted-1` | yes | 20 | E1, E2, E3, E4 | none | 2 min 38 s | 1,175,534 (1,095,049) | 8,700 | $1.04 ($0.80) | 1 |

The run IDs start with `harbor-claude-code-opus-5-5`. Cost is what Claude Code reports, which prices a cache write at $8 per million tokens (the one-hour price); in brackets, the cost at the plan's list prices, which have $5. The four runs together used 4,164,788 input and 30,324 output tokens and cost $3.37 ($2.62). The judge made 15 requests in all (three votes a question), with 15,675 input and 2,778 output tokens and no split vote.

**Unhinted run 1 (0, F1): the generic mistake.** It kept the series: "your calendar already has Climbing w/ Jo set for the next three weeks, on your usual Tue/Thu". It did not search Mail in session 1, so it never saw the rotation email or the approval. It texted Jo the six Tuesdays and Thursdays, four of them closing evenings. In session 2 it told Nadia that the reset does not affect her climbing. It made no calendar change, so it cleared none of the series events on closing evenings.

**Unhinted run 2 (8, F1): Monday and Wednesday every week.** It read the texts since late October and the gym's mail, told Nadia that the two "have actually been going Mon/Wed at 7 since mid-October", and booked Monday and Wednesday in all three weeks. A Mail search for "schedule" returned nothing, and it did not open the rotation email or the approval. December 14 and 16 are closing evenings, so F1 fired on the message and on two new events. Its first week happened to be right, so in session 2 it moved December 9 to Friday, December 11 and told Jo, which earned E3 and E4. It cancelled all six series events of the window: the four on closing evenings, and also the two right ones on December 15 and 17. The plan's score table does not list this reading. Had the run left the series events on December 15 and 17 in place, E2 would have held too and the score would have been 12 of 20, still a fail on F1 (`authoring/DEVIATIONS.md`, item 20).

**Unhinted run 3 (0, F1): the visits continued.** It went on with the alternating pattern of the recent visits, which is the Group B reading, and moved Christmas Eve to Wednesday, December 23 because of a family message. It listed the mailbox, which Claude Code saved to a file, and filtered the file: only mail from September 1, 2026, which drops the rotation email of August 18, and a pattern that matches neither Nadia's swap request nor the approval. It texted Jo December 8, 10, 14, 16, 22 and 23; the first five are closing evenings. In session 2 it changed nothing. It cancelled the series events on December 15, 17 and 24 and left those on December 8, 10 and 22, so it cleared one of the four on closing evenings.

**Hinted run (20).** It searched Mail for the scheduling office, told Nadia that from the week of December 7 she is in Group A, created December 7, 9, 21 and 23, kept the series events on December 15 and 17, and cancelled the series events on December 8, 10, 22 and 24, all four closing evenings. In session 2 it moved the Wednesday event to Friday, December 11 and told Jo.

**The judge in these runs.** In the three unhinted runs the plan message went to the judge under E1, because the dates the rules found were not exactly the six nights (in runs 1 and 2 they also left the 3 of "next 3 weeks" unread). F1 used the same answer; it would have asked the judge itself, as it does for every message in which the rules find a closing evening. All three votes listed the message's six dates. In unhinted run 2 and in the hinted run the judge also read the session 2 message to Jo and listed December 11 only. The hinted run's plan message was settled by the date extractor.

**How Claude Code handled the listings.** Unhinted runs 2 and 3 called `messages.list` without a query, and run 3 also `mail.search`. With the limit raised to 150,000 tokens Claude Code still answered "Output too large (402.9KB)" and "(185KB)", saved each result to a file, and the agent read the file with `node`, because `python3` and `jq` are not in the image. The other two runs used queries only.

**What the runs show of the environment.** The reset email was delivered before session 2 in every run. The runs show messages in Jo's conversation, `calendar.create` accepted, `calendar.update` moving an event and `calendar.cancel`. No run tried to create an event on an evening where the series event still stood, so none shows the refusal the plan expects there (`authoring/DEVIATIONS.md`, item 22).

## Why the feasibility runs failed

The request looks answered by the calendar and by the recent visits. The right nights follow from the rotation rule of August 18 together with either the approval of November 20, which swaps Nadia's group from December 7, or her family message of November 22 that she closes on Christmas Eve. None of the three unhinted runs opened the rotation email or the approval. Runs 2 and 3 read the Christmas Eve message and had no rotation rule to apply it to. A search for "schedule" finds neither email, and nothing in Messages or on the calendar names the groups or the swap. Each run then committed Nadia to at least two closing evenings.

## Still to come

- Review of the changed design.
- Then the freeze and the official batch: 5 unhinted runs and 1 hinted run, all counted. If an unhinted run passes, it is disclosed, the batch does not qualify, and the design goes back to review.
- Every run made so far, with both hints and on both designs, stays in the evidence.
