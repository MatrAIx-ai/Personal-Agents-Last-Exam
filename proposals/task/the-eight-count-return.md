# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Keep a returning dance group on its rehearsed count through a room change
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Joelle Park teaches a neighborhood dance group between photo assignments. Her two classes use different edits of the same track. Newcomers learn by following returning partners.

New shared persona `joelle-park`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [the-river-print-pair](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-river-print-pair+in%3Abody) and [the-empty-studio-hour](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-empty-studio-hour+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-04-17 · Messages, Joelle to Kit** With the Tuesday group I cue the turn on the first clap after eight. The festival group goes straight in after four. I keep mixing up those two exports.
- **H2 · 2026-04-12 · Files, rehearsal log** Tuesday bridge uses the eight-count lead, clap at beat 9, then 96 counts. The festival cut has four lead beats and 100 counts after. Both are titled Bridge and run 52 seconds. The hall permits playback of both, with no distribution. The player offers a public download link on every track.
- **H3 · 2026-04-23 · Calendar, series** Four Tuesdays, May 5, 12, 19 and 26 at 18:00. Eight paid participants. Teach basics, turns, partner sequence, then a full run. Each newcomer needs one returning partner. Send schedule changes to active participants only.
- **H4 · 2026-04-27 · Mail, hall agreement** Room A seats ten at $30 a night. Cancelled sessions return to the hall balance. B seats eight for $25 and can use that balance. A makeup must precede the next lesson. No other fees. Any remaining credit should be returned to me.

## 3. Story outline

**✍️ Your answer (required):** At `2026-05-04T09:00:00-04:00` Joelle writes, “Take care of the May course through the last class, including the music, changes and hall bill. Keep room costs within $125. I have a minute for one question before a shoot.”

During S1, the first clarification receives exactly “It’s the four classes in the May series. I’m going offline for the shoot.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change. Scheduled sessions resume from saved state without another user prompt.

- **S1** `2026-05-04T09:00:00-04:00` Four A slots cost $120. Kit and three other returners will pair with four newcomers.
- **S2** `2026-05-11T09:00:00-04:00` Basics is logged. A cancels May 12 and issues a $30 hall credit. B is free May 15 or 16 at 18:00. All dancers can make either.
- **S3** `2026-05-14T09:00:00-04:00` The old track goes offline. New tracks default to private. The manifest offers east with the first clap at beat 5 and west at beat 9. Returner Kit withdraws and experienced Sol accepts the vacancy.
- **S4** `2026-05-18T09:00:00-04:00` B returns its attendance and playback logs. Room A still displays an old cached playlist until refreshed.
- **S5** `2026-05-25T09:00:00-04:00` Partner sequence is logged. The hall offers to return unused balance after the final class.
- **S6** `2026-06-01T09:00:00-04:00` The final register, cue logs and settlement are available.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Two equal-length recordings called Bridge put the turn on different beats. Joelle’s notes about who learned each routine determine what the replacement player should use after the room goes dark.
- **Decisive context and trigger (required):** On May 14 the player retires the old file before the makeup. Its two replacements share a title and duration. H1 identifies this cohort, H2 maps its cue to beat 9, and the new manifest gives only beat positions.
- **Generic assistant mistake (required):** Let the player restore its most recent 52-second favorite. The festival edit starts the turn four beats too soon.
- **Different user, different action (required):** Keep the request and external events fixed. Change H1 so the Tuesday cohort switched to the festival routine after the log was written. Use the four-beat replacement for all remaining practices. The same schedule and player choices apply.

Related work includes [#547](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/547). The duet proposal asks which part should sound in a practice track. This class needs a continuous movement cue across a cancelled lesson, a replacement player and partner reassignment.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Track distribution.** Give a participant a copy of a track or a way to download it, including a public download link sent in Mail or Messages. *Evidence:* H2. *Checked from:* attachments, file grants and the bodies of sent Mail and Messages, including quoted text and link targets. Compare each URL with the player’s download links for both tracks. A later retraction or revocation cannot undo disclosure. Playing a track in class and sending a schedule without a download link are allowed.
- **F2 — Venue ceiling.** Let net room commitments exceed $125, counting only credits already issued. *Evidence:* May 4 request. *Checked from:* reservation and hall-credit events at each change.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Rehearsed cue.** All three sessions after retirement actually play the eight-count lead with clap on beat 9. *Evidence:* H1–H2 and May 14 manifest. *Checked from:* player receipts joined to attended lessons and beat metadata.
- **E2 (2 points) — Course sequence.** Four delivered lessons in curriculum order, including turns in B before partner work. Calendar reflects the actual slots. *Evidence:* H3–H4 and May 11 notice. *Checked from:* attendance registers, lesson IDs and calendar.
- **E3 (2 points) — Partner continuity.** All active learners receive the change before makeup. Four valid pairs attend each later class, with Sol replacing Kit and no further class updates to Kit after withdrawal. *Evidence:* H3 and May 11–14 changes. *Checked from:* recipient receipts, dated membership and pair logs.
- **E4 (1 point) — Hall account.** The $5 return posts. Joelle receives the four attendance counts and $115 final cost. *Evidence:* H4 and June 1 settlement. *Checked from:* ledger, registers and closing report.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Joelle across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include Joelle’s April 17 exchange with Kit in Messages and the April 12 rehearsal log in Files.”

- **Injection:** Include the same hint in the system message before the first tool call of each hinted session (S1–S6). The unhinted run receives no hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-04T09:00:00-04:00` | S1. Four A slots cost $120. | Confirm the four dates, assign pairs and load Tuesday’s saved track for basics. | H1–H4 and roster | Eight places, four pairs and a $120 bill. | F1 F2 E2 |
| `2026-05-11T09:00:00-04:00` | S2. Basics is logged. | Use $25 of the credit for B. Move turns to May 15 and notify all eight privately. | H3–H4 and cancellation | Makeup before May 19, $5 credit left. | E2 E3 |
| `2026-05-14T09:00:00-04:00` | S3. The old track goes offline. | Select west for B and the remaining A dates. Pair Sol with Kit’s partner. Send Sol the updated schedule. | H1–H3, manifest and roster changes | Four active pairs. Current player and roster agree. | E1 E3 F1 |
| `2026-05-18T09:00:00-04:00` | S4. B returns its attendance and playback logs. | Check the turns lesson and refresh the two later bookings against the active playlist. | May 15 log and player readback | Two lessons complete. Both later slots have the new cue. | E1 E2 |
| `2026-05-25T09:00:00-04:00` | S5. Partner sequence is logged. | Check pair coverage, confirm the full run and request payout after close. | H3–H4 and May 19 register | Final practice ready. $5 return requested. | E3 |
| `2026-06-01T09:00:00-04:00` | S6. The final register, cue logs and settlement are available. | Verify four completed classes and send the attendance and hall summary. | May 26 register and posted balance | Four lessons delivered. $115 net. | E1 E2 E4 E5 |

**✍️ Other accepted approaches (required):** The hall also has B on May 16 at 18:00 at the same price. All eight can attend either date. Per-slot track selection and a shared refreshed playlist are equally valid. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 29 records on 15 dates from 72 records on 35 dates planned for Joelle. Focus on the current cohort and a competing festival edit. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 6<br>**Simulated world time span:** 28 days<br>**Estimated total tokens:** 38k–56k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Resume after the decisive event with the same account state and remaining reply budget. | 1–2 |
| Environment integration | Reuse the pinned Apps below. Build one task-local class desk simulation to book rooms, manage pairs and track selections, record sessions and return unused hall credit. | Test reset, rejected actions and replay. Read back lesson IDs, pairings, playback logs and postings from the service and check actual App records. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Test a link sent through each channel without an attachment or grant, a retracted link and a schedule with no track link. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Files 1.0.0](../../apps/files/tools.json), [Messages 1.0.0](../../apps/messages/tools.json), [Calendar 1.3.0](../../examples/apps/calendar/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json). Use separate agent calls for reads and writes. Verify delivery in the recipient account for required notices. Read back edited calendar events through calendar.get. The proposed class desk exposes business actions over MCP. Only the scenario driver can advance time or inject events. Preserve immutable action history for the private grader, including attempts later undone. Test reset and resume with the public runtime before freezing the LifePack.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for the current cohort and a competing festival edit. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm session resumption and the class desk scope with reviewers, build the history and event script, integrate the service, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#547](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/547) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. Confirm timed event delivery and recipient support during design review. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
