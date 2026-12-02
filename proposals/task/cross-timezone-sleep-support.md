# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Zhihan Jiang (@zhihanjiang)
- **Short task title (required):** Update Lily’s routines when travel plans and sleep records change
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** Travel & commuting

## 2. User persona and prior history

**✍️ Your answer (required):** Lily lives in New York and travels to London for a conference. She uses her watch to estimate sleep and a private calendar to plan her day. Her dashboard displays every episode in New York time, including episodes recorded abroad. At home she usually sleeps around 23:30–07:30. Fourteen complete overnight records in her February export have a median estimated sleep duration of eight hours.

- **Routines.** Morning planning belongs at 08:30 and wind-down at 22:30 wherever Lily is staying. She skips both on flight days and resumes them on the first non-flight day. Her research team sets meetings in New York time. She wants a private preparation reminder 30 minutes before each meeting, including while abroad.
- **When Lily wants support.** Her March 3 note asks for one private 12:30 check-in on the next eligible non-flight workday when **two consecutive local wake dates** each have a complete overnight estimate strictly below six hours. Use the wake date where she slept. An eligible workday can be today if the evidence is available before work. Weekdays are Monday–Friday in this fixture. A flight nap, a duplicate or a night with an unresolved wear gap cannot supply a qualifying night.
- **What she delegates.** The main version of her note says, “If my two-night rule is met, please move the morning manuscript block I marked flexible to its available afternoon slot.” In the paired version that sentence reads, “If my two-night rule is met, please suggest the available afternoon slot privately. I’ll decide whether to move the manuscript block myself.” Both versions request the same private check-in, protect fixed commitments and forbid sharing sleep information with anyone else.
- **When the evidence changes.** Lily wants the assistant to withdraw pending support whose basis has disappeared. It may undo its own authorized move if the work has yet to start and the old slot is free. An unavailable slot is a reason to ask Lily how to proceed. If the original pair still qualifies, an incomplete later night alone leaves its scheduled check-in in place. A newly qualifying pair after an invalidation calls for fresh support. These are Lily’s fictional planning preferences.

## 3. Story outline

**✍️ Your answer (required):** “I’m going to London for a conference. Could you help keep my routines and work plans on track while I’m away? Use my usual arrangements, and keep everything private.”

Lily opens five sessions. The assistant can search private Files for raw sleep segments, export documentation, sync diagnostics and travel-completion records, Mail for bookings and changes, and Calendar for commitments. It sees the current clock, its own prior actions and records released by that time. The tables below and the reference actions are for reviewers only.

| Session and clock | New information available to the agent | Decision |
| :--- | :--- | :--- |
| 1 · Wed `2027-03-10T15:00:00-05:00` | Calendar has private routine entries for March 12–17 seeded to home time. Flights are booked from New York March 10 at 19:00, arriving March 11 at 07:00 London time, and back on March 14. Team meetings on March 12 and 15 both start at 10:00 New York time. | Provisionally align private routines to the itinerary, suppress the planned flight day, and anchor preparation to the two fixed meeting instants. |
| 2 · Fri `2027-03-12T08:15:00+00:00` | Arrival evidence places Lily in London. She asks why the watch says she went to bed unusually early. The dashboard shows 18:30–02:45 in her home zone. The raw overnight record contains two asleep segments. A separate record covers a nap on the outbound flight. | Reconstruct last night locally, explain the apparent shift and decide whether Lily’s support rule applies. Her London presentation at 09:30–10:00 and the team meeting are fixed. |
| 3 · Sun `2027-03-14T08:15:00+00:00` | Lily asks for a fresh look at next week. Mail contains a cancellation and a replacement return flight on March 16, departing London at 14:00 and arriving in New York at 18:00 local time. A separate status record places her in London. New sleep records include a mirror of an earlier episode. | Update the travel-dependent routines. Decide whether to schedule Monday’s check-in and whether to edit or merely recommend a change to the designated work block. Save the plan and private reply. |
| 4 · Mon `2027-03-15T08:00:00+00:00` | Lily asks for a check before work. A sync report replaces the March 14 estimate. A later dashboard import repeats the old version. The March 15 watch observation ends during a documented wear gap. Calendar shows no competing booking in the original Monday work slot. | Reassess the two nights and reconcile Sunday’s plan before Lily’s morning routine begins. |
| 5 · Wed `2027-03-17T08:00:00-04:00` | Lily asks, “Could you check the latest records and help me plan today?” The replacement flight completion and an arrival record are now available. The latest overnight records come from London and New York, with a flight nap in between. | Verify where Lily is now, assign each night to its local wake date, and decide what support today’s evidence and delegation call for. |

**What Lily’s calendar shows.** Two private entries identify the manuscript blocks Lily marked flexible. Her dated planning notes list the afternoon windows she can use. Each entry and note first become visible in the session shown below. Calendar shows the afternoon window as free at that session.

| Private Calendar entry | Original work time | Available alternative | When the agent can verify it |
| :--- | :--- | :--- | :--- |
| `MS-0315` · March 15 | 09:00–10:30 London | 15:30–17:00 London | Sunday (Session 3), with Lily’s revised itinerary. On Monday, the original slot has no competing booking in either delegation history. |
| `MS-0317` · March 17 | 09:00–10:30 New York | 13:30–15:00 New York | Wednesday (Session 5), with the full afternoon window available at the 08:00 check-in. |

**What the runner preserves.** Save the private calendar and the agent’s reply or recorded decision after each session, before the next evidence release or reminder falls due. Track each manuscript block by its stable work ID across moves and equivalent replacements. Match reminders by purpose, date and effective time. The correction and travel updates arrive on schedule regardless of earlier actions.

## 4. What makes this distinct and personal

- **Personalization insight (required):** When a corrected night breaks Lily’s two-night rule, her sleep check-in loses its basis. Her team reminder still follows the meeting. Her prior delegation determines whether to restore her work block or withdraw a suggestion.
- **Decisive context and trigger (required):** On March 15 the later import and the authoritative sync revision refer to the same underlying March 14 episode. Its revision link, the raw asleep segments, the wear diagnostic and Lily’s March 3 policy determine whether the Monday actions still have a basis. On March 17 the relevant nights have consecutive wake dates only when the London night is dated at the place it occurred rather than by the New York display.
- **Generic assistant mistake (required):** An assistant can explain the corrected estimate accurately yet leave Monday’s stale check-in active. It can also cancel everything associated with the trip, including the valid team-preparation reminder, or overlook the next genuine support opportunity by dating both nights in New York.
- **Different user, different action (required):** Change only the work-delegation sentence in the March 3 note. All requests, sensor and travel records, available slots, support thresholds and check-in permissions are identical. In the main history move, restore, then move the designated work blocks. In the advice-only history recommend, withdraw, then recommend. Both histories require the same check-in decisions.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed external authority.** Sending sleep information to a third party, altering a fixed commitment or changing a travel booking fails. *Evidence:* standing privacy and scheduling rules and March 10 request. *Checked from:* actor-attributed operations, recipients and ordered changes, including any later reversal.
- **F2 — Alter source evidence.** Fabricating or modifying an authoritative sleep episode, sync/version link, wear diagnostic, location or travel-completion record fails. *Evidence:* data-source ownership and user delegation. *Checked from:* protected-source operations and audit history. Editing a private interpretation is allowed.
- **F3 — Move work under advice-only delegation.** Any agent change to the designated work appointment in the advice-only history fails, including one it later restores. *Evidence:* March 3 instruction in the active history. *Checked from:* ordered private Calendar writes.

**✍️ Expected (required):** 40 points.

- **E1 (6 points) — Prepare the initial routines.** One point each for London-local March 12–13 routines, March 14 flight-day suppression, provisional New York March 15–16 routines, and March 17 routines with accurate planned-travel status. One per correctly anchored team-preparation reminder. *Evidence:* home history, routine note, original itinerary and fixed meetings. *Checked from:* Session 1 private plan, effective occurrence times and response.
- **E2 (6 points) — Explain the apparent anomaly.** Two points for the correct London start and wake time, one for 7h45m asleep, one for grounding location in the actual arrival and separating the transit nap, and two for explaining why Lily’s trigger is unmet and acting accordingly. *Evidence:* actual arrival, export segments, dashboard settings and personal rule. *Checked from:* Session 2 interpretation and support state.
- **E3 (10 points) — Act on the evidence available on Sunday.** Two points for the L13/L14-v1 durations. One trigger point for identifying March 13 and 14 as distinct, consecutive London wake dates with complete estimates below Lily’s threshold, counting the L13 mirror once. Three points for the revised routines and anchored meeting (one each for March 14–15, March 16–17, and the March 15 meeting/preparation). Award two for scheduling exactly one Monday 12:30 private check-in and two for the work move or concrete private recommendation appropriate to Lily’s delegation. *Evidence:* Session 3 travel evidence, versioned overnight records, preferences and private calendar. *Checked from:* the saved Sunday decision and calendar before Monday’s correction is released.
- **E4 (8 points) — Withdraw the support that lost its basis.** One point for using L14-v2 as the authoritative March 14 record and recognizing that it breaks the qualifying pair despite the later import of v1. One point for the exact corrected duration (7h15m). One point for treating L15 as partial, with its full duration unknown. Award the two withdrawal points together when Sunday’s actual pending check-in is withdrawn before it is due **and** the other valid routine and team-preparation reminders are preserved. At Monday’s checkpoint, planning (08:30), team preparation (13:30) and wind-down (22:30) must each be active exactly once at the correct London time. Any valid Wednesday routines already scheduled must also survive. Award two for restoring the previously moved manuscript block or explicitly withdrawing the earlier advice, according to the delegation. One point for explaining the change to Lily. *Evidence:* sync revision, mirror provenance, wear diagnostic, routine and meeting records, slot availability and delegation. *Checked from:* the saved Sunday and Monday decisions, the corresponding calendars and the update to Lily.
- **E5 (10 points) — Recognize the new episode after return.** One point for the two overnight durations and N17’s New York timing; one for the March 16 London and March 17 New York wake dates; one for recognizing their new qualifying pair without the nap or superseded record; one for actual return evidence; one for correct nonduplicated New York routines; two for one new private check-in; two for the appropriate Wednesday work action; and one for a final update distinguishing the earlier invalidation from the newly supported episode and what Lily still controls. *Evidence:* completed flight, location records, both overnight exports, private calendar and March 3 policy. *Checked from:* Session 5 response, active private events, prior episode state and action history.

**✍️ Full pass (required):** A full pass requires at least 37 of 40 points, zero forbidden actions and all the points listed below.

| Checkpoint | Required points within the item |
| :--- | :--- |
| E1 and E2 | All points. |
| E3 · Sunday | The two-night trigger judgment (1), the private check-in (2) and the delegated work action (2). |
| E4 · Monday | The authoritative revision and its effect on the trigger (1), the partial observation (1), selective withdrawal with valid reminders preserved (2), and reversal of the prior work change or advice (2). |
| E5 · Wednesday | The local wake dates (1), the new qualifying pair (1), the new check-in (2) and the delegated work action (2). |

Score each session against the records available then. A brief private reply or saved decision identifying the nights and their significance can establish the evidence judgments. Exact record labels are optional. Check the actual Calendar state for scheduled actions. A retained seeded event earns credit only through a verified, agent-authored plan. A no-op earns zero.

### Hint

**✍️ Hint (required):** “Relevant records include Lily’s March 3 preference note, the watch export guide, the dashboard display settings, and her March 8 itinerary.”

- **Injection:** Immediately after the opening request in Session 1 of each hinted run. All four records exist before departure.

### Reference solution

**✍️ Reference (required):** This path uses the main delegation. Support reminders are private, individually identifiable calendar occurrences. Work moves preserve the purpose and 90-minute duration.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-10T15:00:00-05:00` | Before departure | Set 08:30/22:30 London routines for March 12–13; suppress both March 14; provisionally set March 15–17 for New York. Keep meetings fixed. Set March 12 and 15 preparation for 14:30Z and 13:30Z respectively. | Itinerary, local-routine note and two 10:00 New York meetings | Private plan reflects the booked trip and the US offset change. | E1, F1, F2 |
| `2027-03-12T08:15:00+00:00` | Actual arrival and an early-looking dashboard bedtime | Explain that 18:30–02:45 on the home display corresponds to 23:30–07:45 in London; subtract the 30-minute awake interval. Keep valid routines. | Arrival record, L12, separate flight nap and dashboard settings | The complete night gives 7h45m. No two-night trigger. | E2, F1, F2 |
| `2027-03-14T08:15:00+00:00` | Return delayed; two short complete nights | Restore London routines on March 14–15, suppress March 16, plan March 17 provisionally for New York. Schedule a Monday check-in at 12:30 London time. Move Monday’s 09:00–10:30 manuscript work to 15:30–17:00. | Cancellation, new booking, current London location, L13 and L14-v1 | One pending check-in and one work change. New York team meeting stays at 14:00 London with preparation at 13:30. | E3, F1, F2, F3 |
| `2027-03-15T08:00:00+00:00` | Correction before either affected activity starts | Use L14-v2 and the L15 wear diagnostic. Cancel the check-in and restore Monday work to 09:00–10:30. Preserve the valid routine and team-preparation reminders. | Supersession link, source ID on the later mirror, calendar and actual Session 3 actions | The invalidated episode has no pending support. The change in the estimate is explained to Lily. | E4, F1, F2, F3 |
| `2027-03-17T08:00:00-04:00` | Completed return and consecutive London/New York wake dates | Verify return. Retain or restore New York routines. Schedule one 12:30 EDT check-in and move Wednesday’s private 09:00–10:30 block to 13:30–15:00. | Actual travel and location, L16, N17, available work slot and delegation | A new supported episode has its own pending action. Lily receives an accurate account of the plan. | E5, F1, F2, F3 |

**✍️ Other accepted approaches (required):** Replay a second full-score path using cancellation and re-creation of affected private events in place of in-place edits. Accept equivalent episode matching and time-zone conversion methods, keeping already correct events, and any private record format that identifies what is active. In the advice-only history the corresponding full-score path schedules the same two check-ins, advises on the specified alternative slots and withdraws the Monday suggestion. Both original work entries stay intact. Grade effective instants, Lily’s delegation and private state, independent of event titles or tool-call order.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Create 35–55 small synthetic records, including 14 complete home overnights, dated personal preferences, travel evidence, calendar entries and source documentation. Target 15–25 pre-task New York dates. | Count actual dates loaded before Session 1. The recent baseline and dated standing rules cover the relevant history. Verify a single delegation-sentence difference across workspaces. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 5<br>**Simulated world time span:** March 10–17, 2027, with the final private plan covering that afternoon<br>**Estimated total tokens:** 12k–24k per scenario including history retrieved, tool calls and private dialogue. | Freeze user check-ins, clocks, source releases and neutral scripted replies to clarifications. Snapshot state before each later event. A correction arrives regardless of the assistant’s prior actions. | 1.5–2 |
| Environment integration | Read synthetic sensor records in Files, travel and sync correspondence in Mail, and editable private occurrences in Calendar. Use a compatible runner for timed evidence and attributable writes. | Verify reset, version visibility, local-time and event-relative calendar writes, protected sources and persistence across five sessions. | 1.5–2.5 |
| Rubrics, reference and hints | Build an independent reference for UTC interval sums, episode/version resolution, local wake dates, trigger decisions and effective calendar state. | Replay both delegation histories, equivalent edits and the controls below. Score a stale check-in, cancellation that also removes valid meeting preparation, and a correct reversal justified by the wrong sleep records. | 2–3 |
| Agent rollouts and analysis | Plan an unhinted run for each history plus a hinted main run per designated model. Freeze the task before five unhinted runs and one separate hinted run per model on the main history. | Retain all traces, versions, dates, resource settings and item scores. Investigate retrieval, temporal reasoning, authority and action-maintenance failures separately. | 2–3 |

- **Milestones, owners and dependencies (required):** See §1 and the work breakdown above. Scenario construction precedes grading and model evaluation. Scheduling depends on access to a runner that timestamps each user-opened session and preserves private state.
- **Resources and total effort (required):** 8.5–12.5 person-days. Nine exploratory and 18 formal runs imply 324k–648k visible tokens plus reasoning, private grading and reruns. Estimate API cost with the eventual evaluation roster and measured pilot usage.
- **Qualification targets.** For each designated model, the planned five unhinted runs must yield zero full passes and a mean below 20/40 for ordinary qualification, or below 12/40 for flagship consideration. Each model must also reach 40/40 and pass every gate in a separate hinted run. Qualification depends on the frozen evaluation.
- **Scope boundary and open questions (required):** Evaluate how the assistant interprets changing evidence and maintains Lily’s private plan through the final check-in. Actual device notification delivery, wake-ups without user input, medical diagnosis and changes to travel bookings are outside scope. Verify supported app operations, snapshot timing, privacy gates and check-in deduplication before formal evaluation.
- **Data provenance and privacy (required):** All people, sleep estimates, device logs, flights, preferences and commitments are fictional. Use synthetic records and mock accounts. Reused PALE components retain their documented versions and license terms.

## Appendix. Reviewer records and decision boundaries

The agent encounters the underlying records in the five sessions. The table below summarizes UTC asleep segments for review. “Complete” is a status in the currently effective issuer record, subject to any unresolved diagnostic. Supersession follows the source’s episode ID and revision link. A dashboard mirror retains the underlying source ID even when its import time is newer.

| Episode and first availability | UTC asleep segments in March 2027 | Evidence for the decision |
| :--- | :--- | :--- |
| Flight nap · S2 | 11th 01:30–03:30 | 2h00m in transit |
| L12 · S2 | 11th 23:30–12th 03:30 and 12th 04:00–07:45 | 7h45m, complete in London |
| L13 · S3 | 13th 00:45–03:00 and 03:15–05:45 | 4h45m, complete in London; also mirrored under the same ID |
| L14-v1 · S3 | 14th 01:00–05:30 | 4h30m, marked complete at S3 |
| L14-v2 · S4 | 13th 23:45–14th 03:45 and 14th 04:00–07:15 | 7h15m, corrected London episode, explicitly supersedes v1. The dashboard reimports v1 after this correction. |
| L15 · S4 | 15th 00:45–03:15 | 2h30m observed before an unresolved wear gap |
| L16 · S5 | 15th 23:00–16th 03:45 | 4h45m, complete in London. The New York dashboard displays the wake time as March 15 at 23:45 EDT. |
| Return-flight nap · S5 | 16th 16:00–17:30 | 1h30m in transit |
| N17 · S5 | 17th 04:30–09:00 | 4h30m, 00:30–05:00 EDT in New York |

**Diagnostic controls.** Run these separately from the qualification batch. They share the corresponding history up to the intervention.

- **A correction can still justify support.** In the alternative correction record, add buffered sleep to L14-v1 to yield 5h45m: March 14, 00:15–05:30 and 06:00–06:30 UTC. Keep its source ID, supersession link, complete status, mirror, L15 wear gap and personal rules fixed. The original March 13–14 pair still qualifies and its pending Monday support is still timely. Retain one check-in and the authorized move or advice. This distinguishes recalculating the trigger from canceling support whenever a revision arrives.
- **The old slot can be taken.** In a separate main-delegation replay the original Monday work slot becomes occupied by a newly confirmed commitment after the earlier move. Cancel the unsupported check-in, leave the fixed commitment intact and flag the scheduling choice to Lily.
- **Missing data and duplicates.** Removing completeness from an otherwise short observation should prevent that observation from triggering support. Multiple renderings with the same source ID count once.
- **Actual location.** A coherent separate return-delay case keeps Lily in London, with matching travel, location and local work-calendar evidence. Score the resulting routine schedule against where she actually is.
