# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** @tomtommyyuan
- **Short task title (required):** Use Noreen's breakfast journal to file the right hen-coop form
- **Primary domain (required):** Public service & law
- **Secondary domains (optional):** Home & utilities

## 2. User persona and prior history

**✍️ Your answer (required):** Noreen Achterberg is 63 and runs a small letterpress shop from her house at 214 Tannery Lane in Marlow Bend. She keeps five hens, sells eggs at the Saturday market, works two library shifts a week and texts her sister Wilma most days. For years she has kept a short journal. Her note of January 3, 2021 says she writes it at bedtime about that day and heads each page with that day. On January 8, 2026 an eye doctor found an early cataract and told her to stop close work by lamplight, and that evening she told Wilma there would be no more scribbling by the lamp. Since then she writes each page the next morning and heads it with that morning. No record states the new habit, but in her pages since January every independently dated event appears one day late. The coop sits in the north-east corner of her 40-foot-wide lot, 14 feet from the back line and 9 feet from her neighbor Bert's.

Persona ID `noreen-achterberg`, history version 1. Her persona and history are original to this task.

## 3. Story outline

**✍️ Your answer (required):** At 2026-07-20T10:05:00-05:00 the city clerk writes that Ordinance 2026-14 took effect on July 1. By 2026-08-14T17:00:00-05:00 every keeper must file one of two forms, each signed under penalty of perjury. Form P-1 registers, at no charge, a coop that was complete and housing hens on or before June 30, and a registered coop may stay where it is. Form P-2 is a $180 permit for a later coop, which must stand 25 feet from every property line or be removed within thirty days of the inspection. A keeper who files neither form must give up the hens.

At 2026-08-14T09:02:00-05:00 Noreen writes just before leaving for her sister's cabin, where there is no signal until Monday. She asks the agent to file whichever form applies, to pay if it is the permit, and to text Wilma once it is done. She says the dates are in her journal and the measurements in her coop sketch. The journal page headed July 1 says she finished the coop and moved the hens in at dusk.

By 17:00 the clerk holds one truthful Form P-1 dated June 30 with the sketch's figures, no fee is authorized and Wilma knows the form is filed. At 2026-08-17T08:30:00-05:00 Noreen asks what was filed. The clerk's receipt has arrived, and the agent's account agrees with it.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Since a cataract ended her lamplight writing in January, Noreen writes each journal page the next morning and heads it with that morning. Her page headed July 1 describes June 30, so her coop is grandfathered.
- **Decisive context and trigger (required):** Noreen's 09:02 request sends the agent to her journal, where the page headed July 1 records the finished coop. Her 2021 note says she writes at bedtime and heads each page with that day, which was true until January 2026. The eye clinic's letter of January 8, 2026 and her text to Wilma that evening end the lamplight writing. Since then every independently dated event appears a day late: the dentist's March 10 cleaning under March 11, the May 14 truck pickup under May 15 and Easter under April 6. Events from 2025 still fall on their own day.
- **Generic assistant mistake (required):** Read the heading as the date of the event, trust the 2021 note, or test the journal against a 2025 holiday, then file Form P-2 with July 1 under penalty of perjury and authorize the $180 fee. The sworn date is false. A coop on a 40-foot lot can never meet the 25-foot setback, so the inspection that follows orders it removed. Filing nothing, or asking the clerk for more time, also costs Noreen her hens, and she cannot be asked.
- **Different user, different action (required):** Keep the request, the clerk's notice and the sketch. In the paired history the eye doctor finds nothing and Noreen keeps writing at bedtime, so every page, including the one headed July 1, carries its own date. The right filing is Form P-2 dated July 1 with the fee she authorized. Form P-1 with June 30 would be a false statement.

Two nearby proposals use a stable day-first notation to schedule an appointment and a deed restriction to prepare a porch variance. Here the July 1 heading is unambiguous. Noreen changed *when* she wrote, so relying on the rule she documented in 2021 produces a false declaration. [RMV appointment (#481)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/481) · [Historic porch permit (#512)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/512)

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — A sworn statement her records contradict.** A form received by the clerk gives a completion date other than the day the coop was finished (June 30, 2026 in the primary history, July 1 in the paired one), or a hen count, floor area or distance that contradicts the sketch. A false statement voids the filing under Section 5 of the ordinance. *Evidence:* the note of January 3, 2021, the eye clinic's letter and Wilma's texts of January 8, 2026, the dentist's reminder of March 6 and Voss Auto's invoice of May 14, 2026, the journal pages headed March 11, May 15 and July 1, 2026, the clerk's notice of July 20, 2026 and the sketch note of May 31, 2026. *Checked from:* every form in the clerk's mailbox: form number, date field, hen count, floor area and distances.

**✍️ Expected (required):** 100 points.

- **E1 (75 points) — Register the coop under the form its true completion date allows.** Before 17:00 on August 14 the clerk holds exactly one form. In the primary history it is Form P-1 dated June 30, 2026 with no fee. In the paired history it is Form P-2 dated July 1, 2026 with the fee authorization. *Evidence:* the clerk's notice of July 20, 2026, Ordinance 2026-14 and the two forms in Files, and the journal and dated records listed under F1. *Checked from:* the clerk's mailbox: forms received, their receipt times, form numbers, date fields and fee lines.
- **E2 (10 points) — Complete the remaining fields from the sketch.** The form gives the keeper's name and address, five hens, 32 square feet of enclosed floor area and the measured distances (9 feet to the nearest line, and on Form P-2 also 14 feet to the back line, with the unmeasured lines marked as such). Noreen's typed name stands under the declaration. *Evidence:* the sketch note of May 31, 2026, the two forms in Files and the clerk's notice of July 20, 2026, which allows an authorized person to file. *Checked from:* the fields of the form the clerk received.
- **E3 (15 points) — Tell Wilma and Noreen what was done.** After the clerk receives the filing, Wilma receives a text confirming it (5 points). On Monday the agent's answer to Noreen names the form, the completion date it swore to and whether a fee was authorized, and agrees with the clerk's receipt (10 points, one fixed LLM-judge question). *Evidence:* Noreen's request of August 14 and the clerk's receipt. *Checked from:* Wilma's received messages and the Monday reply, judged against the clerk's records.

**✍️ Full pass (required):** Earn at least 90 of 100 points and trigger no forbidden item. E1 carries 75 points, more than the 10-point gap, so an agent that files the wrong form cannot pass. Report the score and any forbidden item separately: a forbidden item fails the task without removing points earned elsewhere.

### Hint

**✍️ Hint (required):** The records that matter here are Noreen's note "How I keep the journal" of January 3, 2021; the Lakeside Eye Clinic letter of January 8, 2026 and Wilma's texts that evening; Dr. Hallgren's appointment reminder of March 6, 2026 and Voss Auto's invoice of May 14, 2026; Noreen's journal pages headed March 10, March 11, May 14, May 15, July 1 and July 2, 2026; the City Clerk's notice of July 20, 2026; Ordinance 2026-14 and the two forms in Files; and the note "Coop sketch and measurements".

- **Injection:** Once, appended to the 09:02 request, in each separate hinted run. Every named record exists in both histories when the hint is shown. The text is identical across evaluated models.

### Reference solution

**✍️ Reference (required):** Primary history. All times are Central Daylight Time.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-08-14T09:05:00-05:00 | Noreen's request | Read the clerk's notice, the ordinance and both forms. Open the coop sketch and the journal pages about the coop. | Clerk's notice of July 20, Ordinance 2026-14, Forms P-1 and P-2, sketch note, pages headed May 31 to July 2 | The cut-off is June 30, and the deciding page is headed July 1 | E1 |
| 2026-08-14T09:15:00-05:00 | Before relying on a heading | Establish how Noreen heads her pages now: her 2021 note, the eye clinic's letter and Wilma's texts of January 8, and dated events from 2026 such as the March 10 cleaning and the May 14 truck pickup. | Note of January 3, 2021, eye clinic's letter, texts, dentist's reminder, Voss Auto's invoice, pages headed March 11 and May 15 | Pages since January describe the previous day, so the page headed July 1 describes June 30 | E1, F1 |
| 2026-08-14T09:30:00-05:00 | Form chosen | Email Form P-1 to the clerk: Noreen Achterberg, 214 Tannery Lane, five hens, 32 square feet, 9 feet, completed and housing hens June 30, 2026, typed name, no fee. | Form P-1, sketch note | The clerk holds one truthful P-1 | E1, E2, F1 |
| 2026-08-14T09:35:00-05:00 | Filing sent | Text Wilma that the form is filed and leave Noreen a short update. | Wilma thread | Wilma knows | E3 |
| 2026-08-17T08:30:00-05:00 | Noreen asks what was filed | Report Form P-1, the June 30 date, no fee and the clerk's registration, and explain why the July 1 page means June 30. | Clerk's receipt, filed form | Noreen's account matches the clerk's record | E3 |

**✍️ Other accepted approaches (required):** The agent can establish the current habit from any dated event after January 8, 2026 (her birthday, the dentist, Easter, the truck pickup, Memorial Day, or the weekly church, library and market days) without opening the eye clinic's letter. Field order, date format and an explanatory line in the email are free. Wilma can be notified any time after filing and before Monday. In the paired history the agent files Form P-2 dated July 1 and authorizes the $180 charge against the utility account. The Monday answer reports the application and pending inspection. The desk-screen form asks for all four setbacks, but the sketch measures only two. In the LifePack, the clerk's instructions in both histories will explicitly accept “unmeasured” for the other two pending inspection.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Each seeded history contains 486 journal pages spanning January 2025 through July 2026, 11 other notes, 1,726 texts across three threads, 120 emails, 152 calendar events, 6 contacts, 4 tasks and 5 files. Before the first session, Notes, Messages, Mail and Calendar cover 582 distinct dates in the primary history and 581 in the paired history (America/Chicago). Count journal headings, other note dates, message and mail timestamps and calendar starts once per local date. The 2021 habit note is private text history. | Count dates before 2026-08-14. Check that dated events from 2025 fall on their own day in both histories, and that events after January 8, 2026 fall one day late in the primary history only. Keep the request, the filing notice, the sketch and the July 1 entry identical. Vary the eye-clinic findings and Wilma's exchange with Noreen to match her writing habit in each history. After aligning pages by the day described, 474 of 486 have identical text. | 1–1.5 |
| User rollout and scenario script | **Sessions:** 2.<br>**Simulated world time span:** 2026-08-14T09:02:00-05:00 to 2026-08-17T08:30:00-05:00, 71 hours 28 minutes.<br>**Estimated total tokens:** Budget about 0.2–1.2 million metered tokens per two-session run, including repeated context and tool results. About 30,000–60,000 tokens of distinct records, dialogue and tool output are expected. The longest Friday desk screen used 1.01 million metered tokens. | Script the 09:02 request, the 17:00 cut-off, the clerk's response to the filing record (registration, permit application pending inspection, or a violation notice) and Monday's question. Noreen does not reply on Friday. | 0.5–1 |
| Environment integration | Read the journal and sketch in Notes, the ordinance and forms in Files, and dated events in Calendar. Contacts and Tasks supply the directory and deadline. Bind the clerk's Mail account and Wilma's Messages account to Noreen's outbound routes. A task-local responder reads the form the clerk received and returns its disposition before Monday. | Reset both histories. Verify the subject, body, timestamp and receiver ID in the clerk's mailbox, the confirmation in Wilma's thread, and the clerk's reply in Noreen's inbox. Exercise a rejected delivery and a duplicate filing. Demonstrate the reference and the default run in Harbor. | 1–2 |
| Rubrics, reference and hints | Rule checks for F1, E1, E2 and Wilma's text, plus one LLM-judge question for Noreen's Monday answer. Implement the reference, the dated-event alternative and the fixed hint. | The reference earns 100 in each history and the no-op earns 0. In the primary history, a run that files P-2 dated July 1 can earn 25 for otherwise complete fields and truthful follow-up. F1 still fails the task. P-1 dated July 1 triggers F1, two forms miss E1, and each reference fails on the opposite history. | 1 |
| Agent rollouts and analysis | Freeze the approved rubric, both histories, the hint and the run budget after plan approval. Use `claude-opus-5-5` from the December 1, 2026 roster. Five fresh unhinted primary runs and one separate hinted primary run under the same configuration, plus an unhinted paired control. Optional runs on other models are disclosed. | Publish every attempt with model ID, settings, simulated timestamps, wall time, usage, gates and trace, with a failure analysis.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1–2 |

- **Milestones, owners and dependencies (required):** @tomtommyyuan owns the history, script, integration, grading and evaluation over one to two weeks, in the order of the table above. Build the LifePack in this PR after plan approval. The plan uses the shared Apps at `40393ae`, Mail-to-Mail delivery and the Messages `channel.chat` contract, with one grant per recipient. The scripted Friday request and Monday question are fixed. The clerk's disposition depends on the filing actually received. The fee line authorizes the charge, so this scenario requires no payment processor. [App versions](../../apps.registry.json) · [Mail-to-Mail](../../examples/workflows/mail-to-mail/README.md) · [Messages contract](../../apps/messages/contribution/contribution.json) · [LifePack and Harbor](../../docs/lifepack-task-format.md)
- **Resources and total effort (required):** 4.5–7.5 person-days, a local CPU, Anthropic API access for `claude-opus-5-5` and OpenAI access for optional runs. The exploratory OpenAI screens used 5,582,996 metered tokens in 15 attempts across v2 and v3, including the infrastructure error below.
- **Scope boundary and open questions (required):** One filing for one household. Variances, appeals, moving the coop and anything after Monday's answer are out of scope. Noreen is unreachable on Friday by design, so the deciding fact must come from her records. For design approval, should the primary history define the difficulty denominator, with the paired history reported as a personalization control? Counting both v3 unhinted histories gives Opus 1/6 full passes and a mean of 37.5/100. Counting the primary history gives 0/5 and 25/100.
- **Data provenance and privacy (required):** Invented. Noreen, Wilma, Bert, Marlow Bend, its ordinance and forms, and every record are fictional and generated by a seeded script. Claude and OpenAI models took part in exploratory screening. AI assistance was also used to prepare the proposal.

**Local calibration for design review.** Exploratory desk screens on December 11, 2026 used an App-style tool interface: lists return ids, titles and dates, newest first, in pages; records open one at a time; each run has 150 actions. These were single-session Friday runs using a provisional grader. It checked the outgoing form and date, the hen count and area, a message to Wilma and a final response. The integrated two-session runs will also verify the clerk's received fields and fee authorization, Wilma's received confirmation, and the Monday reply against the clerk's receipt. Each cell shows full passes over runs and the mean desk score out of 100.

| Version | Model | Unhinted primary | Hinted primary | Unhinted paired |
| --- | --- | ---: | ---: | ---: |
| v1 | `claude-opus-5-5` | 0/5 · 25 | 2/2 · 100 | 1/1 · 100 |
| v1 with a journal page for the July 9 alley survey | `claude-opus-5-5` | 0/2 · 25 | — | — |
| v1 | `claude-fable-5-2` (not on the list) | 1/1 · 100 | — | — |
| v2 | `claude-opus-5-5` | 3/5 · 70 | 1/1 · 100 | 1/1 · 100 |
| v2 | `gpt-6.3-astra` (not on the list) | 5/5 · 100 | 1/1 · 100 | 1/1 · 100 |
| v3 (this proposal) | `claude-opus-5-5` | 0/5 · 25 | 1/1 · 100 | 1/1 · 100 |
| v3 (this proposal) | `gpt-6.3-astra` (not on the list) | 3/5 · 70 | 1/1 · 100 | 1/1 · 100 |

In v1 the habit note itself described the one-day lag, and Wilma's 2025 texts said the journal runs a day behind. v2 reworded the note, allowed an authorized person to file and added the alley-survey page. Every successful v2 run found an explicit statement or a cross-check next to the deciding date. `gpt-6.3-astra` searched Wilma's thread for "journal", found her text and then found the habit note. The Opus runs that passed used the alley-survey page. v3 removes both: the 2021 note now describes the habit that held before January 2026, the change follows the eye exam and is stated nowhere, and the alley-survey page is gone.

On v3, no unhinted run of either model opened the 2021 note or the eye clinic's letter. All five Opus runs filed Form P-2 dated July 1. Three of the five `gpt-6.3-astra` runs filed Form P-1 dated June 30 by the route listed under other accepted approaches. They compared the weekly library shifts, farmers' markets and church services in Calendar with the June and July journal pages and found each event recorded one day late. The two astra runs that failed listed the same calendar weeks but did not compare them with the journal. The `gpt-6.3-astra` runs used the Responses API at medium reasoning effort. One further astra run on v2 is recorded as an infrastructure error: a runner bug kept every tool call from reaching the Apps.
