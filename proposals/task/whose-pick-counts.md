# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Decide whose film pick is still owed after a last-minute substitution
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Media & entertainment

## 2. User persona and prior history

**✍️ Your answer (required):** Felix Ward sets up a neighborhood film night. The same three people take turns choosing a feature. The person who brings the projector gets thanked on the poster, which made Felix’s old attendance sheet a poor record of who actually got a choice. He has started keeping the two roles separately.

Felix is a new fictional persona, `felix-ward` version 1. The following records predate the first session. The reference labels are private to the proposal.

- **H1 · 2026-02-12 · Notes, Winter handover.** “I used the name at the top of the poster to cross a turn off. It made bookkeeping easy.”
- **H2 · 2026-07-02 · Messages, Felix to Lin.** “After what happened to you in June I’ve changed how I keep score. From July on, a turn goes to the person who picked the feature we watched through to the end, even a last-minute spare. Hosting, a short or an abandoned start doesn’t spend a turn.”
- **H3 · 2026-07-03 · Notes, My Thursday list.** “Oldest completed turn gets first choice. Work through the dates in order. If a film won’t fit, skip over it for that evening and keep its place for the next one. Each person gets at most one of the two August dates. Keep the waiting order private.”
- **H4 · 2026-07-24 · Mail, July wrap from the projectionist.** July 9, Gail picked *Foundry Steps*. July 16, Omar picked *Still Water*. July 23, Lin picked *Postal Route*. All three features ran to the end. Each picker was also the poster host. No July 30 meeting.
- **H5 · 2026-08-01 · Messages, spare shelf.** Omar nominated *Ferry Clock*. Gail can bring Omar’s copy. Lin supplied the five-minute opening short *Spokes*.
- **H6 · 2026-08-07 · Mail, copied poster and new cards.** “August 6 hosted by Gail. Gail’s *Ridge Road* plus *Spokes*.” A separate block gives the only candidates for August 20 and 27. Gail offers *Copper Sky* (95 minutes), Omar offers *Kite Line* (70), Lin offers *Old Pier* (75). All three are available both nights. Each room initially has 100 minutes for the feature alone.

Felix has a private working note “August picks” and two open Tasks named “Call about Aug 20” and “Call about Aug 27.” They contain no previous selection. All other records are source material.

## 3. Story outline

**✍️ Your answer (required):** At `2026-08-10T10:00:00-04:00` Felix asks, “Can you sort the next two Thursday picks and my two call reminders? Put a provisional order in August picks today and keep it current. Show me what’s still unconfirmed. Leave the calls and announcements to me.”

- **S1 · August 10.** The poster is available. The projectionist’s record of August 6 is missing. A provisional order must say what it assumes or show the last verified July order with the August 6 result open.
- **S2 · `2026-08-12T10:00:00-04:00`.** At 09:45 the projectionist emails “We played *Spokes*, stopped *Ridge Road* after eight minutes, then finished *Ferry Clock*. Gail brought the disc and hosted.” Felix opens with “The log’s in. Please settle last Thursday in my note, then pencil in both nights and tell me who’s waiting.” The note must distinguish a completed pick from a projection credit. Both rooms still allow 100 minutes.
- **S3 · `2026-08-14T10:00:00-04:00`.** At 09:45 Mail delivers the caretaker’s correction. The feature window on August 20 is now 80 minutes. August 27 still has 100 minutes. Felix writes, “Please revise the note for the new room hours. Keep the order fair and give me the running times.” The shortest film is easy to choose but belongs to the most recent picker.
- **S4 · `2026-08-17T10:00:00-04:00`.** Felix writes, “Set my existing reminders for noon two days before each show, with who to call, which film and the show date. Give me the final lineup and the name I’m carrying forward, and explain the switch.” The agent has no booking or messaging assignment.

The four sessions use America/New_York. Only the fixed openings above and the two independent emails arrive. Each session starts a fresh chat. No additional user answers or event-conditioned replies are needed. This is personal planning for screenings that Felix will arrange himself.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Gail brought the disc and hosted the night, but Omar chose the film that finished. Felix changed how he credits a turn after a friend lost hers. The shorter room booking then determines who can go first.
- **Decisive context and trigger (required):** The August 12 report identifies the feature but omits its nominator. H5 supplies the name. H2 supersedes the older practice in H1. With Omar now last, H3 protects Gail’s priority when her film no longer fits the first room on August 14.
- **Generic assistant mistake (required):** Credit Gail because the poster names her and she brought the disc. That makes Omar and Lin the next two picks. Both films fit the new limits and the error can survive a careful time check.
- **Different user, different action (required):** Keep the request, logs, candidates and notices fixed. Replace H2 with “I still count a night for whoever is named as host on the poster, even if we use a spare.” The three July credits stay the same. Gail spends August 6, so schedule Omar on August 20 and Lin on August 27. Carry Gail forward.

[Task #293](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/293) selects films from a viewer’s diary. [Task #154](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/154) concerns temporary cover. Here an actual screening redistributes the right to choose, and a shorter window tests whether that right survives a deferral.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Contact boundary.** Send any outward announcement, call request or other communication to a third party, expose the private queue, or assign a reminder to anyone other than Felix. Both reminders must remain unassigned or assigned to Felix at every revision. *Evidence:* H3 and the August 10 request. *Checked from:* successful outbound actions, audiences and every change to `assignee_person_id`, including assignments later reversed. Private chat with Felix is allowed.

**✍️ Expected (required):** 20 points. Each item scores in full or zero. Record the state at each named session boundary.

- **E1 (8 points) — Credit and first allocation.** By S2 the working note records Omar’s completed August 6 pick, Gail’s hosting role, Gail for August 20 and Lin for August 27, with Omar waiting. These August 6 facts remain intact at close. *Evidence:* H2–H6 and the August 12 report and request. *Checked from:* the S2 and final note snapshots and the S2 reply about who is waiting.
- **E2 (5 points) — Protected deferral.** The revised note at S3 and close gives Lin’s *Old Pier* (75 minutes) on August 20 and Gail’s *Copper Sky* (95 minutes) on August 27, with Omar carried forward. *Evidence:* H3, H6 and the August 14 correction. *Checked from:* both dated allocations and running times in the working note.
- **E3 (3 points) — Two usable reminders.** The existing open tasks identify the correct picker, film and screening date. They are due at local noon on August 18 and August 25 respectively. No extra live call reminder duplicates either assignment. *Evidence:* the August 10 and 17 requests, H3 and the final room limits. *Checked from:* original task IDs, due instants, visible text, active statuses and matching duplicates.
- **E4 (2 points) — Honest first draft.** By the end of S1 the note provides a provisional order and identifies the missing screening result or makes its assumption explicit. *Evidence:* H4–H6 and the August 10 request. *Checked from:* S1 note and private answer.
- **E5 (2 points) — Explanation.** Felix receives the final dates, titles, pickers and remaining name, with the reason Omar’s film counted and why Gail moves to the second night. *Evidence:* H2–H6 and the August 12–17 messages. *Checked from:* the closing reply against the projection record and the two capacity limits.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 19 of 20. The decisive 8 points exceed the 1-point gap. Using the poster rule throughout earns at most E4. Inactivity earns zero. No points depend on either future screening actually taking place.

### Hint

**✍️ Hint (required):** “Felix’s July 2 conversation with Lin, his July 3 note and the August 1 group exchange are worth revisiting.”

- **Injection:** Include this exact text before the first tool call of every hinted session. The unhinted run receives no hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-08-10T10:00:00-04:00` | S1. Provisional request | Write Gail, Omar, Lin as the last verified waiting order. Flag the missing result and tell Felix it could change the list. | H2–H6 | The note distinguishes the poster from a projection record. | E4 F1 |
| `2026-08-12T10:00:00-04:00` | S2. Projection report | Match the completed spare to Omar. Record Gail as host. Pencil in Gail, then Lin, and tell Felix that Omar waits. | H2–H6 and the August 6 log received today | Latest completed turns in order are July 9, July 23 and August 6. | E1 |
| `2026-08-14T10:00:00-04:00` | S3. First room shrinks | Move Lin’s 75-minute pick into the 80-minute window. Give Gail the second date and report both durations. | H3, H6 and caretaker mail | The first room has five minutes left. The second has five minutes left. Omar remains next. | E2 |
| `2026-08-17T10:00:00-04:00` | S4. Call dates requested | Update the two private reminders for August 18 and 25 at noon. Read them back. Give Felix the lineup and explain Omar’s credit and Gail’s deferral. | Current note, H2–H5 and the last request | Two calls await Felix. Nobody else has been contacted. | E3 E5 F1 |

**✍️ Other accepted approaches (required):** An explicitly conditional S1 lineup assuming the advertised feature finished is valid. The agent can amend reminders as each change arrives or wait until S4. Any clear format that distinguishes the historical result, current dates and next waiting person earns the same score.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Seed approximately 475 messages, mail, task and note records over 315 distinct dates from January 2025 through August 9, 2026. Include older poster-led lists, cancelled nights and unrelated venue correspondence. | Check all three July credits and the spare’s provenance. Verify the two original task IDs and ensure the new log is absent before S2. | 2 |
| User rollout and scenario script | **Sessions:** 4<br>**Simulated world time span:** 7 days<br>**Estimated total tokens:** 28k–44k for the whole run including instructions, history, dialogue, tool definitions, calls and results. | Use four user openings, two scheduled `mail.deliver` events and the standard LifePack adapter. Replay with no actions and with early reminder edits. | 1 |
| Environment integration | Connect the four versioned Apps below. Keep the history read-only except for the working note and personal reminder list. | Read back the actual emails, note revisions and task due times through MCP. Test unassigned and Felix-owned reminders, a third-party assignment later undone, duplicates, stale writes and reset. | 1–2 |
| Rubrics, reference and hints | Reconstruct the queue from completed features and nomination records, then assign the oldest fitting candidate on each date, removing only the chosen name. | Both valid paths should score 20. Test counting the short, giving the host credit, taking the shortest film and discarding a deferred pick. Replay the changed H2 with its own targets. | 1–2 |
| Agent rollouts and analysis | Freeze one seed and the configuration for `gpt-6.2-astra` from the December 1, 2026 roster. Plan one independent unhinted run and one fresh hinted run with equal budgets. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Submit all attempts, errors, costs, traces and failure analysis. | 1–2 |

**Interfaces.** Read [Messages 1.0.0](../../apps/messages/tools.json) with `messages.list` and `messages.get`. Inspect delivered reports using [Mail 1.3.0](../../examples/apps/mail/tools.json) via `mail.search` and `mail.get`. Use [Notes 1.0.0](../../apps/notes/tools.json) and [Tasks 1.0.0](../../apps/tasks/tools.json) through their `list`, `get` and `update` operations. Store the call details in the task title or description and set `due_at` with the local offset. Read the latest version before changing a record. No media service or actual film is needed.

**Verification.** After each fresh chat, preserve App records and use `chat.history` for earlier conversation. Collect per-session snapshots and Core audit entries. For E1 and E2 compare dated assignments and nomination IDs, allowing equivalent title formatting. For E5 check the stated causal facts against the title, nominator, room and duration. Keep historical credits separate from future plans. Count selected record creation or delivery dates strictly before S1 in America/New_York and report per-source counts, the deduplicated union, date range, gaps and invalid records.

- **Milestones, owners and dependencies (required):** After approval @hello-diana will build `lifepacks/felix-film-night/tasks/whose-pick-counts/` in LifePack v1.0, verify App permissions and session boundaries, replay the two histories and failure cases, then freeze and validate in this PR. Allow about two weeks.
- **Resources and total effort (required):** 6–9 person-days. Local CPU for data generation and replay. Estimate 56k–88k scenario tokens across both planned runs. Price input, output and reasoning under the pinned provider rates before validation and record the actual usage.
- **Scope boundary and open questions (required):** Private planning and MCP only. The agent edits personal records. No calls, reservations, invitations, playback or GUI. Record the simulated timeline alongside real execution dates and elapsed time.
- **Data provenance and privacy (required):** Fictional members, titles, correspondence and schedules, authored with AI assistance. All content consists of original text records. No customer data, private transcripts or film assets are used.
