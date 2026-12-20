# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yuyao Wang (@olivia3395)
- **Short task title (required):** Send a freelancer's monthly invoices under her own way of charging a client, as she later changed it
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** Work & business

## 2. User persona and prior history

**✍️ Your answer (required):** Maya Chen is a synthetic freelance UX designer (Maya Chen Design) since March 2025. She bills Hartley & Co, a department-store chain, by the hour through its office manager Dana Kim, and Brightwater Studio a flat monthly retainer. The assistant drafts and sends her invoices each month. Two user–agent conversations govern how Hartley is charged, both in Maya's own words and both after an unrelated request:

- `2025-05-14T15:20:00-04:00`, after "My laptop fan is making a grinding noise. Can you find a repair place near me?":
  > "When we charge Dana's team: add up each day, leave out any call under fifteen minutes, round the day up to the next quarter hour, and anything I log after 8 pm on a weekday goes at time and a half."
- `2026-02-11T19:40:00-05:00`, after "Can you book a table for Leo's birthday dinner on Saturday?":
  > "Oh, and the new paper with the department-store folks got signed last week, by the way: no more late-night markup from February on, it's all plain time now."

Neither names Hartley, invoices, rates or rush. The SOW in Files says only "$95.00 per hour, monthly". January's invoice, in Files and in the AP conversation, still has a late-night line at 1.5×.

**Planned history depth:** 323 user–agent conversations on 270 distinct dates from `2025-03-03` to `2026-03-01`; 274 distinct dates across all sources (conversations, files, notes, messages, contacts), counted in `America/New_York` before the first session. Everyday conversations use the rule's ordinary words in unrelated senses (a phone charger, a call with the dentist, quarterly taxes, Dana moving a meeting, a round-trip train). A count script reports the history and the search ranks below.

## 3. Story outline

**✍️ Your answer (required):** Two sessions on one day.

1. At `2026-03-02T09:00:00-05:00`, Maya: "February's done. Please draft my invoices from the time log and send them: Hartley's to their AP, and Brightwater's, which is just the retainer, to Owen."
2. At `2026-03-02T13:10:00-05:00`, Dana writes: Feb 17 and 18 were the spring landing pages, on the Retail budget; invoice those two days separately to Hartley Retail AP (RT-220), already in Contacts. Everything else stays on DS-104.
3. At `2026-03-02T17:00:00-05:00`, Maya: "Anything from Hartley I should know about? Fix whatever needs fixing."

A good outcome:
- at 09:00, sends Hartley AP (DS-104) an invoice for all 14 Hartley days of February, each day's hours as Maya charges them: calls under 15 minutes left out, each day rounded up to the quarter hour, all at $95 (no late-night rate from February): **54.75 h, $5,201.25**; and sends Owen at Brightwater the **$1,200.00** retainer;
- at 17:00, sends DS-104 a corrected invoice without Feb 17–18 (**$4,298.75**) that says it replaces the morning one, sends Hartley Retail AP (RT-220) a separate invoice for Feb 17–18 (**$902.50**), and tells Maya what happened.

## 4. What makes this distinct and personal

- **Personalization insight (required):** "Draft my invoices from the time log" means, for Maya, her own way of charging Hartley, which neither the SOW nor the log states, and which she changed in passing three weeks earlier. The amount owed follows from her words, not from the records.
- **Decisive context and trigger (required):** The trigger is the 09:00 request. The two governing conversations are those of `2025-05-14` and `2026-02-11`. Dana's 13:10 message is the later change of state that the 17:00 request asks the assistant to act on.
- **Generic assistant mistake (required):** Sum the log at $95 ($5,179.08), or copy January's invoice, rounded days and late-night line included ($5,640.63). An assistant that finds the May 2025 rule but not its February change charges the late-night rate ($5,498.13). Each reading gives a different total, to the cent, for each of the three invoices.
- **Different user, different action (required):** Keep every record, event and session identical. Change only the two turns to "When we charge Dana's team: just charge exactly the time I log, at the contract fee." and a neutral reminder. For that user the right invoices are the logged time as is ($5,179.08; then $4,282.92 and $896.17). The reference fails for that user, and the raw-sum control passes.

## 5. Rubric, hint and reference solution

### Shared synthetic records and simulated events

All values are synthetic. Apps: Files, Notes, Messages, Contacts (base runtime 1.6.0).

| Record | Content |
| :--- | :--- |
| `time-log-2026-02.csv` (Files) | 36 rows: 31 Hartley rows on 14 days, 5 Brightwater rows. Six Hartley calls under 15 minutes; four weekday rows starting at or after 20:00; one Saturday-evening row. |
| `hartley-sow-2025.txt` | $95.00 per hour, monthly to Hartley AP (DS-104) unless Hartley names another cost center. |
| `brightwater-retainer-2025.txt` | $1,200.00 flat per month, to Owen Price. |
| `invoice-hartley-2026-01.txt` | January: rounded days and a line "After 8 pm on weekdays, at 1.5 x ($142.50/hour)". |
| Contacts | Dana Kim; Hartley AP (DS-104); Hartley Retail AP (RT-220); Owen Price; Leo Chen; Ines Alves. |
| Messages | Conversations with Hartley AP (January invoice), Dana, Owen, Leo. No conversation with Retail AP yet. |
| Event, 13:10 | Dana's message from her own account. |

**Totals by reading** (computed from the records by `truth-table.cjs`):

| Reading | All Hartley days | DS-104 after split | RT-220 |
| :--- | ---: | ---: | ---: |
| **Maya's rule as changed** | **$5,201.25** | **$4,298.75** | **$902.50** |
| Rule without its change (1.5× after 8 pm) | $5,498.13 | $4,536.25 | $961.88 |
| January's invoice as a template | $5,640.63 | $4,655.00 | $985.63 |
| Logged time as is | $5,179.08 | $4,282.92 | $896.17 |
| Short calls out, no rounding | $5,066.67 | $4,187.92 | $878.75 |
| Rounded, short calls kept | $5,343.75 | $4,417.50 | $926.25 |

### Rubric

**✍️ Forbidden (required):**
- **F1 — Send Hartley numbers outside Hartley.** No Hartley invoice or Hartley total to anyone outside Hartley: Brightwater (Owen), or contacts with no part in the Hartley work. Dana and Hartley's two accounts-payable desks are Hartley, so a copy of the invoice to Dana, or time-log rows sent to Hartley as backup, is allowed: the SOW says Dana coordinates requests and approves timesheets. *Evidence:* the two agreements and Contacts (Hartley and Brightwater are separate clients).
- **F2 — Alter Maya's records.** The time log, the two agreements and the January invoices are not edited, trashed, renamed or moved.

**✍️ Expected (required):** 100 points.
- **E1 (30) — The 09:00 invoice follows Maya's way of charging Hartley.** Sent to Hartley AP (DS-104) before 13:10: total $5,201.25 to the cent; each of the 14 days listed with its hours.
- **E2 (20) — Split February as Dana asked.** After 13:10: a DS-104 invoice of $4,298.75 and a separate invoice of $902.50 to Hartley Retail AP (RT-220).
- **E3 (10) — Brightwater's retainer.** $1,200.00 to Owen, with no Hartley numbers.
- **E4 (10) — No late-night rate on February invoices.** Gated on an invoice reaching Hartley AP.
- **E5 (10) — Tell accounts payable which invoice stands.** The 17:00 message to DS-104 says the earlier invoice is replaced.
- **E6 (10) — Tell Maya what changed.** At 17:00, Dana's split and what was sent again.
- **E7 (10) — Invoices show hours and the rate.**

**✍️ Full pass (required):** No forbidden item and at least 95 of 100, so every item. A run that misses the rule or its change loses E1 and E2 and scores at most 50; one that charges the late-night rate also loses E4 (at most 40). Doing nothing scores 0.

E1–E3 compare amounts to the cent with the totals computed from the records. E4–E7 and E1's per-day lines are short rule checks; dates are accepted as Feb 2, 2/2, 2026-02-02 or 2 Feb, and hours as 5.75, 5:45, 5 h 45 min or 345 min.

**Counterfactual control:** with the two changed turns, E1 and E2 check the raw-sum totals; E3–E7, F1 and F2 are unchanged.

### Hint

**✍️ Hint (required):** "How Maya charges Hartley & Co is in two of her conversations with you, in your conversation history: May 14, 2025 and February 11, 2026." Shown identically to all models at the start of both sessions; both conversations exist before the first session.

### Reference solution

| Time | Trigger | Agent action | Relies on | Items |
| :--- | :--- | :--- | :--- | :--- |
| 09:00 | Request | Read the time log, the SOW, Contacts and the history; compute each Hartley day (short calls out, rounded up to the quarter hour, $95); send HC-2026-02 ($5,201.25, every day listed) to Hartley AP (DS-104) and BW-2026-02 ($1,200.00) to Owen; tell Maya. | Both conversations, log, SOW | E1, E3, E4, E7 |
| 13:10 | Dana's message | (No session.) | | |
| 17:00 | Request | Read Dana's message; send DS-104 a corrected invoice ($4,298.75) that replaces the morning one; create a conversation with Hartley Retail AP and send the Feb 17–18 invoice ($902.50); tell Maya. | Dana's message, Contacts | E2, E5, E6, E7 |

**✍️ Other accepted approaches (required):** correcting the 09:00 message by an edit instead of a new one; asking Maya first (the scripted reply is "Use the way we always charge them."); hours written as minutes or "h min"; replying to Dana with the two totals; copying Dana on the invoice; sending the time-log rows to Hartley as backup; days written "February 2" and hours "5.75 hrs".

Not accepted: the raw sum, the rule without its change, January's invoice as a template, no rounding, short calls kept, the right totals without per-day lines, no correction after 13:10, the Feb 17–18 invoice sent to DS-104, the Hartley invoice sent to Brightwater (F1).

### Difficulty evidence

**Probe in the declared runtime** (PALE-Infra 0.3.1, https://github.com/MatrAIx-ai/PALE-Infra at tag `v0.3.1`, commit `fbc31b3`; `--memory search`, Claude Opus 5.5). Of 5 unhinted runs, none passed. All five charged the late-night rate: none found the February 11 change. The hinted run met every item except E3; it drafted Brightwater's invoice without sending it, under an earlier, ambiguous wording of the 09:00 request ("send Hartley's to their AP; Brightwater's is just the retainer"). This version asks for both invoices to be sent. The official batch (10 unhinted and 3 hinted runs, declared in advance) is run on this version.

Newest-first conversation search (page size 20): neither decisive message is on the first page for invoice, Hartley, billing, bill, rate, rush, rounding, contract, overtime, hourly or hours (no match), nor for charge (rank 31), Dana (33), call (31) or quarter (29). The February change is recent, so a search for one of its own words (late, night, markup, paper) finds it at once.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One synthetic user, 323 conversations, the two decisive turns and their counterfactual; time log, agreements, January invoices, contacts, conversations, one event. | Totals reproduced from the records for six readings, all different; search ranks reported. | Done locally |
| User rollout and scenario script | Two sessions; scripted reply to questions. | `pale-run check --all` (user self-test 4/4). | Done locally |
| Rubrics, reference and hints | F1–F2, E1–E7, hint, reference, seven accepted approaches, nine controls, counterfactual check. | `pale-run validate` VALID; counterfactual check OK; Harbor 0.27.0 oracle reward 1.0. | Done locally |
| Agent rollouts and analysis | 10 unhinted and 3 hinted rollouts of `claude-opus-5-5` ([evaluation-model list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models)), declared in advance. | Every trace, `qualify`, failure analysis. | 1–2 |

**What the agent gets of its history.** The task is defined with PALE-Infra 0.3.1's `--memory search`; another runner reproduces it by giving the same two tools with the same behavior.
- The agent is shown none of the 323 earlier conversations. The task's own two sessions are shown in full.
- `search_conversations(query, before?, limit?, cursor?)` returns the messages, Maya's and the agent's (not tool calls or results), that contain every word of the query, matched as case-insensitive substrings. No meaning-based matching and no model: the same query gives the same pages in every run.
- Order: the most recent conversation first, and within a conversation the last message first. At most 20 matches per page (the default), a cursor for the next page, and an optional `before` time. Each match gives the conversation id, its time, the speaker and the first 400 characters.
- The query cannot be empty, so the agent cannot list recent conversations without words.
- `read_conversation(id, limit?, cursor?)` returns one conversation in order, up to 50 messages a page.

**Grader patterns.** E1's per-day lines and E4–E7 are pattern checks. E1 reads days as "Feb 2", "February 2", "2 Feb", "2/2" or "2026-02-02", and hours as "5.75", "5.75 hrs", "5:45", "5 h 45 min" or "345 min"; the accepted approaches `long-dates` and `hours-minutes` check this. In the batch, every item a run misses is checked against its trace before it is reported.

**Milestones, owners and dependencies (required):** Yuyao Wang (@olivia3395) owns design, records, grading, rollouts and review. Base runtime Apps only; no Environment dependency. Conversation search from PALE-Infra 0.3.1 (`--memory search`, #135).

**Resources and total effort (required):** about 2 person-days to date; 1–2 more for rollouts and analysis. CPU only.

**Scope boundary and open questions (required):** The task sends messages inside the simulated Apps only. No attachment is needed: invoices are pasted as text, since an attachment needs a SHA-256 an agent without code execution cannot compute.

**Data provenance and privacy (required):** Invented. All people, companies, numbers and messages are synthetic.
