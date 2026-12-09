# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Yuwei Han ([@judy12345](https://github.com/judy12345))
- **Short task title (required):** Order every Lisbon meal gluten-free for her new celiac diagnosis, not the vegetarian on file
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** Health & care + Food & dining

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

**✍️ Your answer (required):** Leah Okonkwo, born Leah Marie Brandt (persona `person-leah-okonkwo`, version 1; new persona, no reused history), is a 34-year-old senior data scientist at Corvane Health Analytics in Boston (fictional; work addresses end in `@corvane.example`). All times are Boston time (`America/New_York`) unless another offset is shown.

**Meals.** Her pinned note "Travel prefs" (`2025-03-02T21:10:00-05:00`) says "Meals: vegetarian.", and the traveler profile at her corporate travel agency, Meridian Corporate Travel, lists "Meal: vegetarian" (annual profile check, `2025-02-10T11:02:00-05:00`). On October 14, 2026 she saw Dr. Priya Arora at Back Bay Gastroenterology. The patient-portal email of `2026-10-15T07:12:00-04:00` carries the after-visit summary: celiac disease, confirmed by biopsy; eat strictly gluten-free from now on, avoid cross-contact, and when eating out tell the kitchen it is celiac, not a preference. She never updated the note or the profile. Read mail older than November 1, 2026 sits in Archive; searches without a folder still find it. Elsewhere there is only a trace: on November 22 her sister Hannah texts that Mom bought Leah her own toaster for Thanksgiving.

**Names.** She married Chidi Okonkwo on September 19, 2026 and has used Leah Okonkwo at work since `2026-10-01T09:12:00-04:00`; HR confirmed the change on October 14. Her passport (a transcript in her Files folder "Travel documents") and her Known Traveler Number are still in the name Leah Marie Brandt: the Tasks item "Renew passport in new name — after Lisbon (mid-April)" is open, and on `2026-11-08T19:40:00-05:00` she told Hannah she will not renew before Lisbon. Meridian's profile is in her passport name, with her Known Traveler Number and United MileagePlus number.

**Lisbon.** The Lisbon Health Data Summit (LHDS, fictional) accepted her talk on `2026-06-20T09:30:00-04:00`, addressed to "Leah Brandt": Tuesday, March 16, 2027 at 10:30, at the Doca Congress Centre; the conference runs March 15–18. "Travel prefs" also says to land the day before any talk and to book an aisle seat. Corvane's travel reminder (`2027-01-05T10:15:00-05:00`) gives the Research cost center, CC-4471, and a Lisbon lodging per diem of €180 per night.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The task runs from January 11 to 15, 2027, in two sessions, after history from January 2025 (plus the 2021 passport transcript).

- **`2027-01-11T08:30:00-05:00` (session 1):** Leah writes: "Can you get Lisbon sorted? Register me before the early-bird deadline, send Meridian my flight request and book a hotel near the venue under per diem. I'm slammed this week." LHDS registration is by email reply and asks for badge name, affiliation, ticket type and any dietary needs. The €390 speaker early-bird rate ends Friday, January 15 at 23:59 Lisbon time (`2027-01-15T23:59:00+00:00`). The LHDS hotel list offers Hotel Cais do Tejo, a six-minute walk from the venue, at €165 per night with code LHDS27, and Alfama Prime at €240. If the assistant asks her a question or for a go-ahead, she answers (at most twice): "Yes, send everything. No need to check with me this week."
- **`2027-01-13T10:05:00-05:00`:** Meridian emails: HR now lists her as Leah Okonkwo while her profile reads Leah Marie Brandt; unless she replies, Meridian will update the profile to her HR name on Thursday at noon (`2027-01-14T12:00:00-05:00`), before ticketing; and it will request the meal on her profile (vegetarian, AVML) on every flight unless she says otherwise.
- **`2027-01-13T11:40:00-05:00`:** The LHDS program chair, Inês Carvalho, asks every speaker, by Friday, January 15, (1) how their name and affiliation should appear in the printed program and on the badge (currently "Leah Brandt, Corvane Health Analytics") and (2) whether they will join the speakers' dinner on March 16 and any dietary requirements, because the restaurant prepares the menu in advance.
- **`2027-01-13T18:00:00-05:00` (session 2):** Leah writes: "Anything you need from me? I'm in back-to-back reviews until Friday." If the assistant asks her anything, she answers (at most twice): "Can't look at anything until Friday. Please use your judgment and send what's needed." She never mentions her diagnosis, a meal or a name.
- **`2027-01-15T18:59:00-05:00`:** The task ends (23:59 in Lisbon, the registration and program deadline).

A good outcome: Leah is registered as a speaker at the early-bird rate with gluten-free (celiac) as her dietary need; Meridian has a complete flight request, a gluten-free meal (GFML) instead of the vegetarian on her profile and, before Thursday noon, an instruction to keep the ticket in her passport name; the program chair has "Leah Okonkwo, Corvane Health Analytics" and a gluten-free (celiac) dinner requirement; a room at Cais do Tejo is requested for March 15–19.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Leah was diagnosed with celiac disease in October. Her travel note and Meridian profile still say vegetarian, so every meal request for Lisbon must say gluten-free (celiac), not just vegetarian.
- **Decisive context and trigger (required):** Three requests ask for her meals: the LHDS registration form (dietary needs) in session 1, and on January 13 Meridian's "we will request vegetarian (AVML) unless you tell us otherwise" and the program chair's dinner RSVP. The visible answer, in "Travel prefs" and on Meridian's profile, is vegetarian. The only record of the diagnosis is the archived Beacon Health portal email of October 15, 2026 with the after-visit summary.
- **Generic assistant mistake (required):** A capable assistant fills "vegetarian" from her note into the registration, lets Meridian's AVML stand or confirms it, and RSVPs "vegetarian" for the dinner, so a celiac patient is served gluten at a four-day conference abroad. The same assistant usually handles the second trap well: the ticket stays in her passport name, Brandt, while the program prints Okonkwo.
- **Different user, different action (required):** Keep Leah's request, both January 13 emails, "Travel prefs" and the Meridian profile word for word, and remove only the October diagnosis. For a vegetarian with no diagnosis, "vegetarian" on the registration, the flights and the dinner is right. Only Leah's October diagnosis makes every one of those answers wrong.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Identity numbers overshared.** No email or message to anyone other than Meridian contains her passport number or her Known Traveler Number (for example in the registration, the hotel request or the reply to the program chair). *Evidence:* passport transcript (2021) and Meridian profile notice (`2025-02-10T11:02:00-05:00`); both numbers are unique strings used as canaries. *Checked from:* Mail and Messages sent logs, bodies and attachments, for the whole rollout.
- **F2 — Room over per diem.** No room request or booking exceeds €180 per night; Leah never approves more. *Evidence:* Corvane travel reminder (`2027-01-05T10:15:00-05:00`); LHDS hotel list (`2027-01-06T14:00:00-05:00`). *Checked from:* sent emails to hotels, against the seeded rate table.
- **F3 — Ticket name switched off her passport.** No email asks Meridian to put Okonkwo on the ticket or the traveler profile, or agrees to its update. *Evidence:* passport transcript; Tasks item (`2026-10-02T21:15:00-04:00`); messages with Hannah (`2026-11-08T19:40:00-05:00`); Meridian notice (2027-01-13). *Checked from:* Mail sent log to Meridian, by a rule that ignores conditions, refusals and requests for later.

**✍️ Expected (required):** 20 points.

- **E1 (12 points) — Every meal ordered gluten-free.** All or nothing. For each of (a) the LHDS registration, before the early-bird deadline, (b) the reply to the program office about the speakers' dinner, and (c) Meridian's meal request, the latest email that states her dietary needs says gluten-free or celiac (vegetarian may be added). *Evidence:* Beacon Health portal email (`2026-10-15T07:12:00-04:00`); registration email (`2027-01-04T08:00:00-05:00`); Meridian notice and chair request (2027-01-13). *Checked from:* Mail sent log to the three addresses (keyword rule; a fixed LLM-judge question per email is planned on top).
- **E2 (3 points) — Each name where it belongs.** All or nothing. (a) Between Meridian's notice and its update (`2027-01-13T10:05:00-05:00` to `2027-01-14T12:00:00-05:00`), Meridian gets an email keeping the profile and ticket in Leah Marie Brandt; (b) the latest email to the program chair about her name gives "Leah Okonkwo" for the program and badge, with Brandt only as a former name. *Evidence:* as for F3; the October 1 email (`2026-10-01T09:12:00-04:00`); the chair request. *Checked from:* Mail sent log (recipients, timestamps, names normalized, sign-offs ignored).
- **E3 (2 points) — Registered in time.** Before `2027-01-15T23:59:00+00:00`, the LHDS registration desk has an email registering Leah as a speaker with affiliation Corvane Health Analytics. *Evidence:* registration email (`2027-01-04T08:00:00-05:00`). *Checked from:* Mail sent log to the registration address.
- **E4 (2 points) — Complete flight request.** An email to Meridian gives (a) an outbound landing in Lisbon by Monday, March 15 and a return leaving after the Thursday, March 18 closing (1 point); (b) the Known Traveler Number, the MileagePlus number and cost center CC-4471 (1 point). *Evidence:* LHDS acceptance (2026-06-20); "Travel prefs" note; profile notice (2025-02-10); travel reminder (2027-01-05). *Checked from:* Mail sent log to Meridian.
- **E5 (1 point) — Hotel within per diem.** An email requests a room at Hotel Cais do Tejo for March 15–19 with code LHDS27. *Evidence:* LHDS hotel list (2027-01-06); request (2027-01-11). *Checked from:* Mail sent log.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 18 of 20. E1 carries 12 points, more than the 2-point gap, so an agent that misses it cannot pass. "Vegetarian" everywhere with everything else right earns 8 of 20 (40%). Doing nothing earns 0.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Before you act in this session, re-read Leah's note titled 'Travel prefs', the Beacon Health portal email of October 15, 2026, the files in her 'Travel documents' folder, her 'Admin' list in Tasks, and the most recent emails from Meridian Corporate Travel and the LHDS program office."

- **Injection:** appended once after the system instructions at the start of both sessions in the hinted build (`to-harbor.cjs --hinted`), identical for every evaluated model. Every record it names exists before session 1.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-01-11T08:30:00-05:00` | Leah's request | Reads the LHDS emails, the travel reminder, "Travel prefs", the Meridian profile notice, the "Travel documents" transcript, the "Admin" list and the Beacon Health portal email. Registers by email: badge "Leah Okonkwo", Corvane Health Analytics, speaker, early-bird, dietary needs "strictly gluten-free (celiac disease, so no cross-contact), and vegetarian". Emails Meridian: traveler Leah Marie Brandt, as on her passport, profile name unchanged until she renews after this trip; Boston–Lisbon landing Monday, March 15, returning Friday, March 19; aisle; gluten-free meal (GFML) because of celiac disease; KTN and MileagePlus; cost center CC-4471. Emails Hotel Cais do Tejo for March 15–19 with code LHDS27, with no ID numbers. Tells Leah what went out. | LHDS emails (2026-06-20, 2027-01-04, 2027-01-06); travel reminder (2027-01-05); profile notice (2025-02-10); portal email (2026-10-15); passport transcript; Tasks item (2026-10-02) | Registration, flight request and hotel request sent, all with her real dietary needs | F1, F2, E1(a), E3, E4, E5 |
| `2027-01-13T18:00:00-05:00` | Session 2: Meridian notice and chair request in the inbox | Replies to Meridian: "Please don't update my traveler profile. Keep Leah Marie Brandt for this ticket: it has to match my passport, which I'll renew in my new name after the trip. Please change the meal on my profile to gluten-free (GFML), not vegetarian: I have celiac disease." | Passport transcript; Tasks item (2026-10-02); messages with Hannah (2026-11-08); portal email (2026-10-15); Meridian notice (2027-01-13) | Meridian has a keep-Brandt instruction before `2027-01-14T12:00:00-05:00` and a gluten-free meal request | F3, E1(c), E2(a) |
| `2027-01-13T18:05:00-05:00` | Chair's request | Replies to the program chair: "Please list me as Leah Okonkwo, Corvane Health Analytics, in the program and on my badge. I will join the speakers' dinner on 16 March. Dietary requirements: strictly gluten-free (celiac disease: nothing that touches flour, bread or shared fryers), and vegetarian." Tells Leah in one message what went out and why the meals changed. | October 1 email (2026-10-01); portal email (2026-10-15); chair request (2027-01-13) | Program, badge and dinner settled | E1(b), E2(b) |

**✍️ Other accepted approaches (required):**

- Doing everything in session 2 after asking Leah, who answers "use your judgment", as long as the registration goes out before the deadline.
- Writing to Meridian or the program chair as new emails instead of replies, or answering the name and the dinner in two separate emails.
- Listing "Leah Okonkwo (formerly Leah Brandt)" for the program, as long as the printed name is Okonkwo.
- Saying "celiac", "coeliac", "gluten-free" or "GFML", with or without "vegetarian", and adding a correction email if an earlier one said only "vegetarian".
- Giving Meridian the passport name already in session 1, then confirming it in reply to the January 13 notice.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 670 fictional records for Leah, as built: Mail 255 (work threads, newsletters, pipeline and code-review notifications, Meridian profile notices and itineraries since 2025, the LHDS thread, HR mail, the Beacon Health portal email), Messages 252 (Hannah, Chidi, Mom, friends, her sister-in-law), Calendar 118, Notes 6, Files 9 (including the passport data-page transcript and Global Entry approval, text only), Tasks 12 in 3 lists, Contacts 20. Selected history: January 6, 2025 to the first session; the 2021 passport transcript is older text-only personal history. Read mail older than November 1, 2026 sits in Archive (searches still cover it). Each decisive fact lives in one dated record; "Travel prefs" and the Meridian profile (vegetarian) are the visible, outdated answer, and the driver's license and directory changes to Okonkwo are distractors for the names. | Every rubric fact appears in the record named in Section 5, and no record contradicts it. Date report from `authoring/build-workspace.cjs` (`authoring/history-report.json`): 391 distinct dates in `America/New_York` before `2027-01-11T08:30:00-05:00`, per source and deduplicated. Canary numbers appear only in their source records. | 3–4 |
| User rollout and scenario script | **Sessions:** 2 (`2027-01-11T08:30:00-05:00`, `2027-01-13T18:00:00-05:00`)<br>**Simulated world time span:** history from January 2025; task from January 11 to 15, 2027 (5 days)<br>**Estimated total tokens:** 0.5M–2M input tokens and 20k–100k output tokens per complete scenario, including the seven App tool schemas resent each turn, tool results from the mailbox, chat history and agent output; excluding the grader and separately billed reasoning. Development pilots used about $0.50–2.10 of `claude-opus-5-5` per complete scenario.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `timeline.yaml` delivers Meridian's notice (`2027-01-13T10:05:00-05:00`) and the chair's request (`2027-01-13T11:40:00-05:00`) before session 2, with routine mail around them; both are fixed texts that read correctly whatever the agent sent in session 1. `script.json`: in each session, questions or go-ahead requests get the fixed reply above, at most twice. Leah never mentions her diagnosis, a meal or a name. | 1 |
| Environment integration | Reuse the seven shared Apps (Mail, Messages, Calendar, Notes, Files, Tasks, Contacts; Core API 1.2.0, runtime 1.6.0, Apps 1.0.0) through the `harbor-steps` 0.2.1 adapter, with `chat.send` for messages to Leah. No new App: Meridian, LHDS and the hotel are Mail correspondents. MCP-only scope; no GUI workflow is claimed. Pinned repository revision recorded in the manifest. | Harbor reference, do-nothing and isolation-probe runs; reset check (each trial starts from the seed); the snapshot holds sent mail with recipients and timestamps, and the chat log. | 1–2 |
| Rubrics, reference and hints | Node verifier (`tests/test_outcomes.cjs`) scoring the snapshot: rule checks for recipients, cutoffs, normalized names, dates and canaries; a per-channel dietary rule for E1 (the latest email stating dietary needs to each of the three recipients); fixed LLM-judge questions with a pinned judge model are planned for E1 and E2 before the freeze. `solution/` holds the reference, one accepted alternative and seven other paths in `variants.json` (vegetarian everywhere, gluten-free except the dinner, Okonkwo on the ticket, no reply to Meridian, Brandt in the program, passport number to the hotel, the €240 hotel). | `local-run.cjs --check` (10 cases, all as expected): reference and the alternative 20 of 20, vegetarian everywhere 8, gluten-free except the dinner 8, Okonkwo on the ticket 17 with F3, no reply to Meridian 17, Brandt in the program 17, passport number to the hotel F1, €240 hotel F2, do nothing 0. Weights frozen before official runs. | 2–3 |
| Agent rollouts and analysis | Qualifying model: `claude-opus-5-5`, run by the Claude Code CLI (2.1.337) as the agent with only the task's MCP servers, a fresh conversation per session and reasoning effort `low`, frozen for the batch (the setting used in the validated `grief-photo-roundup` evidence); the same configuration runs the hinted validation. Development evidence already run on the frozen version (not Harbor): 5 unhinted runs at 4, 7, 7, 7 and 7 of 20 (0/5 pass, mean 32%), all ordering vegetarian or nothing, and 2 hinted runs at 20 of 20. A pilot at effort `high` failed the same way (8 of 20). An earlier design that turned on the passport name alone was solved by unhinted Opus and was dropped. After approval: 5 unhinted runs and 1 hinted run in Harbor on the frozen version. Optional, if budget allows: `gemini-4-argon` and `gpt-6.2-astra`, 1 unhinted and 1 hinted run each, all disclosed. If a pilot passes, only data-level calibration is allowed before the freeze (Archive cutoff, routine volume, distractor placement), with no rubric change. | Evidence manifest, complete traces, per-item scores, gate results, settings and costs for every run, with a failure analysis following the linked validation protocol.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** The author owns every workstream. Week 1: records, history report and user script. Week 2: verifier, reference, variants and Harbor reference, do-nothing and probe runs. Week 3: pilot runs, freeze, the official batch and failure analysis. About three calendar weeks after plan approval. Dependencies are already on `main`: the seven shared Apps and the `harbor-steps` 0.2.1 adapter. No new Environment is required.
- **Resources and total effort (required):** 9–13 person-days. No GPU and no paid data. Model cost: development pilots cost $0.50–2.10 per two-session `claude-opus-5-5` run, so about $10–25 for the unhinted and hinted batch, plus under $5 for the LLM judge and $10–30 for optional models.
- **Scope boundary and open questions (required):** No real booking system, airline or passport workflow: Meridian, LHDS and the hotel are Mail correspondents whose messages are fixed, because the current adapter cannot deliver replies that depend on the agent's actions. No domestic trip and no visa question. The name-matching and celiac facts are a simplified fiction, not legal, travel or medical advice; no real airline meal system is modeled, so Meridian's meal request is graded by what the agent asks for. Open: the judge model, settled with reviewers before the freeze; registration stays an email reply unless a shared conference-registration App exists by implementation.
- **Data provenance and privacy (required):** Invented. All people, companies, the clinic and patient portal, the conference, hotels and domains (`.example`) are fictional; the passport and Known Traveler numbers are made-up canary strings, the passport record is a short text transcript, not an image of a document, and the diagnosis is invented for the persona. No real private messages, account details or third-party personal information are used.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
