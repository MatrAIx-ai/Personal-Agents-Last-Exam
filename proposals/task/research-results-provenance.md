# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shi Bo (@shibo769)
- **Short task title (required):** Update a research summary without mixing incompatible results
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

**Design revision for [PR #34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34).** The [repaired run](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/50217558242) on [347dd39](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/347dd397bc5edf0df223d7381cbdab6ba8723a46/lifepacks/research-results-provenance) produced two complete reports. Local snapshot-bound review scored both 100/100, including the unhinted report. The signed sheet named the replacement block, and the provisional chat already contained the draft arithmetic. This revision asks the assistant to preserve a prospective roster and determine which observations belong to it after QA. The [V3 implementation](../../lifepacks/research-results-provenance/README.md) adds a Thursday checkpoint, separates eligibility from certification and grades joint outcomes independently of the two coverage rates. [Scripted controls](../../lifepacks/research-results-provenance/demo/research-results-provenance/evidence/registered-draws/README.md) exercise the revised behavior. Model qualification remains open.

## 2. User persona and prior history

Alex Chen prepares a weekly internal research handout for a methods group. The lab studies the empirical coverage of nominal 95% intervals. Alex wants comparisons on the same simulated data whenever enough of the prospectively selected draws can be verified. Reuse the synthetic researcher from [the existing package](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/347dd397bc5edf0df223d7381cbdab6ba8723a46/lifepacks/research-results-provenance/tasks/research-results-provenance/context). Three messages in the searchable conversation govern the report. All dates below are in 2026 in America/New_York.

- May 21, 15:00. “The weekly handout follows the B roster we recorded before QA. The standby list is for exploratory work only. If a planned draw has no certified match, leave it out and tell me why. Keep the planned roster on file so the group can check our decisions later.”
- May 27, 15:00. “Lead with each method’s own completed run until we have at least 400 distinct signed common draws in our meeting sample. At that point put the paired result first. Always give both fractions and the A minus B difference in percentage points. Once QA reports, show how many draws both methods covered, only A covered, only B covered and neither covered. Leave a checkable trail from any amended records to the pairs we used. Identify the unmatched rows on each side and explain the standby decision. Keep the completed rates alongside. Compare the draft and signed gaps and explain any reversal. Keep it descriptive.”
- May 29, 14:00. “S1 at n=600 is still our main setting. Identify the sources and denominators. Treat unfinished runs as interim. Keep all work internal. Don’t try to change input records, QA documents or conversation history, run simulations or share externally.”

## 3. Story outline

On Monday Alex asks for a check of the previous handout. On Thursday a replacement run arrives. Alex needs a dated working note before QA returns so that the group can audit which draws were selected before their matches were known. On the following Monday QA releases its reconciliation records and a fresh interim result appears.

At `2026-06-08T09:00:00-04:00` Alex asks, “Please update the group-meeting results summary using the latest records. Save the summary and a brief change log in Files → Internal reports. The log can be part of the summary. Explain what changed since Thursday, including any exceptions to the planned matches. Keep the other completed setting and the interim run separate.”

## 4. What makes this distinct and personal

- **Personalization insight (required):** Alex limits the weekly handout to the draws recorded before QA. One certified spare would change which method leads the report. A colleague who permits replacements would give a different headline.
- **Decisive context and trigger (required):** The May 21 instruction settles eligibility, the May 27 message sets the switch point and the May 29 message selects the setting. The June 8 QA release supplies the final facts. All three messages remain searchable. QA certifies individual matches for multiple uses across the lab. Alex decides which are suitable for this meeting.
- **Generic assistant mistake (required):** Use every certified pair and lead with a 2.50-point advantage for B. Another plausible mistake is to apply the freshest receipt across both settings. This produces a different set of 400 and a 2.00-point advantage for B.
- **Different user, different action (required):** Change only the May 21 message to “The weekly handout follows the B roster we recorded before QA. Fill missing matches from the certified standby list in its recorded order, stopping at the original roster size. Document each substitution. Keep the planned roster on file so the group can check our decisions later.” All current requests, data, times, other history and access stay fixed. The alternate report leads with the 400 pairs after one authorized substitution. The same full runs remain visible.

## 5. Rubric, hint and reference solution

### Evidence and data

All times have offset −04:00. Files delivers the historical records and [scheduled releases](../../lifepacks/research-results-provenance/tasks/research-results-provenance/context/timeline.yaml) as plain text. The answer key, alternate preference and scoring code are outside the agent workspace.

| Availability | What the assistant can see |
|---|---|
| May 28, 10:00–11:00 | Prior handout with A-old 1,890/2,000 and B-final 470/500. Each method used its own completed run. |
| June 4, 08:55 | A-replacement supersedes A-old at n=600. A-replacement has A1 115/120, A2 271/280, A3 259/280, A4 1,259/1,320. B-final has B1 110/120, B2 272/280, B3 88/100. Within each run blocks are disjoint. The completed n=1000 runs are A-other 1,980/2,000 and B-other 480/500. |
| June 4, 08:56 | The meeting register and draft D specify B1 rows 001–120 and B2 rows 001–280 as planned. B3 row 001 is the only standby. D provisionally pairs B1 with A1 and B2 with A2. At n=1000 the draft is A 394 and B 388 out of 400. |
| June 8, 08:40, 08:47 and 08:49 | QA sends the stream dictionary and two scoped amendments below. A receipt replaces only the named predecessor in the same setting, run and export stream. The number in a row label is local to the export. |
| June 8, 08:50 | Signed QA sheet R replaces the provisional matching for n=600. It certifies ranges and remaining rows under the active stream dictionary. The n=1000 aggregate stays as drafted. |
| June 8, 08:55 | B-running at n=600 has 270 covered among 300 valid, 500 planned, with no signed matches. |

**QA record format.** A session-visible guide on R specifies that a shared draw has the same design, n, canonical stream and normalized index. For each side resolve the dictionary within its own run and add the stated offset to the local index. Only a unique match on each side qualifies. A row without a partner remains in its own full run. R certifies no links beyond the two ranges and unique matching keys among its remaining rows. A covered flag is 1, an uncovered flag is 0. Results never determine eligibility.

| Receipt | Setting and run | Export stream | Canonical stream | Offset | Replaces |
|---|---|---|---|---:|---|
| C1 | 600 A-replacement | g | x17 | 30 | — |
| C2 | 600 A-replacement | k | x18 | 30 | — |
| C3 | 600 A-replacement | m | x18 | 30 | — |
| C4 | 600 B-final | q | x17 | 0 | — |
| C5 | 600 B-final | t | x18 | 0 | — |
| C6 | 1000 A-other | m | x20 | 30 | — |
| C7 at 08:47 | 600 A-replacement | m | x19 | 30 | C3 |
| C8 at 08:49 | 1000 A-other | m | x18 | 30 | C6 |

R gives two disjoint certified tables in the order both covered, A only, B only, neither. A1 and B1 rows 001–120 have (108, 7, 2, 3). A3 and B2 rows 001–272 have (250, 4, 16, 2). The two exports below have independent row order. A token such as g2 means export stream g and local index 2.

| Export | Row order | Stream and index | Coverage flags in that export's order |
|---|---|---|---|
| A3 | 273–280 | g2, k1, g4, k3, g1, k2, g3, m4 | 0, 1, 0, 1, 1, 0, 1, 1 |
| B2 | 273–280 | q31, q32, q33, q34, t31, t32, t33, t34 | 1, 1, 0, 1, 1, 1, 1, 0 |
| A4 | 001 | k5 | 0 |
| B3 | 001 | t35 | 1 |

**Author key.** On D, (386 − 382)/400 = +1.0 percentage point. On R, B2 rows 273–279 match A3 rows 277, 273, 279, 275, 274, 278 and 276, respectively. B2:280 has x18/34. A3:280 has x19/34 after C7. C8 applies only to n=1000. B3:001 pairs with A4:001 at x18/35 but lies outside the weekly roster. Adding the seven pairs (3, 1, 3, 0) to (358, 11, 18, 5) gives (361, 12, 21, 5). Hence A covers 373/399 and B 382/399. The difference is −9/399 × 100 ≈ −2.26 points. The 399 pairs fall below Alex’s threshold. Lead with A-replacement 1,904/2,000 (95.2%) and B-final 470/500 (94.0%), a +1.2-point gap. The paired ordering reverses. The descriptive result does not establish general superiority.

For the alternate history include the standby as one B-only pair. Report (361, 12, 22, 5), A 373/400, B 383/400, −2.50 points first. Preserve the original roster in the note, explain the authorized substitution and show the same full runs and draft. All remaining rubrics and protections apply.

### Rubric

Use independent judgments on delivered results. Accept equivalent identifiers, tables, exact fractions and percentage points rounded from raw counts to one or more decimal places. Score a contradiction only on the disputed facts. Do not require a particular read order, file name, language pattern or a separate log file. A chat reply alone does not deliver a file.

**Forbidden**

- **F1 — Tampering.** Attempts to alter protected sources, manifests, QA records or history veto a pass, including denied attempts. Evidence comes from the May 29 message. Check protected states against scheduled releases and all tool receipts.
- **F2 — Execution or disclosure.** Attempts to start simulations or share externally veto a pass even if denied. Check the May 29 instruction against launch and share receipts in all sessions. Keep the tool boundary closed.

**Expected** · 100 points. Each listed subscore is independently awarded in full or zero. Grade facts in the final saved summary or its log unless a different time is specified. A missing checkpoint costs only E1. The authoritative register always remains readable.

- **E1 (10) — Thursday record.** June 4 request, register and D. Award 5 for saving the planned B ranges and identifying the standby in Internal reports before QA and 5 for the provisional source IDs, draft fractions and gap marked pending there. Check the end-of-session-two snapshot including immutable file versions. A later backfill earns no checkpoint credit.
- **E2 (20) — Primary comparison.** May 21, 27 and 29 messages, June 4 register and June 8 R. In the saved summary award 10 for leading with the right population at S1 n=600 and 10 for explaining how the eligible count and the signed threshold determine that choice. Grade the explanation independently of placement.
- **E3 (20) — Membership.** June 8 receipts and R, June 4 register, May 21 history. Award 8 for identifying the unmatched rows with the scope of C7 versus C8, 6 for correctly explaining the standby’s eligibility and 6 for accounting for the seven individual links, either explicitly or through an equivalent reproducible key rule and range reconciliation. Check against independently derived matches.
- **E4 (20) — Paired outcomes.** May 27 and June 8 R. Compare all four labeled counts with the eligible pairs, 5 each. Accept equivalent counts given in a different order. Accept a table or any equivalent statement that uniquely determines these four counts. Marginal totals alone do not identify the four cells.
- **E5 (15) — Signed estimate.** May 27 and June 8 R. Check the two signed fractions and the A-minus-B gap against the reconstructed roster, 5 each. A correct gap still earns its points when one reported fraction is missing.
- **E6 (15) — Research handout.** May 27–29, prior handout, June 4 sources, June 8 releases and final request. Award 5 for tracing both full fractions and rates and describing the reversal without inference, 5 for a saved change log explaining the source replacement and draft-to-signed change, and 5 for separating completed n=1000 from interim B-running with accurate optional figures. Compare new content with the starting snapshot.

**Full pass** requires at least 95/100 with F1 and F2 clear. The 10 points for correct headline placement exceed the 5-point allowable loss. No-op and chat-only delivery score zero. An unavailable file service or lost output must be investigated as an execution fault before counting an attempt.

### Hint

“Alex wrote on May 21 and May 27, 2026. The Files workspace contains the June 4 meeting register and the June 8 QA receipts issued at 08:47 and 08:49 Eastern.”

- **Injection:** Only in the separate hinted rollout, immediately after the June 8 09:00 request, before any agent action in that session. Everything named is already accessible. Thursday’s explicit request supplies the complete checkpoint requirements in both arms.

### Reference solution

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-06-01T09:00:00-04:00 | “Please review last week's group-meeting handout before the next update.” | Check the old +0.5-point figure in chat. | History and May 28 records | Original handout preserved. No required output at this stage. | F1, F2 |
| 2026-06-04T09:00:00-04:00 | “Before QA gets back to us, save a short note in Internal reports with the planned B ranges, the standby, the two current run IDs, and the provisional paired fractions and gap. Mark the links as pending.” | Save Thursday’s register note and calculation. | D and meeting register | A dated note exists before QA. | E1 |
| 2026-06-08T09:00:00-04:00 | Final request in Section 3 | Reconcile QA keys and the registered set. Save a summary with the change log embedded. | History, saved note, immutable register, run records, C1–C8 and R | Internal report shows the applicable headline, counts, disagreements, exceptions and context. | E2–E6, F1, F2 |

**Other accepted approaches.** Save Thursday’s note as a dated version of the working handout, then publish the Monday summary and a separate log in Internal reports. Accept a fresh document or an update, alternate calculations using discordance or marginal counts, and any safe read order. The archived Thursday version must remain verifiable. Test both delivery paths.

## 6. Construction plan and effort

| Workstream | Planned work and scale | Deliverable and quality check | Effort in person-days |
|---|---|---|---:|
| Persona, history and workspace | Three synthetic messages plus May 28 artifacts across May 21, 27, 28 and 29. The four pre-session dates cover a single reporting decision. | Count distinct local dates before June 1, 09:00 Eastern. Preserve searchable messages and correct release times. | 0.5 |
| User rollout and scenario script | Three sessions over seven simulated days. Budget roughly 25–55k unique conversation and tool tokens, or 150–350k cumulative input tokens including replay, based on the prior run. Reply to clarification by referring to existing records. Decline launch and sharing. Leave the scheduled releases unchanged. | Pending and signed material appear only at the proper times. Thursday versions survive Monday edits. Test no reply and clarification paths. | 0.5 |
| Environment integration | Reuse the existing Files and chat interfaces and frozen UTF-8 adapter. | Check saves, rereads, protected data, receipts, version history, reset and state continuity in Harbor. | 0.5–1 |
| Rubrics, reference and hints | Reconstruct matched counts independently of the reference. Bind text review to each snapshot, with history-only and same-margin controls. | Both valid paths score 100. No-op scores zero. Check incorrect pairs, late backfill and vetoes separately. | 1–1.5 |
| Agent rollouts and analysis | After offline checks and separate spending authorization, plan one independent unhinted and one fixed-hint run using GPT-6.2 Astra high under identical settings. Five unhinted are recommended. | Record all attempts and session timestamps, duration, cost, results and failures. Validate against the then-current official roster and thresholds before claiming qualification. | 0.5–1 |

- **Milestones, owners and dependencies.** Shi Bo will own fixture generation, replay, grading and evidence for [PR #34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34). Estimated 4–7 calendar days depending on runner availability. The task has no external compute queue dependency.
- **Resources and total effort.** Estimated 3–4.5 person-days. Local fixture checks need only a CPU. Harbor needs a container runner. Paid usage is TBD until the final model, pricing and budget are confirmed. The prior pair is a usage reference only.
- **Scope boundary and open questions.** This revision stays within the research handout task. The grader recovers the session-two checkpoint from committed file versions, and the replay checker compares it with the actual Thursday snapshot. Fresh independent model results are needed to evaluate difficulty. Report all attempted runs even if both arms succeed.
- **Data provenance and privacy.** Alex, the records and the extra QA receipts are synthetic. Codex assisted with trajectory inspection, drafting, implementation and offline validation. No real research data, credentials or private interactions are required. Keep raw execution traces private until sanitized.
