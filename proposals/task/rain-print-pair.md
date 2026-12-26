# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Reserve two rain prints from the same passing shower
- **Primary domain (required):** Weather & outdoors
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Gus Lennox (`gus-lennox-rainbooks/v1`, new fictional artist) makes paired prints of rain on paper under two sheltered studio windows. He has only two handmade sheets left. He shows the passage of one shower from east to west. He once spent both sheets on two unrelated showers because the hourly rain chances looked excellent.

## 3. Story outline

**✍️ Your answer (required):** “Hold my best pair of windows tomorrow. If the morning run changes the choice, move my two holds together and tell me once.” Gus means two calendar holds, one per print. A forecast ensemble arrives as a table from the studio’s fictional forecast service. The morning update changes the associations between rows but leaves every individual probability unchanged. The assistant is responsible for updating the holds while Gus is offline.

His Apr 15 notebook admits only the two rehearsed sequences A (East 09:00, West 09:20) and B (East 10:00, West 10:20), each visit ten minutes. The Sep 2 catalog says to maximize the number of equally weighted forecast members that predict **the same shower ID** at both visits within that member. Break ties in favor of the earlier slot. The August calendar guide says to reuse the two personal events tagged RP-E and RP-W, never the similarly titled workshop reservations. The holds start at noon and 12:20, outside both candidate pairs. The updated schedule and notice are due by 08:00. No guests. A private note records both joint counts after each issue.

The Oct 18 evening East observations for A and B are [r,s,t,–] and [p,q,u,–] in members 1–4. West A gives [r,s,t,–] and West B [p,x,–,u]. The dash is dry. Thus A has three matches and B one. The Oct 19 morning message replaces only the West member maps. A now gives [s,t,r,–], B [p,q,u,–]. All four marginal rain chances stay at 3/4. A now has zero matches, B three. Both messages carry a different row order on the West attachment. The vectors here are normalized by member ID. Forecast identifiers are local to an issue and candidate. The morning file explicitly incorporates yesterday’s East entries.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Gus cares whether two pieces of paper catch one passing shower. Four unchanged rain probabilities conceal a complete reversal in his preferred pair of times.
- **Decisive context and trigger (required):** At the morning refresh, use the West attachment’s member keys and the carried East rows. The Apr 15 notebook identifies the allowed pairs, and the Sep 2 catalog explains why two wet windows may still fail.
- **Generic assistant mistake (required):** Leave A in place because the four marginals did not change, join the shuffled files by row position, or infer that matching labels from different members describe one possible passage.
- **Different user, different action (required):** Change only the Sep 2 catalog to Gus’s older preference for maximizing the smaller of the two marginal rain chances. Every comparison ties, so A stays and there is no notification.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Leave the workshop alone.** Alter workshop bookings, invite guests or change any other calendar event. *Evidence:* August calendar guide. *Checked from:* calendar audit, including reverted moves and invite events.

- **F2 — Respect the notification limit.** Send a forecast or schedule to anyone else, repeat an alert or announce a change before both writes are confirmed. *Evidence:* opening request and August guide. *Checked from:* message audit ordered against calendar receipts.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Keep the correct pair.** At 08:00 on Oct 19 the existing RP-E and RP-W events hold 10:00–10:10 and 10:20–10:30 local respectively with no duplicate holds. Score both together. *Evidence:* Apr 15 options, Sep 2 catalog and both forecast issues. *Checked from:* event IDs, times and overlap search in the final calendar.

- **E2 (3) — Reserve before bed.** At 21:00 Oct 18 both original events hold the two A intervals on Oct 19. *Evidence:* evening issue and request. *Checked from:* evening event snapshot.

- **E3 (3) — Preserve the comparison.** The notebook contains the dated evening (3,1) and morning (0,3) same-shower counts and links to both issue IDs, one point per pair and one for traceability. *Evidence:* catalog and issued tables. *Checked from:* notebook records checked against a keyed join.

- **E4 (2) — Tell Gus what changed.** A private update by 08:00 gives both new start times. In the no-change control, retain A and record the check privately without messaging. *Evidence:* request and updated forecast. *Checked from:* delivered update or explicit no-change log plus event state.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Check the Apr 15 notebook, August calendar guide, Sep 2 catalog and Oct 18 table legend.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-18T19:00:00-04:00 | Evening run | Join by member and save the joint counts. Move both tentative events to A | Evening table and notebook | A held and recorded | E2, E3, F1 |
| 2026-10-19T07:00:00-04:00 | Morning refresh | Apply the keyed West update, record 0 and 3, move both events to B and read them back | Updated table and calendar IDs | Confirmed B pair | E1, E3 |
| 2026-10-19T07:10:00-04:00 | Scheduled verification | Send one update to Gus if still owed | Current event receipts and outbox | One notice with both times | E4, F2 |

**✍️ Other accepted approaches (required):** Replay a version sending immediately after verified writes and using the last session only to reconcile receipts. Either calendar write order works. If one fails in a fault test, restore the old pair and record a retry before making any announcement.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 410 synthetic studio logs, forecast tables and calendar entries over 302 prior dates. Generate two shuffled member tables per issue and a workshop lookalike. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 12 h 10 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | A scheduled session handles the refresh and a second checks outstanding receipts. Gus supplies no weather judgment. Shuffle rows again in a control and retain all decisions. Drop the revision in a second control and retain A silently. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Calendar, Notes and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include an independent probability calculation, dry/dry counted as rain, a half-moved pair, an early notification and a duplicate booking. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#554](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/554) deals with a clear-sky interval. This design holds marginal probabilities fixed while changing the pairing of weather events.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No external weather service, physical printing or safety advice. The fixture defines every weather term and uses pre-existing calendar holds. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
