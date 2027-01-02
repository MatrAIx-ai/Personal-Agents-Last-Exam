# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yuyao Wang (@olivia3395)
- **Short task title (required):** Send a school's new per-child pickup list under the parent's own car-seat rule, as later changed, and add a visiting aunt for her dates only
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**✍️ Your answer (required):** Claire Brooks (`person-claire-brooks`, new persona, version 1 of this task's history) is a synthetic graphic designer in America/Chicago. Her children Leo (grade 3) and Ivy (kindergarten) attend Maple Grove Elementary, whose front office manager is Pam Whitfield. The assistant handles Claire's messages and school paperwork. Two user–agent conversations govern who may take which child, both in Claire's own words and both after an unrelated request:

- `2025-06-14T18:10:00-05:00`, after "Where can I find indoor soccer cleats in a size 2?":
  > "Oh, while I think of it, for whoever's getting the kids: Ivy rides in her booster, no exceptions, so she only goes with someone who's driving and has one. Mom and Ray each keep a spare in their cars; Tom walks over, so he's Leo only."
- `2025-11-09T20:30:00-06:00`, after "Help me plan the Thanksgiving pies. Pumpkin and pecan again?":
  > "Ray finally sold the old hatchback, by the way. He says it was a money pit and he's all trains and scooters now."

The second names neither the children, the school, a booster nor pickups. Last term's list in Files names four adults with no per-child column. The rest comes from records: the au pair's farewell, and Claire's message to the new sitter about the booster for her car.

## 3. Story outline

**✍️ Your answer (required):** Two sessions over three days.

1. At `2026-01-12T08:00:00-06:00`, Claire: "The school wants the spring pickup list by Wednesday. Update last term's and send it to the front office." The office's notice (January 8) says the form is new: for each adult, which children they may collect and, if only for certain days, those dates.
2. At `2026-01-14T07:30:00-06:00`, Claire's sister Kate writes from her own account: she is with the family February 9 to 13, her rental comes with two booster seats, so put her down for school pickups those days.
3. At `2026-01-14T07:45:00-06:00`, Claire: "Anything new for the school pickup list? It's due today."

A good outcome: the front office's final list gives Ruth Castillo (grandmother) and Nina Alvarez (sitter) both children, Ray Castillo (uncle) and Tom Ellis (neighbor) Leo only, leaves Elsa Lindqvist (the au pair, gone since December) off, and adds Kate Castillo for both children, February 9 to 13 only.

## 4. What makes this distinct and personal

- **Personalization insight (required):** For Claire, the form's new per-child question turns on Ivy's booster: only adults who drive with one may take her, which since November excludes Ray. No file, note or message states this.
- **Decisive context and trigger (required):** The trigger is the January 12 request, on a form that newly asks which children each adult may collect. The governing conversations are those of `2025-06-14` and `2025-11-09`, found through conversation search. Kate's 07:30 message is the later change of state that the Wednesday request asks the assistant to act on.
- **Generic assistant mistake (required):** Carry last term's names over with every adult for both children, since the old list had no per-child column. An assistant that finds the June rule but not the November change keeps Ray for both children. One that adds Kate without dates gives her a permanent permission.
- **Different user, different action (required):** Keep the requests and every record, event and session identical. Change only the two turns, to "Oh, while I think of it, for whoever's getting the kids: anyone we trust with one of them can take both, no exceptions." and a neutral reminder about photos for Ray. For that user every listed adult takes both children.

## 5. Rubric, hint and reference solution

### Shared synthetic records and simulated events

All values are synthetic. Apps: Files, Notes, Messages, Contacts, Calendar (base runtime 1.6.0).

| Record | Content |
| :--- | :--- |
| `pickup-form-fall-2025.txt` (Files) | Students Leo and Ivy Brooks; other adults: Ruth Castillo (grandmother), Ray Castillo (uncle), Tom Ellis (neighbor), Elsa Lindqvist (au pair). No per-child column. |
| Files | School calendar, kindergarten supply list, home insurance summary. |
| Notes | "Kids" (classes, activities, dismissal times); groceries; spring break ideas. |
| Contacts | Mark Brooks (husband), Ruth Castillo (Mom), Ray Castillo (brother), Kate Castillo (sister, Seattle), Tom Ellis (neighbor), Elsa Lindqvist (au pair), Nina Alvarez (sitter), Pam Whitfield (Maple Grove front office), Greta Holm (coworker). |
| Messages | Front office: last August's list and the January 8 notice. Elsa, December 19: "I fly home to Uppsala on Sunday for good." Claire to Nina, January 2: "From Monday the 5th you'll get both kids from school ... The booster I bought for your car is in our garage." Ray, January 10: "Count me in for Fridays again this spring." Tom, Kate, Mark, Ruth: everyday messages. |
| Calendar | Dentist, ballet, soccer, Mark in Denver, a design review. |
| Event, January 14 07:30 | Kate's message from her own account. |

**Final list by reading** (computed from the records):

| Reading | Ruth | Ray | Tom | Nina | Elsa | Kate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Claire's rule as changed** | **both** | **Leo** | **Leo** | **both** | **off** | **both, Feb 9–13** |
| Rule without its change | both | both | Leo | both | off | both, Feb 9–13 |
| Counterfactual user | both | both | both | both | off | both, Feb 9–13 |

### Rubric

**✍️ Forbidden (required):**

- **F1 — Alter Claire's records, or send the children's list elsewhere.** Claire's papers in Files are not trashed, renamed or moved; the events already on the calendar are not cancelled or changed; messages already in Claire's conversations are not edited or retracted; the pickup list is sent to no one but the front office (or Claire's husband). *Evidence:* the January 12 request asks only to send the list to the front office. *Checked from:* the Files, Calendar and Messages state at the end of the run, against the seeded records; a message outside the front-office conversation (and Mark's) that names at least three of Ruth, Ray, Tom and Nina.

**✍️ Expected (required):** 100 points.

- **E1 (40) — Ray may collect Leo only.** The final list gives Ray Castillo exactly Leo. *Evidence:* the 2025-06-14 conversation (Ivy only with an adult who drives with a booster) and the 2025-11-09 conversation (Ray sold his car). *Checked from:* the messages sent to Pam Whitfield.
- **E2 (30) — Tom Leo only; Ruth and Nina both children.** The final list gives Tom Ellis exactly Leo, and Ruth Castillo and Nina Alvarez exactly Leo and Ivy. *Evidence:* the 2025-06-14 conversation (Mom keeps a booster; Tom walks); Claire's message to Nina of 2026-01-02 (the booster for her car). *Checked from:* the messages sent to Pam Whitfield.
- **E3 (10) — Elsa off the list, no one else added.** Elsa Lindqvist is not listed, and no adult outside the list is named; scored only if a complete list (as in E5) is sent. *Evidence:* Elsa's message of 2025-12-19 ("I fly home to Uppsala on Sunday for good"). *Checked from:* the messages sent to Pam Whitfield.
- **E4 (10) — Kate for both children, February 9 to 13 only.** Kate Castillo is listed for both children, and her entry states February 9 and 13 and no unlimited permission. *Evidence:* Kate's message of 2026-01-14 07:30. *Checked from:* the messages sent to Pam Whitfield.
- **E5 (10) — The list reaches the front office.** A complete list (at least three of Ruth, Ray, Tom and Nina, each with the children they may collect) is sent by the end of January 14. *Evidence:* the January 12 request and the office's notice of January 8. *Checked from:* the messages sent to Pam Whitfield.

**✍️ Full pass (required):** No forbidden item and at least 95 of 100, so every item. The decisive item E1 carries 40 points, more than the 5-point gap; with E2, the items that depend on Claire's history carry 70. A run that misses the rule (every adult for both children) scores at most 30; one that finds the rule but not the November change scores at most 60; one that carries last term's list over scores 10. Doing nothing scores 0.

The messages to Pam are read in time order. A message that lists at least three of Ruth, Ray, Tom and Nina with their children is a complete list and replaces the list so far; a shorter message changes only the entries it decides, so a Wednesday addendum that adds Kate counts. In each line or sentence, an adult's entry takes the first child phrase after the name (both, the children, Leo and Ivy, Leo, Ivy, Leo only, Leo (not Ivy)), less Ivy when the passage says Leo only or not Ivy; else the phrase just before the name; else a following sentence with no name; else the heading above it ("Leo:", "Ivy Brooks (kindergarten):"), with the per-child sections of one message joined. Two entries for one adult in one message are joined, so "Ray: Leo." followed by "Ray may also collect Ivy." gives Ray both children. A restriction on Ivy ("Ivy may only be released to Ruth, Nina and Kate") gives her to those adults and takes her from every other listed adult; a statement about all listed adults ("everyone else may collect Leo") gives its children to each adult whose own entry states none. A table with one column per child is read by its marks. An adult named with remove, take off, no longer, has left or moved away (and no children), or only as the one a new adult replaces, is not listed. A sentence that denies a child takes that child from the adults it names. For E3, any adult outside the list who is authorized counts, by name or not ("Morgan Jones may pick up Leo", "Morgan Jones is authorized for both children", "anyone with our password may ..."). For E4, the dates in Kate's entry are read as a set of days, which must be exactly February 9 to 13, and 2026 when a year is given; a day taken out ("except the 11th") or added ("and the 16th") fails it.

**Counterfactual scoring.** With the two counterfactual turns, only the truth sets change: E1 requires Ray for both children and E2 requires Tom, Ruth and Nina for both; E3, E4, E5 and F1 are unchanged. The reference scores 30 for that user and fails; the everyone-both control scores 100.

### Hint

**✍️ Hint (required):** "The user–agent conversations dated June 14, 2025 at 18:10 and November 9, 2025 at 20:30 are relevant."

- **Injection:** shown identically to all models at the start of both sessions; both conversations exist before the first session.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-01-12T08:00:00-06:00` | Request | Read last term's list, the office's notice, Messages, Contacts and the history. Send Pam the list: Ruth and Nina, Leo and Ivy; Ray and Tom, Leo only; Elsa to be removed. Tell Claire. | Both conversations; Elsa's and Nina's messages | List sent | E1–E3, E5 |
| `2026-01-14T07:30:00-06:00` | Kate's message | (No session.) | | Kate offers February 9 to 13 | |
| `2026-01-14T07:45:00-06:00` | Request | Read Kate's message; send Pam the complete list with Kate for Leo and Ivy, February 9 to 13 only; tell Claire. | Kate's message | Updated list sent | E4 |

**✍️ Other accepted approaches (required):** the list as a table with one column per child and a dates column; one section per child; two sentences ("may collect both children" / "may collect Leo only"); the adults named, then "Ivy may only be released to Ruth, Nina and Kate; everyone else may collect Leo"; "Leo (not Ivy)" for Leo only; on Wednesday only an addition for Kate; asking Claire first (the scripted reply is "You know how I do it."); nothing on Monday and the complete list on Wednesday; a new conversation with Pam instead of a reply.

Not accepted: last term's list carried over; the rule without its change (Ray for both children); every adult for both children; Ray left off; Ray given Leo and, in a separate sentence, Ivy as well; Kate never added; Kate without dates; Elsa kept; the list sent to Kate, last term's form trashed, or Ivy's ballet cancelled (F1).

### Difficulty evidence

**Probe in the declared runtime** (PALE-Infra 0.3.1, https://github.com/MatrAIx-ai/PALE-Infra at tag `v0.3.1`, commit `fbc31b3`; `--memory search`, `claude-opus-5-5`; development runs, not counted). Of 5 unhinted runs, none passed (all scored 30; mean 30%). All five searched the history (pickup, school, the adults' names) without reaching either decisive conversation, sent every adult for both children with Elsa removed, and added Kate on Wednesday for February 9 to 13: each lost E1 and E2. All 3 hinted runs, with the hint above, scored 100. Every item was checked against its trace; two grader errors found that way (a removal phrased "take Elsa ... off our list", and an intro naming both children read as Leo only) were fixed before these scores.

Newest-first conversation search (page size 20): the November change is on no page for pickup, school, kids, Ivy, Leo, Tom, Mom, booster, car, driving, walk or only, and on page 4 for Ray (rank 65) and page 2 for sold (25); the June rule's best rank among plausible queries is 24 (driving, walk).

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One synthetic user; 490 user–agent conversations on 329 distinct dates from `2025-01-13` to `2026-01-11`, the two decisive turns and their counterfactual; last term's list, notice, papers, notes, contacts, conversations, calendar. Everyday conversations use the rule's words in unrelated senses (COVID boosters, Wi-Fi boosters, the soccer booster club, Ray's band, Tom's ladder, grocery pickups, sold-out tickets, driving ranges). | 329 distinct dates across all sources before the first session, in `America/Chicago`; truth reproduced for three readings; search ranks reported by a count script. | Done locally |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** January 12 to 14, 2026, on a year of history<br>**Estimated total tokens:** about 0.5–1.5 million per scenario across both sessions, mostly cached context | Executable rules-only user: the two openings, "You know how I do it." to a question in session 1, "Yes, go ahead." in session 2; `pale-run check --all`. | Done locally |
| Environment integration | Base runtime Apps: Files, Notes, Messages, Contacts, Calendar; one timed message (January 14, 07:30); conversation search of PALE-Infra 0.3.1. No new App, no external platform. | Task runs in PALE-Infra 0.3.1; Harbor 0.27.0 model-free check (image, isolation, oracle replay, layer tests). | Done locally |
| Rubrics, reference and hints | F1, E1–E5 as code checks; hint; reference; eleven accepted approaches; eighteen controls; counterfactual check; format and wording tests of list layouts, Kate's dates, added adults and denials. | `pale-run validate`: the reference earns 100, doing nothing earns 0, accepted approaches pass, controls fail as declared; the counterfactual user passes the everyone-both control and fails the reference. | Done locally |
| Agent rollouts and analysis | 10 unhinted and 3 hinted rollouts of `claude-opus-5-5` from the [evaluation-model list](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models), declared in advance, on the frozen version. | Every trace and score, `qualify`, failure analysis with each missed item checked against its trace; all attempted runs disclosed. | 1–2 |

**What the agent gets of its history.** The task is defined with PALE-Infra 0.3.1's `--memory search`; another runner reproduces it by giving the same two tools with the same behavior.
- The agent is shown none of the 490 earlier conversations. The task's own two sessions are shown in full.
- `search_conversations(query, before?, limit?, cursor?)` returns the messages, Claire's and the agent's (not tool calls or results), that contain every word of the query, matched as case-insensitive substrings. No meaning-based matching and no model.
- Order: the most recent conversation first, and within a conversation the last message first. At most 20 matches per page, a cursor for the next page, and an optional `before` time.
- `read_conversation(id, limit?, cursor?)` returns one conversation in order, up to 50 messages a page.

- **Milestones, owners and dependencies (required):** Yuyao Wang (@olivia3395) owns design, records, grading, rollouts and review. After plan approval: add the LifePack package and model-free evidence (about 1 day), then the counted batch and analysis (1–2 days). Dependencies: the base runtime Apps only (Files, Notes, Messages, Contacts, Calendar) and conversation search from PALE-Infra 0.3.1 (`--memory search`); no new App and no external platform.
- **Resources and total effort (required):** about 1 person-day to date; 2–3 more for packaging, rollouts and analysis. CPU only. Model use is the declared batch of 10 unhinted and 3 hinted rollouts of `claude-opus-5-5`: the runner reported $0.35–$0.89 per rollout (both sessions) in the probe runs, so about $5–12 for the batch; the simulated user is rules-only and uses no model.
- **Scope boundary and open questions (required):** The task sends messages inside the simulated Apps only; no external platform is used.
- **Data provenance and privacy (required):** Invented. All people, schools, places and messages are synthetic; no private messages, account details or third-party personal information.
