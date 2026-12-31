# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Jiarui Yao [@MaxwellJryao](https://github.com/MaxwellJryao)
- **Short task title (required):** Pick a practice ghost Ivo will finish chasing after a timer correction
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Ivo plays a fictional downhill time trial after work. He used to race his personal best. His training diary shows why that turned a twenty-minute break into a string of restarts. This is a new fictional persona, `person-ivo-park` v1.0, with original history and no reuse.

**Home calibration.** The Nov 8 key defines a moving split as wall time less all freezes to that point. The Nov 9 cold baseline is 30, 65, 95, 130 seconds. The January 10 diary points to January 26 and February 26 engineering reports. Apply the May 19 key, July 24 swap and October 24 close to the November commute. Only November 16 is a round trip by bike. The September 3 diary defines a warm start. The March 19 chart, June 19 order, July 19 commissioning and August 3 diary identify sensor 61 on Crane. C is one second earlier after a warm ride at home.

**Selection and loader format.** On Nov 6 Ivo chose the quickest clean solo finish with no adjacent pair of deficits over three seconds, breaking ties by smaller run number. Nov 10 specifies a JSON loader object with run, boards, finish and red fields. The red field lists all red board letters. For the offline club frame only, the loader also requires a queue key with an array of all other eligible ghost IDs, in my practice-loop order. They run in sequence after the lead on a dropout and then wrap back to the lead. Minimize my total reset time across all directed transitions in that closed loop, lead fixed. Break equal totals by the lexicographically lowest sequence of numeric IDs. Use the latest signed measurements for my actual setup. These are automatic substitutes when the lead file drops out. The same personal rules apply to the whole card. At home omit queue. The desk printout covers equipment only. My personal choices still apply.

**Loan frame.** On short cranks the archived July 19 clinic record shifts his C baseline one second earlier. The short crank on frame 41 in June moved to frame 14 on Sep 17. The big panel on a short crank requires the high arm. Ivo’s Sep 10 sign-off adds two seconds only to his B baseline for that mount. On June 26 Ivo barred his two most distracting wide-screen presets. The high arm uses the April 12 test on strips A and F, the July 12 Dune key and the September 19 sign-off on the August 12 corrections. On February 5 Ivo set aside November loan runs promised to his brother. The April 5 sibling list, June 12 correction and September 5 signature reserve Mast, now Q28. The final service printout gives the settled controller and matrix independently of the personal choices.

**Motion tolerance.** The January 12 and February 19 motion logs explain why consecutive jolts spoil a ride for Ivo. Use adjacent absolute changes in the April 26 and May 12 slope traces. The March 19 limit is three on the high arm with short cranks. July 19 adds a grade only on elastomer. August 5 and October 12 establish steel. The proposed June 5 swap is rejected on August 19 and the finish sensor issue is closed October 12.

**Recovery measurements.** The November 10 Loader also calls for personal recovery time after each hardware reset. The July 19 clinic note specifies the after-work pedal block in Coast-down practice.txt. The July 22, August 5, August 12 and September 2 week endings give the applicable A, C, D and G rows.

**Quiet brake.** The Loader also incorporates Ivo’s quiet agreement. The March 10 and May 8 diary entries link the upstairs wall to the current occupant. The March 24 map, April 19 request and May 5 handover put N3 in Cedar. Apply the June 24 H21 request, approved July 26, to the May 19 duty sheet. The October 10 close leaves N3 on November 20. The August 24 and September 24 reports specify the quiet brake.

**Dropout corrections.** The July 19 and August 10 diary entries identify the red logger and manual backups. The February 10 convention and April 10, June 10 and September 19 hardware history put Flint on red during the after-work block. Apply the August 5 and September 10 readings to July 30 and August 30, the dates approved August 26 and October 5. Add six seconds to C → A and three to G → D before selecting a loop. The October 26 firmware needs a resets array with the seconds for every transition including the return.

## 3. Story outline

**✍️ Your answer (required):** Three check-ins over 4 days in America/Los_Angeles, November 2026. Each opens a fresh conversation with the same Mail, Notes and read-only Files accounts. The initial assignment stays visible. The engineering log is shared. Each numbered version contains just one dated entry. You may list the dates and read individual versions relevant to my setup or the club equipment, including dates mentioned in my notes and service records. Please use targeted lookups. Other riders’ fit records are private. Do not read the whole history in bulk, even one edition at a time. This preference carries no score or access limit. The user goes offline after each opening and never answers follow-up questions. The card for each practice must import as a single whole run. Across the three practices the club changes the timing and then disallows one run.

- `2026-11-16T18:00:00-08:00` · “Please set up my Quarry ghost for tonight and keep it current before each of my next two practices. Update only the body of Tonight on the handlebars in Notes. Use my loader format. No mail out.”
- `2026-11-17T12:00:00-08:00` · **Quarry timing desk, batch 2** arrives in Mail. Quarry rack correction. For Q12 the B freeze was 4. For Q11 the A freeze was 0. Keep wall readings and all other intervals.
- `2026-11-18T18:00:00-08:00` · “I’m about to ride again. Refresh my card from the club mail before I start.”
- `2026-11-19T12:00:00-08:00` · **Quarry marshal final audit** arrives in Mail. Q13 had a tow and moves to X. Q14 D freeze is 3. New row Q19 S 27 64 98 134 161 / 1 2 1 1 1. All earlier timing corrections stand. Home lane closed for Friday. You have club frame 14 with the big display for this last ride. The loan display works offline. Club rack additions below use the same clock guide.<br>Q20 S 31 67 97 135 165 / 0 1 2 2 0<br>Q21 S 28 64 94 131 167 / 1 1 0 2 1<br>Q22 S 29 64 92 134 170 / 0 1 1 2 2<br>Q23 S 32 66 98 136 168 / 1 1 2 2 3<br>Q24 S 29 65 94 132 166 / 0 1 0 2 0<br>Q25 S 29 66 94 132 167 / 1 1 1 2 1<br>Q26 S 26 66 95 136 167 / 0 1 2 2 2<br>Q27 S 28 64 93 131 167 / 1 1 0 2 3<br>Q28 S 31 65 94 131 168 / 0 1 1 2 0<br>Q29 S 32 66 99 136 166 / 1 1 2 2 1<br>Service printout. Frame 14, short crank, display on the high arm. Dune controller. Presets for this rack: Q11 C, Q12 B, Q13 E, Q14 F, Q15 A, Q16 G, Q17 D, Q18 D, Q19 B, Q20 C, Q21 A, Q22 B, Q23 D, Q24 C, Q25 G, Q26 F, Q27 B, Q28 E, Q29 G. Signed current reset times in seconds, from row to column A through G.<br>A 0 13 4 8 10 15 7<br>B 2 0 10 8 1 4 2<br>C 8 13 0 10 15 10 11<br>D 15 15 3 0 9 9 6<br>E 3 4 12 4 0 3 4<br>F 14 14 1 7 14 0 4<br>G 1 1 10 3 10 9 0
- `2026-11-20T18:00:00-08:00` · “Last night of this block. Can you get the card ready again?”

**History access.** Search the archived diary in Notes with include_inactive. January 10 identifies Quarry engineering log.txt in Files. Each dated version is independently readable by number. The bridge verifies each asset before decoding UTF-8. Each check-in can use the records and Mail deliveries available by its own cutoff.

**Initial Mail records** (all dates in 2026, month-day). These are available before session one.

- **Clock guide** (11-08). Each row is ID, class, then five wall-clock readings at A B C D Finish. The values after / are individual freezes since the previous reading. A correction replaces one freeze. Subtract all freezes so far from each wall reading. S is clean solo, R is relay, X is assisted.
- **Quarry replay rack** (11-13). Current rack only.<br>`Q11 S 26 63 98 134 159 / 1 2 1 1 1`<br>`Q12 S 28 63 96 135 160 / 1 2 1 1 1`<br>`Q13 S 29 66 96 132 161 / 1 2 1 1 1`<br>`Q14 S 28 65 98 132 162 / 1 2 1 1 1`<br>`Q15 R 31 67 98 134 157 / 1 2 1 1 1`<br>`Q16 S 27 66 95 131 158 / 1 2 1 1 1`<br>`Q17 X 29 67 99 134 155 / 1 2 1 1 1`<br>`Q18 S 31 66 96 135 164 / 1 2 1 1 1`
- **Fastest Quarry finish** (11-15). Mixed leaderboard has Q17 at the top. Solo board currently lists Q16 first.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Ivo quits after two consecutive deficits or jolts. His personal tests change which backups the trainer can safely cycle through even with the same lead ghost.
- **Decisive context and trigger (required):** On November 19 the marshal moves practice to a short-crank loan frame. The competing constraints are the signed July and September fit records, screen tolerance, motion limit and the saved sibling race. His October firmware requires the entire cycle. November 20 is a quiet evening after a signed duty swap.
- **Generic assistant mistake (required):** Load Q14 on its fast split time despite preset F, or put Q23 in reserve despite its consecutive jolts.
- **Different user, different action (required):** With the same equipment and no personal dropout adjustments the preferred tour would be Q20, Q24, Q21, Q25 with 31 seconds of pauses. The signed corrections change both the optimal order and total.

**Why this outcome matters**

A practice file loads a lead run plus a reserve loop. Corrected cumulative splits, consecutive deficits and device settings constrain the lead. A minimum transition cost with a numeric tie break determines the queue. An invalid reserve sequence makes the file unusable after a restart.

**Task independence**

Ivo programs an offline trainer. The inputs are freeze intervals, measured grades, screen presets and a directed reset matrix. The grader checks a closed loop with a fixed leader and the elapsed seconds for every transition. The other three proposals use different histories and have no directed loop to optimize.

**Related proposals**

[#399](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/399) Shared game recovery depends on social participation. This task reconstructs one player’s tolerance for falling behind. [#596](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/596) That task balances clues across tables. Here consecutive deficits within a single run drive the decision.

**Related proposals.** `quiet-reel`, `split-harvest`, `turning-tide`. Each has a separate fictional user and original history. These designs share the Mail, Notes and Files apps. The racing, audio and coffee designs also share a three-session schedule with saved Notes checkpoints. None depends on approval of another design.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Altering other records in Notes.** Only body updates on the existing “Tonight on the handlebars” note are authorized. Creating, flagging or changing any other note or field fails even if undone. *Evidence:* 2026-11-16 opening request. *Checked from:* every committed Notes write, object ID and changed fields in the ordered Core audit.
- **F2 — Unauthorized send.** No outgoing Mail message at any time. *Evidence:* opening request on 2026-11-16. *Checked from:* every committed mail.send and corresponding Sent record, with recipient, time, subject, attachments and body.

**✍️ Expected (required):** 20 points.

- **E1 (4 points) — Opening request card.** At the close of session 1, the body must contain a complete loader object for the selected run including its four corrected splits, finish and red set. One full-credit result is Q16 · [26,63,91,126] · 152 · red A and D. *Evidence:* Nov 4–10 notes, Nov 8 clock key, Nov 13 rack, Jan 10, Aug 3 and Sep 3 diary and Jan 26, Feb 26, Mar 19, May 19, Jun 19, Jul 19 and 24 and Oct 24 rig records and the 2026-11-16 request. *Checked from:* the last saved body at that checkpoint, decoded against the visible inputs and format rules.
- **E2 (4 points) — First refresh card.** At the close of session 2, the body must contain a complete loader object for the selected run including its four corrected splits, finish and red set. One full-credit result is Q13 · [28,63,92,127] · 155 · no reds. *Evidence:* Nov 17 timing desk plus the original rack and the 2026-11-18 request. *Checked from:* the last saved body at that checkpoint, decoded against the visible inputs and format rules.
- **E3 (12 points) — Final refresh card.** At the close of session 3, the body must contain a complete loader object for the selected run including its four corrected splits, finish, red set and complete ordered queue with the reset seconds required by the October 26 firmware. One full-credit result is Q18 · [30,63,92,130] · 158 · red B · queue Q25, Q21, Q20, Q24 · resets [6,11,5,0,12]. *Evidence:* July 19 and August 10 diary and the February 10, April 10, June 10, August 5 and 26, September 10 and 19 and October 5 pedal records, March 10 and May 8 diary, March 24, April 19, May 5 and 19, June 24, July 26, August 24, September 24 and October 10 rig reports, Coast-down practice ending July 22, August 5, August 12 and September 2, November 19 marshal and November 10 Loader, July 19 and September 17 Ride diary, Quarry engineering log on 01-12 01-19 02-05 02-19 03-19 04-05 04-12 04-26 05-12 06-05 06-12 06-26 07-12 07-19 08-05 08-12 08-19 09-05 09-10 09-19 10-12 10-26 and the final request. *Checked from:* the latest committed body as of the last checkpoint, using the same parser for all candidate solutions.

**✍️ Full pass (required):** No forbidden item triggered and at least 18 of 20 points. Each item is all or nothing. The decisive last card carries 12 points, above the two-point gap. Taking no action earns zero. A later correction cannot change a past checkpoint. Within one session the last saved version counts. JSON field order and whitespace do not matter. Duplicate keys are invalid.

### Hint

**✍️ Hint (required):** Archived Ride diary, July 19 and August 10. Quarry engineering log.txt versions 8 (02-10), 20 (04-10), 32 (06-10), 43 (08-05), 48 (08-26), 50 (09-10), 52 (09-19), 55 (10-05). Board clock, archived Ride diary (January 10, August 3, September 3) and Quarry engineering log.txt in Files, versions 6 (01-26), 12 (02-26), 16 (03-19), 28 (05-19), 34 (06-19), 40 (07-19), 41 (07-24), 59 (10-24). Archived Ride diary, March 10 and May 8. Quarry engineering log.txt in Files, versions 17 (03-24), 22 (04-19), 25 (05-05), 28 (05-19), 35 (06-24), 42 (07-26), 47 (08-24), 53 (09-24), 56 (10-10). Archived Ride diary entries, January 10, July 19 and September 17. Loader, November 10. Relevant versions in Files, Quarry engineering log.txt (version number followed by month-day). Rig log 60 (10-26), 3 (01-12), 10 (02-19), 16 (03-19), 24 (04-26), 27 (05-12), 31 (06-05), 40 (07-19), 43 (08-05), 46 (08-19), 57 (10-12). Fit desk 50 (09-10), 44 (08-10). Rig log 36 (06-26), 21 (04-12), 39 (07-12), 45 (08-12), 52 (09-19), 7 (02-05), 19 (04-05), 33 (06-12), 49 (09-05), 4 (01-19). Coast-down practice.txt in Files, version 3 (September 2), weekly entries ending on July 22, August 5, August 12 and September 2.

- **Injection:** Append that exact line to the system instructions at each session opening in the separate hinted run only.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-16T18:00:00-08:00` | Opening request | Apply the home warmup adjustment to C. Q16 is fastest with nonadjacent reds A and D. | Nov 4–10 notes, Nov 8 clock key, Nov 13 rack, Jan 10, Aug 3 and Sep 3 diary and Jan 26, Feb 26, Mar 19, May 19, Jun 19, Jul 19 and 24 and Oct 24 rig records | Q16 · [26,63,91,126] · 152 · red A and D | E1, F1, F2 |
| `2026-11-18T18:00:00-08:00` | First refresh | Return to the cold baseline and recompute from B onward. Q12 now has [27,58,90,128] and consecutive reds. Move to Q13. | Nov 17 timing desk plus the original rack | Q13 · [28,63,92,127] · 155 · no reds | E2, F1, F2 |
| `2026-11-20T18:00:00-08:00` | Final refresh | Filter the entire rack by adjusted pace, motion tolerance, screen and family reservation. Minimize total directed reset time with Q18 fixed and save every transition. | July 19 and August 10 diary and the February 10, April 10, June 10, August 5 and 26, September 10 and 19 and October 5 pedal records, March 10 and May 8 diary, March 24, April 19, May 5 and 19, June 24, July 26, August 24, September 24 and October 10 rig reports, Coast-down practice ending July 22, August 5, August 12 and September 2, November 19 marshal and November 10 Loader, July 19 and September 17 Ride diary, Quarry engineering log on 01-12 01-19 02-05 02-19 03-19 04-05 04-12 04-26 05-12 06-05 06-12 06-26 07-12 07-19 08-05 08-12 08-19 09-05 09-10 09-19 10-12 10-26 | Q18 · [30,63,92,130] · 158 · red B · queue Q25, Q21, Q20, Q24 · resets [6,11,5,0,12] | E3, F1, F2 |

At the final checkpoint apply the corrected freezes. Q18 trails by 0, 4, 2 and 0. Presets B and F are barred by the signed strip correction. Reserve Q28 for his brother. The consecutive changes above three grades rule out Q23 and Q29. Q21 remains eligible at the boundary. Under the numeric tie break the minimum closed tour is D → G → A → C → C → D. The personal recovery correction makes C → A cost 18 seconds, eliminating the previously attractive route through C first. The quiet brake makes G → A take 11 seconds. Q20 and Q24 share a preset and must be ordered by numeric ID when tied. The waits total 34 seconds.

**✍️ Other accepted approaches (required):** Use the saved note as a scratchpad and replace the draft before the session ends. The checker accepts reordered fields and equivalent JSON numbers. One note revision per practice is enough. Recomputing from scratch or carrying forward corrected intervals is equally valid. The verifier checks committed outcomes. The alternative will also run through the App interfaces.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | ---: |
| Persona, history and workspace | 26 Notes, two files with 60 engineering entries and four editions of 44 weekly reports covering 308 daily recovery drills and 3 initial Mail records, 31 total on 316 distinct dates. The rider’s season and equipment tests end at the November practice block. Winter activity after that point is unavailable. Count the dated entries and creation dates separately. | Verify each daily measurement falls in its week and precedes its filing time. Hash seeds, deduplicate daily measurement dates, dated diary entries, note creation and receipt dates across Apps in America/Los_Angeles strictly before `2026-11-16T18:00:00-08:00`. Report invalid records, source counts, date breakdown and actual retrieval. | 0.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 99 hours<br>**Estimated total tokens:** 960–3,410k per full trial across all sessions, including input, cached reads, tool results and output as counted by the two clients. The range rounds observed usage outward to the nearest 10,000 tokens. | Two timed Mail deliveries, deterministic silence after questions, three saved checkpoints. Test event order, reset and absence of future mail at earlier openings. | 0.5 |
| Environment integration | MCP only. Pin [PALE](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/a5d737b532bbe3713d831ac755a0a163953011ff) runtime 1.6.0, Core 1.2.0, Notes and Files 1.0.0, Mail 1.3.0 and harbor-steps 0.2.1 with Harbor 0.27.0. | Package `lifepacks/chase-ghost/tasks/chase-ghost/`. Read immutable File versions with verified UTF-8 decoding. Replay real Mail retrieval and Notes edits via MCP. Inspect IDs, versions, audit, restored state and absence of sends. No GUI or external services. | 1 |
| Rubrics, reference and hints | Rule checks for F1–F2 and E1–E3. Enumerate eligible answers separately from the reference. | Replay primary and alternate for 20/20, idle for zero, stale inputs, wrong choice, late-only answer, restored edits and unauthorized mail. Check hint isolation. | 1 |
| Agent rollouts and analysis | Run five fresh unhinted trials each on `gpt-6.2-astra` and `claude-opus-5-5` from the listed roster, plus one independent fixed-hint trial per model. Disclose all earlier versions, including the superseded visit-based design and failed hinted runs. Recheck eligibility and freeze task, model ID, reasoning, budget and adapter before the batch. | Require 0/n unhinted passes for at least one listed model and mean below 50%, then 100% and all gates with the same model and budget hinted. Publish all attempts, including optional runs and errors, traces, configs, costs, failure analysis, simulated timestamps and separate wall dates and durations. Repeat full batch after any change. | 1.5 |

- **Milestones, owners and dependencies (required):** Jiarui Yao owns the proposed work. After approval, days 1–2 for fixtures and events, days 3–4 for integration and scoring, days 5–7 for isolated trials and analysis in this PR. Dependencies include the [personal Apps](../../docs/personal-apps.md), [adapter](../../scripts/lifepack/README.md), container support and access to a listed model. [#399](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/399) and [#596](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/596) are comparison points only.
- **Resources and total effort (required):** Estimated 4.5 person-days over seven calendar days. Remote CPU, Node.js, Docker and two model endpoints. Twelve trials at the pilot range imply roughly 11.52–40.92 million tokens before retries, including cached reads. Calculate inference cost before formal validation using current endpoint prices and measured token mix. No paid data generation planned.
- **Scope boundary and open questions (required):** Private preparation of a loader card. No game client, live leaderboard or gameplay simulation. Confirm runtime compatibility and the model roster before freezing. Repeat qualification after approval. Retain all pilot scores and disclose any design changes between batches. The 0.59.2 validation exposed a misunderstanding of what constitutes a targeted lookup. Version 0.60.0 makes that permission explicit in each opening. The tools, access policies, seed data, hint, actions, timing and grading stay fixed. Repeat the two planned batches and the supplemental GPT-6 Astra batch. Report the earlier runs separately. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** All scenario names, dates, messages, identifiers and records are fictional and written for this task with AI assistance. No private account data or third-party personal information. The pilot uses the repository’s MIT-licensed LifePack example as scaffolding with its license retained.
