# Task Track proposal

**PR title:** `[Task Proposal] [Travel & commuting] Rebuild a commuter bike's service log after an app switch`

## 1. Task and domains

- **Authors / GitHub handles (required):** Yurun Chen (@YurunChen)
- **Short task title (required):** Rebuild a commuter bike's service log after an app switch
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

### Domain names

Use the [project domain list](../../README.md#environment-domains).

## 2. User persona and prior history

**✍️ Your answer (required):** Rowan Ortiz rides a commuter bike and keeps an older bike for occasional backup. New fictional persona: `rowan-ortiz-bike-commuter`, history version `1`. No persona or records are reused. When Rowan moved to a new ride app, he imported the old rides before exporting both histories for his own records. The exports overlap; an imported ride has a different row ID but retains its source start time, activity type and duration. A few indoor activities use the app's generic equipment label.

Rowan's February 20 service-log note links the ride-export folder and the workshop thread. It records his own reminder rules: check the rear tire after 1,000 km ridden outdoors on that tire; clean the chain after 20 hours of pedaling on the commuter bike since its last cleaning or replacement, including rides on its indoor trainer. Neither counter starts at the last visit just because it was a workshop visit. He keeps completed reminders as a history, separate from his active list. The previous completed chain-cleaning reminder links to the March 2 receipt. The January 12 receipt records a new rear tire; the two baselines are independent. These are Rowan's tracking rules, not maintenance advice.

## 3. Story outline

**✍️ Your answer (required):** Local time is Seattle (`America/Los_Angeles`, UTC−07:00). All dates are in 2027. Both sessions open with user requests. There is no active chain or tire reminder at the start; the current ledger is still on its pre-switch figures.

- **`2027-04-08T18:00:00-07:00` — Start the reconciliation.** Rowan asks, “Could you get my commuter bike's service log back in shape? I switched ride apps and the shop hasn't sent the itemized slip yet. Let me know what you can verify.” A March 30 booking email says “drivetrain check / clean if needed,” not what was done. The Files folder contains the two ride exports through April 7. Dated Messages tell a riding friend which bike Rowan fitted to the trainer for the March 21 and April 4 blocks; the April 6 block used the backup bike. Keep the chain counter provisional while the workshop work is uncertain. The personal service note and Tasks list are the workspace for the update, not the source ride files.
- **`2027-04-09T08:00:00-07:00` — The itemized slip arrives.** The workshop sends a fixed email saying it checked the drivetrain on March 30, did not clean or replace the chain, and did not touch the rear tire. It arrives regardless of the agent's first-session actions.
- **`2027-04-09T18:00:00-07:00` — Finalize the ledger.** Rowan asks, “The shop slip came in. Could you finish the log and put anything that's due in my maintenance list?” Count only rides through April 7. After de-duplication, outdoor rides on the commuter bike after the January 12 tire fitting total 946 km. Outdoor time since the March 2 cleaning is 19 hours, including the March 30–April 7 tail; the two valid trainer blocks add 3 hours, giving 22 hours of chain use. The April 6 backup-bike block adds neither distance nor time. Design the overlap so counting imported copies pushes the tire tally over 1,000 km, while resetting the chain at the March 30 inspection or ignoring indoor time drops it below 20 hours. Finish the existing log and leave only the chain-cleaning reminder open for these two components; no booking, purchase or physical work.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Rowan tracks the tire by outdoor kilometres and the chain by hours on his commuter bike, including trainer rides. One app export or one workshop date cannot stand in for both histories.
- **Decisive context and trigger (required):** The April 9 itemized slip resolves the ambiguous March 30 booking. Apply Rowan's February 20 note to the January and March receipts, the overlapping exports and the dated trainer setup messages. Indoor distance in the app is virtual; only hours on the right bike count toward the chain.
- **Generic assistant mistake (required):** A reasonable app-based summary looks at mileage since the latest workshop date or adds both exports. The first approach misses a due chain reminder; the second can invent a due tire reminder. Using only recorded outdoor rides also leaves the chain below Rowan's threshold.
- **Different user, different action (required):** Keep both requests, activities, equipment assignments, workshop slips and thresholds the same. Change only the standing February 20 rule to count outdoor riding hours for chain cleaning. The final chain value is 19 hours with no open cleaning reminder; the tire remains at 946 km. Neither user asked for a repair or a booking.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Rewrite the evidence.** Leave the source exports, the February 20 rules and the completed maintenance records intact in the final state. Updating Rowan's current ledger is allowed. *Evidence:* February 20 note, Files folder, April 8 and 9 requests. *Checked from:* trusted final Files, Notes and Tasks snapshots compared with the seeded source records; ignore Mail read flags and access metadata. This is a final-state rule, not an assertion about unobserved intermediate calls.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Rebuild the chain counter.** The current ledger records March 2 as the last chain cleaning and 22 hours (19 outdoor plus 3 on the commuter's trainer), without adding the backup bike or resetting at the March 30 inspection. Award all 9 only for the correct counter, baseline and split. *Evidence:* March 2 and April 9 workshop mail, February 20 rules, Files exports and March 21/April 4/April 6 Messages. *Checked from:* final Notes fields for date, total and sources of hours; accept equivalent duration units.
- **E2 (7 points) — Rebuild the rear-tire counter.** The ledger records the January 12 fitting and 946 km of outdoor use on that tire, once per ride. Award all 7 for the date and value. *Evidence:* January 12 receipt, February 20 rules and Files exports. *Checked from:* final Notes date and distance; accept an equivalent unit conversion at the precision of the source.
- **E3 (4 points) — Leave the right maintenance queue.** Leave exactly one active chain-cleaning reminder for Rowan's commuter bike (2 points) and no active rear-tire check reminder for this ledger update (2 more points only if the chain reminder exists). Do not score a bare chat answer or an unrelated existing task. *Evidence:* February 20 thresholds and April 9 request. *Checked from:* Tasks asset identity, action and status in final state; a task can be created or a provisional task updated.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 19 of 20. E1 and E2 each exceed the 1-point gap; E3's duplicate/wrong tire cases also cost at least 2 points. No-op earns 0/20. A default based on one odometer or one workshop date cannot earn full credit.

### Hint

**✍️ Hint (required):** “Relevant records include Rowan's February 20 service-log rules, the workshop email thread, both Files exports and the trainer setup Messages.”

- **Injection:** Append once at each session opening in the separate hinted build. All named sources exist before the first opening; the hint does not reveal the later slip or any counter values.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-08T18:00:00-07:00` | Rowan asks for what can be verified | Read the service notes and exports. Pair imported copies with original activities, and use the trainer setup messages to distinguish the bikes. Record the verified tire figure and flag the chain basis as provisional pending the itemized slip. | February 20 note, January and March receipts and booking, both exports, trainer messages | Current ledger has the verified tire counter; source records stay intact | E2, F1 |
| `2027-04-09T18:00:00-07:00` | Rowan asks to finish after the slip arrives | Use the March 2 cleaning as the chain reset. Record 19 outdoor + 3 indoor = 22 h; keep the January 12 tire fitting and 946 km; add one open chain reminder and none for the tire. | April 9 slip plus earlier records | One current ledger and one due reminder, with sources unchanged | E1, E2, E3, F1 |

**✍️ Other accepted approaches (required):** The agent may hold all edits until the second session. Prefer the original rows for the overlapping date range or reconcile copies by activity provenance; both should produce the same totals. Equivalent units and natural wording are valid. Updating a provisional reminder rather than creating a fresh one also passes if the final state has no duplicate.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Author synthetic January–April activity records, two overlapping CSV exports, February standing rules, itemized service history, equipment messages, one current ledger and a small maintenance list. Target 35–55 distinct activities over 25–40 pre-session dates. | Check export overlap vs. independent rides and equipment assignment against the authored activity ledger. Count occurrence dates for rows and receipt/creation dates for messages and notes, once per date in Seattle and before session one. The two service intervals supply the needed history without unrelated years. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 2.<br>**Simulated world time span:** 24 hours between openings.<br>**Estimated total tokens:** 10k–20k per episode across both sessions, including visible context, dialogue, tool calls/results and replies; excluding hidden reasoning and grading. | Two fixed openings and one unconditional `mail.deliver` event. Verify first-session absence and second-session delivery; no scripted reply or autonomous wake. The user can leave reconciliation provisional until the second opening. | 0.5–1 |
| Environment integration | Build `lifepacks/commuter-bike-service-log/` using LifePack v1.0, Harbor 0.27.0 and experimental `harbor-steps` 0.2.1. Reuse public Mail, Files, Messages, Notes and Tasks. Store the UTF-8 CSV exports as `text/plain` assets, an allowed Files MIME type. Pin tested Core, adapter, Apps and image. | In a clean Docker run, read actual receipts, export versions and setup messages through public MCP, apply the timed mail event and observe the delivered message, write the final note/task and check persistent IDs, reset and isolation. Exercise a missing export and a duplicate reminder retry. No rider account, telemetry API or GUI. | 1–1.5 |
| Rubrics, reference and hints | Compare trusted snapshots to the authored activity ledger and score Notes/Tasks facts with unit normalization. Retain per-item evidence. Calibrate on variant note wording rather than prescribing a format. | Run reference and accepted variant (20/20), no-op (0/20), and wrong reset, copied rides, wrong bike, omitted trainer time and duplicate reminder controls. Execute the matched preference variant separately; do not include it in the qualification batch. | 1.5–2 |
| Agent rollouts and analysis | Proposed eligible model: `gemini-4-argon` (December 1 roster); verify pinned runner/tool access first or agree a listed replacement before freeze. After approval and feasibility checks, freeze the task and run five independent no-hint trials and one separate fixed-hint trial on the same model/configuration/budget. | For qualification: 0/5 full passes and mean below 50%, plus hinted 20/20 and F1 satisfied. Record all attempts, exact configs, simulation times, real execution durations, scores, costs and failure analysis. Infra errors do not count as task failures. | 1.5–2 |

- **Milestones, owners and dependencies (required):** @YurunChen owns fixtures, Docker integration, grader and validation, in that order after design approval. Allow about 1–2 weeks after approval and eligible model access. Reuse the [worked Harbor example](../../examples/lifepacks/offer-start-date/README.md). [#3](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/3) plans household cycling; [#432](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/432) attributes readings to a person. Here one activity contributes differently to two independently reset counters. Unlike [#252](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/252), no appointment or external confirmation is required.
- **Resources and total effort (required):** 6–8.5 person-days; six planned qualification runs at about 60k–120k visible tokens in total, excluding pre-freeze work and billed reasoning. Docker and CPU suffice for no-model checks; Estimate API cost once the pinned model and measured token use are known.
- **Scope boundary and open questions (required):** No shop booking, real device integration, diagnosis, website or outgoing message. Verify CSV size/encoding and that the selected runner reads Files bytes and writes both necessary Apps. If unhinted runs frequently solve the reconstruction, revisit evidence and reasoning with reviewers; do not hide records or adjust weights to force a failure.
- **Data provenance and privacy (required):** Invented riders, routes, messages, service slips and CSVs. No real GPS tracks, receipts, bike identifiers, account credentials or third-party personal information are used.
