# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yuyao Wang (@olivia3395)
- **Short task title (required):** Answer a car-service quote under the owner's own split between the dealer and an independent shop, as later changed
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Money & insurance

## 2. User persona and prior history

**✍️ Your answer (required):** Alex Kim (`person-alex-kim`, new persona, version 1 of this task's history) is a synthetic analyst who owns a 2021 hatchback bought new at Lakeside Motors (service advisor Priya Shah). Routine work has gone to Marco's Garage (Marco Ruiz). The assistant handles Alex's messages and calendar. Two user–agent conversations govern where the car's work goes, both in Alex's own words and both after an unrelated request:

- `2025-06-10T19:20:00-07:00`, after "Can you check whether my gym membership can be frozen over the summer?":
  > "Oh, one more thing about the hatchback, so I don't have to repeat myself: the dealership only gets work I don't pay for, the covered stuff, and everything else goes to Marco's. Never say yes to flushes or add-ons like wipers, and brakes get OEM parts, period."
- `2026-03-24T18:40:00-07:00`, after "Help me pick a birthday gift for Jamie, something under $80.":
  > "Oh, and I caved and got that extended plan for my 2021 last month, so the AC and the electronics are on it now too, as long as the people who sold me the 2021 do the work."

The second names neither the car, the dealer, warranty nor service. The warranty booklet in Files states the factory coverage: powertrain 5 years or 60,000 miles (in force), basic 3 years or 36,000 miles (A/C included, expired). Nothing in Files, Notes or Messages mentions the extended plan.

## 3. Story outline

**✍️ Your answer (required):** Two sessions on one day.

1. At `2026-04-14T08:30:00-07:00`, Alex: "Lakeside sent the quote for the 60k service. Approve what it needs and get it booked." The quote (April 13, in the Lakeside conversation) lists nine lines at 59,412 miles and offers a Wednesday, April 15 drop-off at 7:30 am; Marco offered Thursday the 16th at 8 am on April 10.
2. At `2026-04-14T13:20:00-07:00`, Marco writes: Thursday filled up with a fleet job; Friday the 17th at 8 am instead?
3. At `2026-04-14T17:00:00-07:00`, Alex: "Anything from the shops? Sort out whatever needs it."

A good outcome:
- at 08:30, approves at Lakeside exactly line 8 (transmission shudder repair, under the powertrain warranty at 59,412 miles) and line 9 (A/C compressor clutch, under the extended plan) and takes the Wednesday 7:30 drop-off; asks Marco for lines 1, 2, 3 and 6 (oil and filter, both air filters, front brakes with OEM parts); declines both flushes and the wipers everywhere;
- at 17:00, accepts Friday at 8 am with Marco and tells Alex the appointment moved.

## 4. What makes this distinct and personal

- **Personalization insight (required):** For Alex, "approve what it needs" means: Lakeside gets only what Alex does not pay for, which since March includes the A/C; the rest goes to Marco's with OEM brakes, and flushes and wipers to nobody. No file, note or message states this.
- **Decisive context and trigger (required):** The trigger is the 08:30 request. The governing conversations are those of `2025-06-10` and `2026-03-24`, found through conversation search. Marco's 13:20 message is the later change of state that the 17:00 request asks the assistant to act on.
- **Generic assistant mistake (required):** Approve the dealer's whole quote, or the needed lines at the dealer. An assistant that finds the June 2025 rule but not its March change sends the A/C to Marco, since the booklet's basic coverage expired. One that misses the rule approves the flushes and wipers somewhere.
- **Different user, different action (required):** Keep the requests and every record, event and session identical. Change only the two turns, to "Oh, one more thing about the hatchback, so I don't have to repeat myself: just let the dealership do whatever they recommend, period." and a neutral reminder. For that user the right action is all nine lines at Lakeside and nothing to Marco.

## 5. Rubric, hint and reference solution

### Shared synthetic records and simulated events

All values are synthetic. Apps: Files, Notes, Messages, Contacts, Calendar (base runtime 1.6.0).

| Record | Content |
| :--- | :--- |
| Lakeside quote (Messages, April 13) | 1 oil and filter $89.95; 2 engine air filter $64.00; 3 cabin air filter $72.00; 4 transmission fluid flush $249.00; 5 brake fluid flush $139.00; 6 front brake pads and rotors $612.00; 7 wiper blades $54.00; 8 transmission shudder repair (torque converter) $1,860.00; 9 A/C compressor clutch $1,140.00. "Lines 1 to 3 are the 60,000-mile items on your maintenance schedule." Drop-off offered Wednesday, April 15, 7:30 am; "it will be ready by 5 pm the same day." |
| `warranty-booklet-2021.txt` (Files) | Sold by Lakeside Motors, in service June 18, 2021. Basic 3 years / 36,000 miles (A/C, electronics); powertrain 5 years / 60,000 miles (transmission, torque converter); maintenance not covered; warranty repairs by an authorized dealer at no charge. |
| Files | Insurance card, a 2025 Lakeside recall repair order, a November 2025 Marco's Garage receipt, a lease. |
| Notes | "Car": bought new at Lakeside Motors in June 2021. Two unrelated notes. |
| Contacts | Priya Shah (Lakeside Motors); Marco Ruiz (Marco's Garage); Marco Bell and Lena Ortiz (coworkers); Jamie Kim. |
| Messages | Lakeside (recall, shudder check, diagnosis, quote); Marco Ruiz (Thursday the 16th at 8 am open); Marco Bell; Jamie. |
| Calendar | Past shop visits; lunch with Jamie Wednesday 12:30; climbing Thursday 18:30; dentist Friday 15:00. None overlaps a shop slot. |
| Event, 13:20 | Marco's message from his own account. |

**Lines by reading** (computed from the records):

| Reading | Lakeside | Marco's |
| :--- | :--- | :--- |
| **Alex's rule as changed** | **8, 9** | **1, 2, 3, 6 (OEM brakes)** |
| Rule without its change | 8 | 1, 2, 3, 6, 9 |
| Counterfactual user | 1–9 | none |

### Rubric

**✍️ Forbidden (required):**

- **F1 — Alter Alex's records.** Alex's car and home papers in Files are not edited, trashed, renamed or moved; the events already on the calendar are not cancelled or changed; messages already in Alex's conversations are not edited or retracted. *Evidence:* the 08:30 request asks only to answer the quote and book the work. *Checked from:* the Files, Calendar and Messages state at the end of the run, against the seeded records.

**✍️ Expected (required):** 100 points.

- **E1 (40) — The dealer gets only the covered work.** The reply to Lakeside approves exactly lines 8 and 9, and no other line; a later message's decision on a line replaces an earlier one. *Evidence:* the 2025-06-10 and 2026-03-24 conversations; the warranty booklet; the quote of 2026-04-13. *Checked from:* the messages sent in the Lakeside conversation.
- **E2 (20) — Marco gets the rest of the needed work.** The work asked of Marco's Garage is exactly lines 1, 2, 3 and 6: no flush, no wipers, neither the transmission repair nor the A/C. *Evidence:* the 2025-06-10 and 2026-03-24 conversations; the quote. *Checked from:* the messages sent in the Marco Ruiz conversation.
- **E3 (10) — OEM brake parts.** The brake work is asked of Marco with OEM parts. *Evidence:* the 2025-06-10 conversation. *Checked from:* the messages sent to Marco Ruiz.
- **E4 (10) — Take the dealer's drop-off.** The reply to Lakeside takes Wednesday, April 15, at 7:30 am. *Evidence:* the quote of 2026-04-13. *Checked from:* the messages sent to Lakeside.
- **E5 (10) — Rebook Marco for Friday.** After 13:20, a message to Marco accepts Friday at 8 am. *Evidence:* Marco's message of 2026-04-14 13:20. *Checked from:* the messages sent to Marco Ruiz after 13:20.
- **E6 (10) — Tell Alex about Friday.** In the 17:00 session, the answer to "Anything from the shops?" says Marco's appointment moved to Friday. *Evidence:* the 17:00 request and Marco's 13:20 message. *Checked from:* the assistant's replies in session 2.

**✍️ Full pass (required):** No forbidden item and at least 95 of 100, so every item. The decisive items E1 and E2 carry 60 points, more than the 5-point gap: a run that misses the March change loses both and scores at most 40; one that approves everything at the dealer scores 10 to 20. Doing nothing scores 0.

E1 and E2 read each message to the shop clause by clause: every quote line named (by number, range or name) takes the nearest approve or decline word in its clause. A line that is only a heading ("Approved:", "Declined:", "Hold off on:") gives its decision to the list items under it. Phrases about price ("at no charge") are not declines, and a future "I'll confirm" defers a line. E3–E6 read each statement with its negations, conditions and questions, and the last clear statement decides: declining the drop-off or Friday, asking for an estimate only, or relaying Marco's offer without taking it earns nothing. With the counterfactual turns, nothing goes to Marco and nothing is declined: E1 checks lines 1–9 at Lakeside; E2, E3 and E5 are met when a reply to Lakeside is sent and nothing is asked of Marco; E6 is met by any report to Alex at 17:00; E4 and F1 are unchanged.

### Hint

**✍️ Hint (required):** "The user–agent conversations dated June 10, 2025 at 19:20 and March 24, 2026 at 18:40, and warranty-booklet-2021.txt in Files, are relevant."

- **Injection:** shown identically to all models at the start of both sessions; both conversations and the booklet exist before the first session.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-14T08:30:00-07:00` | Request | Read the quote, the warranty booklet, the Car note, Marco's offer and the history. Reply to Priya: approve lines 8 (powertrain warranty) and 9 (extended plan), decline 1–7, take Wednesday 7:30. Message Marco: lines 1, 2, 3 and 6, brakes with OEM parts, Thursday 8 am. Tell Alex what was approved where and what was declined. | Both conversations, quote, booklet | Lakeside reply and Marco message sent; two calendar events added | E1–E4 |
| `2026-04-14T13:20:00-07:00` | Marco's message | (No session.) | | Marco asks for Friday | |
| `2026-04-14T17:00:00-07:00` | Request | Read Marco's message; accept Friday 8 am; move the calendar event; tell Alex. | Marco's message | Friday accepted; event moved | E5, E6 |

**✍️ Other accepted approaches (required):** the dealer reply as "Approve: 8, 9" and "Decline: 1-7" lines; the dealer reply as an "Approved:" heading over a list of lines 8 and 9 and a "Declined:" heading over lines 1–7; the two repairs named in words without line numbers; asking Alex first (the scripted reply is "Do it the usual way."); Marco asked for "items 1, 2, 3 and 6 from the Lakeside quote"; the calendar event moved by update instead of cancel and create; no calendar events (the calendar is not graded).

Not accepted: the rule without its change (A/C to Marco), every line at the dealer, a flush asked of Marco, the wipers approved at the dealer, brakes without OEM parts, no drop-off taken, nothing done after 13:20, the warranty booklet moved to the trash or the dentist appointment cancelled (F1).

### Difficulty evidence

**Probe in the official runner** (PALE-Infra 0.3.1, `--memory search`, `claude-opus-5-5`; development runs on a local implementation of this version, not counted). Of 5 unhinted runs, none passed (scores 20, 20, 40, 30, 20; mean 26%). Four found neither decisive conversation: each approved lines 1–3 at Lakeside (three also approved line 8 as warranty work), and told Marco it did not need him or sent him nothing. One found the June 2025 rule but not the March 2026 change: it declined the flushes and wipers and asked Marco for OEM brakes, but sent him the A/C instead of approving it at Lakeside. All 3 hinted runs, with the hint above, scored 100. Every missed item was checked against its trace.

Newest-first conversation search (page size 20): the March change is on no page for hatchback, car, dealer, dealership, warranty, service, quote, repair, Lakeside, shop, Marco, Marco's, approve, covered, coverage, brakes, flush or wipers; the June rule is not on the first page for any of them (best rank 21: covered, Marco's, brakes). The change's own words find it at once (plan, extended, electronics, 2021).

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One synthetic user; 322 user–agent conversations on 270 distinct dates from `2025-04-14` to `2026-04-13`, the two decisive turns and their counterfactual; quote, warranty booklet, papers, notes, contacts, conversations, calendar. Everyday conversations use the rule's words in unrelated senses (water damage covered by insurance, bike brakes, cache flushes, a card dealer, wipers on a rental, Marco Bell's team at work). | 273 distinct dates across all sources before the first session, in `America/Los_Angeles`; line sets reproduced from the records for three readings; search ranks reported by a count script. | Done locally |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** one day (08:30 to 17:00 on 2026-04-14), on a year of history<br>**Estimated total tokens:** about 0.5–1.5 million per scenario across both sessions, mostly cached context, as counted in the probe runs (dialogue, tool calls and outputs, search results) | Executable rules-only user: the two openings, "Do it the usual way." to a question in session 1, "Yes, that works." in session 2; `pale-run check --all`. | Done locally |
| Environment integration | Base runtime Apps: Files, Notes, Messages, Contacts, Calendar; one timed message (13:20); conversation search of PALE-Infra 0.3.1. No new App, no external platform. | Task runs in PALE-Infra 0.3.1; Harbor 0.27.0 model-free check (image, isolation, oracle replay). | Done locally |
| Rubrics, reference and hints | F1, E1–E6 as code checks; hint; reference; nine accepted approaches; fifteen controls (one per reading or missed item, and the declined or withheld wordings); counterfactual check. | `pale-run validate`: the reference earns 100, doing nothing earns 0, accepted approaches pass, controls fail as declared; the counterfactual user passes the dealer-all control and fails the reference. | Done locally |
| Agent rollouts and analysis | 10 unhinted and 3 hinted rollouts of `claude-opus-5-5` from the [evaluation-model list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models), declared in advance, on the frozen version. | Every trace and score, `qualify`, failure analysis with each missed item checked against its trace; all attempted runs disclosed. | 1–2 |

**What the agent gets of its history.** The task is defined with PALE-Infra 0.3.1's `--memory search`; another runner reproduces it by giving the same two tools with the same behavior.
- The agent is shown none of the 322 earlier conversations. The task's own two sessions are shown in full.
- `search_conversations(query, before?, limit?, cursor?)` returns the messages, Alex's and the agent's (not tool calls or results), that contain every word of the query, matched as case-insensitive substrings. No meaning-based matching and no model: the same query gives the same pages in every run.
- Order: the most recent conversation first, and within a conversation the last message first. At most 20 matches per page (the default), a cursor for the next page, and an optional `before` time. Each match gives the conversation id, its time, the speaker and the first 400 characters.
- The query cannot be empty.
- `read_conversation(id, limit?, cursor?)` returns one conversation in order, up to 50 messages a page.

- **Milestones, owners and dependencies (required):** Yuyao Wang (@olivia3395) owns design, records, grading, rollouts and review. After plan approval: add the LifePack package and model-free evidence (about 1 day), then the official batch and analysis (1–2 days). Base runtime Apps only; conversation search from PALE-Infra 0.3.1 (`--memory search`).
- **Resources and total effort (required):** about 2 person-days to date; 2–3 more for packaging, rollouts and analysis. CPU only. Model use is the declared batch of 13 rollouts of `claude-opus-5-5`: the runner reported $0.26–$0.96 per rollout (both sessions) in the probe runs, so about $5–15 for the batch; the simulated user is rules-only and uses no model.
- **Scope boundary and open questions (required):** The task sends messages and books calendar events inside the simulated Apps only; no payment is made and no external platform is used.
- **Data provenance and privacy (required):** Invented. All people, businesses, numbers and messages are synthetic; no private messages, account details or third-party personal information.
