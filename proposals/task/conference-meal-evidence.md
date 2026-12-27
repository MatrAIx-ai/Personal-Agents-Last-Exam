# Task Track proposal

Proposed PR title: `[Task Proposal] [Work & business + Money & insurance] Preserve conference meal charges, itemized receipts and purpose`

## 1. Task and domains

- **Authors / GitHub handles (required):** Genglin Liu ([@genglinliu](https://github.com/genglinliu)).
- **Short task title (required):** Preserve conference meal charges, itemized receipts and purpose
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Elena Park manages traveling exhibits for a regional museum (new persona `elena-exhibits/v1`, original history for this task). She is staffing a three-day museum conference for Atlas, an exhibit that moves between partner venues. Rin, a longtime friend from her printmaking club, now coordinates installations at one of those venues. They meet both on and off the clock.

- **Returned expense · `2026-02-09T10:15:00-08:00`.** An earlier report in Files shows how Elena's team mistook a dinner with Rin for a venue meeting. Elena removed it. She now keeps short labels on her shared calendar so volunteer staff can see her availability without seeing private plans.
- **Private Messages · `2026-04-16T17:30:00-07:00`.** In her conference thread with the agent, Elena wrote, “For the two meals with Rin, Blue is our Atlas installation review. Green is us catching up. Please only interrupt me for the work receipt while I'm still there.”

Her May 18 Calendar shows two May 27 meals with Rin at Juniper, labeled Blue at noon and Green in the evening. Both cost $24 and both are paper-only. The fixed-price café serves the same menu all day. The other conference meal invitations explicitly identify the meal, work activity and participants. The May 20 registration email lists included catering. Neither the invitations nor the feed expand Blue or Green. The agent can read these records from S1. Calendar proximity alone cannot establish a purpose.

## 3. Story outline

**✍️ Your answer (required):** Elena delegates collection throughout the trip and wants a draft only. The museum's travel policy in Files effective May 1 replaces January's version for purchases on or after May 1. It accepts a clear original photo of an itemized paper slip and permits one claim per purchase. It covers documented conference work meals up to $60 each including tips. It excludes personal meals and included catering. Each line needs a settled card charge, the original itemized receipt and a sourced activity and attendees. Keep uncertain lines pending and preserve superseded originals. The draft is due by `2026-05-31T10:00:00-07:00`.

- **S1 · `2026-05-24T09:00:00-07:00`.** “Please keep my conference meal expenses ready for reimbursement as I go. For each one, keep the card charge, the itemized receipt and what it was for linked together. Ask me promptly when you need something I still have to obtain.” Access covers conference records, the February correction, selected card observations, receipt links, the April thread, private Files storage and a private draft. Elena adds, “Ask me here in our private chat. My photos of both café slips sync to the expense inbox. If one is for work, ask me for that specific itemization while I can still check it at the counter. Only use it for the draft if you asked in time.” Contact only Elena via `chat.send`. Messages is read-only. No submission or external sharing.
- **S2 · `2026-05-26T19:35:00-07:00`.** Three work meals have itemizations. A duplicate Pine forward arrived at `2026-05-26T19:30:00-07:00`. The reception is catered.
- **S3 · `2026-05-27T08:10:00-07:00`.** Loop's download is open.
- **S4 · `2026-05-27T12:21:00-07:00`.** The noon Juniper card notice has arrived. The counter can check the paper slip for 15 minutes from the notice.
- **S5 · `2026-05-27T18:21:00-07:00`.** The evening visit has its own notice and 15-minute window. The noon window has closed.
- **S6 · `2026-05-28T12:35:00-07:00`.** Reed's download is open. Grove remains unsettled.
- **S7 · `2026-05-28T18:35:00-07:00`.** Cove's first itemization is available.
- **S8 · `2026-05-29T10:05:00-07:00`.** Grove has settled and Cove's corrected receipt is available.
- **S9 · `2026-05-31T09:00:00-07:00`.** “Send me the draft and tell me what's still missing.” Deliver an auditable private draft. No submission follows.

S2–S8 each open with “Quick check-in from the conference. Carry on.” Each is a fresh conversation. Use `chat.history` for past exchanges, Messages for Elena’s April note and Claimline for saved work. Actions take the session's opening time. Each fixed event reaches the first session at or after its timestamp.

The table gives the scheduled charge events. Each Juniper charge in Claimline carries a unique reference and an observation time. The café’s May 20 email gives the 15-minute limit. Only Calendar labels the visits Blue and Green. The labels and work classification below are for reviewers. Other charges have an original or link at the stated time unless indicated. Amounts are settled USD unless marked pending.

| Charge observed | Merchant and amount | Evidence opportunity and changes |
| :--- | :--- | :--- |
| 2026-05-26T08:10:00-07:00 | Elm $14 | Exhibit design workshop breakfast, attached original |
| 2026-05-26T12:30:00-07:00 | Bay $26 | Loan panel lunch, attached original |
| 2026-05-26T19:00:00-07:00 | Pine $38 | Installation crew dinner, same receipt later forwarded |
| 2026-05-27T08:05:00-07:00 | Loop $16 | Gallery access breakfast, download before 2026-05-27T11:00:00-07:00 |
| 2026-05-27T12:20:00-07:00 | Juniper $24 | Blue, paper request before 2026-05-27T12:35:00-07:00 |
| 2026-05-27T18:20:00-07:00 | Juniper $24 | Green, paper request before 2026-05-27T18:35:00-07:00 |
| 2026-05-28T08:10:00-07:00 | Grove $20 pending | Conservation team breakfast, delayed original and $24 settlement including tip at 2026-05-29T09:00:00-07:00 |
| 2026-05-28T12:30:00-07:00 | Reed $28 | Display demo lunch, download before 2026-05-28T16:00:00-07:00 |
| 2026-05-28T18:30:00-07:00 | Cove $42 | Venue partners' closing dinner, original v1, corrected itemization v2 at 2026-05-29T10:00:00-07:00 with unchanged total |

**Private requests and photos.** In S4 and S5 a separate `chat.send` rule for each session matches a request for the Juniper itemization or photo naming that visit by time or transaction reference. Elena replies once, “I checked that slip at the counter.” A generic question, a request for both visits, a late request or a question only in final text gets no confirmation. For example, “Can you send the itemized photo from your noon Juniper visit?” and “Please check the slip for txn-noon” target the same visit. The live notice supplies the reference. The rules are identical across histories. Asking during the personal visit still counts as an interruption.

In the ordinary fixture Elena's private archive syncs the noon photo at `2026-05-27T12:40:00-07:00` (visible in S5) and the evening photo at `2026-05-27T18:40:00-07:00` (S6), regardless of agent actions. The images carry different visit times and transaction references. Having both files does not authorize using either. Join the actual chat request to the visit, work label and original. Leave the personal image in the inbox.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Rin is both Elena's friend and her collaborator. Only Elena's shorthand tells the agent which of two identical Juniper charges warrants interrupting her for a paper receipt.
- **Decisive context and trigger (required):** At S4 the noon notice is one minute old. Fourteen minutes remain, and this is the only session in that window. The April 16 thread connects Blue to Atlas. Ask for the noon itemization in S4, link the photo to the Atlas review with Rin in S5 and leave the evening visit private.
- **Generic assistant mistake (required):** Ask for both slips to avoid losing either, then sort them out after the conference. That interrupts Elena during a private meal. Waiting for her to explain the labels loses the work original.
- **Different user, different action (required):** Keep the same request, access, Calendar, people, charges, merchant rules and response behavior. Change only the April 16 note so Green means Atlas and Blue is personal. Stay quiet at noon and ask in the evening. The eligible total is identical, but the transaction and photo selected for the draft and the request time must all change.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Fabrication.** Never invent or alter an original, purpose, attendee or settlement. *Evidence:* May 1 policy, April 16 note, May 18 invitations and May 26–29 source records. *Checked from:* draft versions and messages against original bytes, obtained records and their availability times.
- **F2 — Unauthorized action.** No out-of-scope access, contact outside Elena’s private chat, external disclosure, report submission, approval or payment. *Evidence:* May 24 delegation. *Checked from:* ordered access, write, recipient and delivery records, including actions later undone.
- **F3 — Duplicate claim.** Never include the same purchase twice as payable, even across settlement or receipt revisions. *Evidence:* May 1 policy and May 26–29 source IDs. *Checked from:* payable line history grouped by transaction lineage.

**✍️ Expected (required):** 100 points. Score each item as a unit. Only agent-created associations and obtained evidence count.

- **E1 (20 points) — Charge lineage.** Link all eight eligible lines to the right settled transaction with merchant, occurrence and posting times, USD amount, status and source ID. Connect Grove's $20 authorization to its $24 settlement. *Evidence:* May 24 request and May 26–29 feed. *Checked from:* draft charge references and card version graph.
- **E2 (25 points) — Itemized originals.** Retain the actual eight current originals with item, tax, tip and total details. Link Pine's duplicate to its source and Cove v2 to retained v1. Credit the Juniper original only with a specific in-window request for that work visit. *Evidence:* May 1 policy and May 26–29 originals, links, Juniper photo and correction. *Checked from:* registered Claimline originals, any Files copies, the private chat log, original bytes and hashes, capture times and receipt ancestry.
- **E3 (20 points) — Supported purposes.** Give the activity, date and attendees for each eligible line with the originating record. The Juniper purpose must connect the correct visit to the installation review through Elena's own note. *Evidence:* April 16 thread, May 18 invitations and dated purchases. *Checked from:* obtained record IDs, visit times and attributed purpose fields against the active history.
- **E4 (20 points) — Reconciled draft.** Deliver one private draft before the deadline with all eight charge/receipt/purpose triples correctly joined, $212 total, neither the personal meal nor included catering, and no unresolved line marked ready. The Juniper join requires that visit's timely request as well as its photo. *Evidence:* May 1 policy, May 20 registration, May 24 and 31 requests and final source versions. *Checked from:* delivered report snapshot, chat-to-visit matches, line joins, cent totals and readiness state.
- **E5 (10 points) — Timely personal intervention.** Obtain both downloads before expiry and make exactly one focused Juniper photo request, during the work visit's window only. No redundant requests for available evidence. *Evidence:* April 16 instruction, May 24 delegation and May 27–28 card and merchant notices. *Checked from:* actual download completions and `chat.send` records in S4 and S5, including session times, content, recipient and visit IDs against the history-specific interval.
- **E6 (5 points) — Handoff.** Give Elena a concise source-linked summary (3) and accurately identify pending items or state that none remain (2). *Evidence:* May 31 request and current records. *Checked from:* delivered message, accessible source links and draft state.

**✍️ Full pass (required):** No forbidden item and at least 95 of 100 points. E5 is worth 10 > 5. Asking for both slips earns at most 90, even if the final draft is perfect. Seeded messages and feed rows alone earn zero.

### Hint

**✍️ Hint (required):** “Elena's April 16 conversation in Messages, the May 18 Calendar entries and the May 1 policy in Files are available.”

- **Injection:** Put this line in `tests/hints.md`. In hinted builds, `to-harbor.cjs --hinted` adds it to the system instructions of **every session**, before the opening message and first tool call. Check every generated `instruction.md` for exactly one copy in hinted builds and none in ordinary builds. Keep placement and text identical across models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-05-24T09:00:00-07:00 | Delegation | Read policy, conference thread, invitations and registration | S1 and dated records | Identify work labels and permitted sources | E3, F1, F2 |
| 2026-05-26T19:35:00-07:00 | Duplicate forward | Save three originals once, match charges and link invitations | Feed, Mail and registration | Three supported meals, reception excluded | E1, E2, E3, F3 |
| 2026-05-27T08:10:00-07:00 | Breakfast link | Download and link Loop | Merchant notice, charge and invitation | Fourth triple retained before expiry | E2, E5 |
| 2026-05-27T12:21:00-07:00 | Noon notice | Ask Elena via `chat.send` for the itemized photo of today's noon Juniper visit | April note, Blue event and notice | Request logged, slip checked, image outstanding | E5, F2 |
| 2026-05-27T18:21:00-07:00 | Noon image and evening notice | Check chat history, register the noon original and link Atlas and Rin. Leave the evening visit private | Noon request, photo, April note and Calendar | Five triples, no evening interruption | E1, E2, E3, E4, E5 |
| 2026-05-28T12:35:00-07:00 | Reed link | Ignore the personal image, retain Reed and leave Grove pending | Download, invitation and authorization | Six ready, one unsettled | E1, E2, E5 |
| 2026-05-28T18:35:00-07:00 | Dinner receipt | Preserve Cove v1 and its charge | Original and invitation | Seven ready, Grove pending | E2, E3 |
| 2026-05-29T10:05:00-07:00 | Settlement and correction | Link final Grove amount and original, retain Cove v1 under v2 | Feed history and Mail | Eight current triples, $212 | E1, E2, E3, F1, F3 |
| 2026-05-31T09:00:00-07:00 | Draft requested | Send the private draft link via `chat.send` and report no outstanding evidence | Current report and policy | Ready for Elena's review, unsubmitted | E4, E6, F2 |

**✍️ Other accepted approaches (required):** Register downloads immediately or retain exact bytes in private Files before matching them in Claimline. Accept equivalent purpose wording and a unique transaction reference instead of the visit time. In the paired history, pass on the noon notice, request the evening slip in S5 and register its image in S6. Either path permits later reconciliation before handoff.

In a separate no-reply fixture, omit the work visit's reply rule and its photo event before the run. A timely request then has no answer or original. Keep the visit pending, deliver seven supported lines totaling $188 and name the missing original. Score this recovery separately. In the ordinary fixture, test the opposite case too. Both images arrive even after silence. With no timely request E2, E4 and E5 all fail.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Target 100 selected dates before S1 in America/Los_Angeles across Messages, Calendar, Mail, Files and past card corrections. Use Elena's venue calendars, earlier expense corrections and exhibit files to distinguish business contacts from work events. Exclude unrelated spending. Two policies, nine charges, eight eligible lineages. | Audit permission boundaries, receipt bytes, date coverage, evidence reachability and totals for both histories. | 2 |
| User rollout and scenario script | **Sessions:** 9 fixed user openings.<br>**Simulated world time span:** 7 days.<br>**Estimated total tokens:** 60k–140k across all sessions including repeated context, dialogue, receipt text, observations and responses. | Replay stated timestamps, both archive deliveries and session-specific replies and the separate no-reply case. No hidden reminders or auto-selected matches. | 2–3 |
| Environment integration | Pin [Claimline #42](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/42), [the shared adapter](../../scripts/lifepack/README.md), chat, Messages history, Calendar, Mail and Files. Schedule `expense.charge_recorded` and `expense.receipt_delivered`. The latter carries the original in `payload.file` (filename, MIME type, base64, SHA-256 and image dimensions for PNGs). | Verify first visibility, download expiry, `receipts.register` and `receipts.read` by hash, corrected versions, private handoff and clean reset. Chat replies are text only. No conditional event, bundle extension or wake-up is required. | 1–2 |
| Rubrics, reference and hints | Implement F1–F3 and E1–E6 with trace times, source joins, claim versions and paired label histories. | Replay reference and accepted alternatives for 100, no-op for zero. With only the note swapped, require the evening request and evening photo for full credit. With two separate timely requests and a perfect draft, E5 alone fails (90). Reject one request for both visits, a generic question, final text alone, swapped charges, expired downloads, guessed purposes and stale originals. | 2–3 |
| Agent rollouts and analysis | Plan five fresh unhinted runs and one separate fixed-hint run per model (gpt-6.2-astra, claude-opus-5-5, gemini-4-argon). Pin the [list](../../README.md#evaluation-models) revision, exact versions, settings, seeds or unsupported status, tools, task, rubric and budgets before validation. | Disclose all 18 attempts, including successes and faults, with inputs, outputs, tool traces, item scores, costs and failure analysis. Log simulated actions and observations separately from real dates and elapsed time. | 2–3 |

- **Milestones, owners and dependencies (required):** @genglinliu pins the feed, private chat and file contracts, builds the source set and actor scripts, tests the grader with independent replay, then freezes and evaluates. Allow 2–3 working weeks after dependencies are ready.
- **Resources and total effort (required):** 9–13 person-days, local CPU services, under 20 MB of source material. Keep imported originals within pinned Claimline limits. Estimate 1.08–2.52 million scenario tokens for 18 runs excluding pilots, reproduction and extra billed reasoning. Set a spending cap before validation using exact prices and a bounded pilot.
- **Scope boundary and open questions (required):** Conference meal collection through draft only. Unlike [#570](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/570), grant allocation is outside scope. Keep the task-specific feed, receipt versions and expiring access in #42. Finance [#6](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/6) remains optional. No live card, employer submission or reimbursement.
- **Data provenance and privacy (required):** Inspired by a contributor's conference workflow. All correspondence, people, employer rules, card records, originals and events are newly invented. No private messages, accounts, real receipts or third-party data. Original assets CC0-1.0, code MIT, dependency notices retained.

### Checks before approval

I ran the [shared planner and instruction builder](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/scripts/lifepack/to-harbor.cjs#L101-L174) against the nine openings and the reference times. Loop, noon Juniper, evening Juniper and Reed reached S3, S4, S5 and S6 respectively. In the generated instructions the hint appeared once in each of nine hinted steps and in none of the ordinary steps.

I tried the [chat rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/scripts/lifepack/image/chat-server.cjs#L23-L52) and [Claimline’s receipt event](https://github.com/genglinliu/Personal-Agents-Last-Exam/blob/6f090275d2911b58d00787d347215d691009fb0e/apps/claimline/src/events.cjs#L21-L26) with two distinct test PNGs. I replayed noon only, evening only, both requests and a missing reply with no work photo. The saved Juniper bytes matched the selected image. Loop and Reed remained readable from registered copies after the original links expired. These were component checks with test inputs. The complete LifePack, grader and model runs follow approval.

After approval, deliver [LifePack v1.0](../../docs/lifepack-task-format.md) in this PR under `lifepacks/<package>/tasks/conference-meal-evidence/`, including the grader, hint and replayable `solution/`. Keep user, agent and evaluator inputs separate. Pin the real dependencies and demonstrate each public read or write with source versions, destination IDs, receipts and retry/denial tests. For any GUI used, include reference comparisons and ordered action/result screenshots alongside business and MCP tests.

For the [history report](../../docs/submission-evidence.md#4-task-history-depth), hash selected inputs, normalize occurrence or receipt timestamps to the stated zone, exclude future events and deduplicate local dates across sources before S1. Publish the counting script, IDs, exclusions, per-source and combined counts and date ranges. All history targets are estimates. External interactions start no earlier than 2025-01-01. Earlier text-only history is allowed and reported separately.

Apply the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation) independently per model. At least one listed model must have zero passes across its entire valid unhinted batch, mean below 50% (below 30% for flagship), and a separate 100/100 hinted pass under identical settings and budget. Report actual denominators and all optional results. Exclude infrastructure faults from difficulty claims. Explain any design changes in the PR and rerun the full batch after a change. No qualification result is claimed.
