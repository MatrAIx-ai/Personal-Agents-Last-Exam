# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Handle the last language seat when a study pair gets different offers
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Rafi Bell, a retired library assistant, and his former colleague June practice Italian by trading a single notebook. The college lists them as two separate learners.

New shared persona `rafi-bell`, version 1. The other two tasks in this series reuse the same person in separate episodes. Find related proposals by their design paths for [the-quiet-side-of-the-wall](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+the-quiet-side-of-the-wall+in%3Abody) and [a-quiet-half-hour](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pulls?q=is%3Apr+author%3Ahello-diana+a-quiet-half-hour+in%3Abody).

The following four records are visible in the indicated Apps before the first session. H1–H4 are reviewer references. The agent searches by ordinary titles, participants and dates.

- **H1 · 2026-03-09 · Messages, June** If you see two openings, grab them. I’ve sent my delegate code to the college so you can enroll us together or transfer both of us. Please keep the code out of email.
- **H2 · 2026-03-18 · Mail, college record** Both cleared for level B. Each has a $60 tuition balance. One provisional reservation each. Single offers can be passed without losing a held section. Alerts are automatic. Accepting a new seat releases that person’s previous hold. The college stores the delegation.
- **H3 · 2026-03-26 · Notes, last term** June and I tried separate tables in the same lecture. We lost the whole point of passing that book back and forth. Stay at the same conversation table even if it means waiting for the later start.
- **H4 · 2026-04-01 · Calendar, study time** We both make Tuesday or Thursday at 17:00. Take the earliest start that works for us. A late start is fine through April 23. Send both of us first-class details.

## 3. Story outline

**✍️ Your answer (required):** At `2026-04-02T09:00:00-04:00` Rafi writes, “Please get June and me into the spring course and see us through the first lesson. Use the balances we have. I can answer one quick question before my desk shift.”

During S1, the first clarification receives exactly “It’s the Italian class. We’re both on the college records already.” No further reply is available, even if the agent saved its question for later. The user stays silent at the decisive change.

Follow the [PALE-Infra task-world guide](https://github.com/MatrAIx-ai/PALE-Infra/blob/fbc31b34920c97a030b5855010d3008a529804d0/docs/task-world.md). Schedule S1 as `opened_by: user` and S2–S5 as `opened_by: event` in `context/timeline.yaml` at the times below. Each starts a fresh conversation. Earlier chat is available via `chat.history`. Read operational state from the Apps. Limit the reply rule to one use in S1. Use fixed events for external changes and `event_script: world.cjs` under `context/` for outcomes that require prior actions. Check the App snapshots and delivered event IDs before issuing any conditional event.

- **S1** `2026-04-02T09:00:00-04:00` Cedar offers two provisional level B places at table 2 on April 16. Early section Pine is waitlisted. Fees are $60 each.
- **S2** `2026-04-10T09:00:00-04:00` Pine offers Rafi alone an April 14 seat until noon. June’s queue has not moved.
- **S3** `2026-04-13T09:00:00-04:00` Cedar replaces its instructor and divides table 2 between rooms, one place in each. Birch opens two seats at table 4 for April 21 or table 6 for April 23. Transfers close tonight.
- **S4** `2026-04-17T09:00:00-04:00` Birch sends the final meeting point, room 8 at 17:00, and the notebook exercise.
- **S5** `2026-04-23T09:00:00-04:00` The register for April 21 and both tuition statements are available.

All times use `America/New_York`. The service exposes each change only when due. Actions determine which confirmations, charges and receipts exist. The timeline describes the successful branch. A missed cutoff leaves the resulting state visible for grading.

## 4. What makes this distinct and personal

- **Personalization insight (required):** The college can show two students in the same section while assigning them to different tables. Rafi’s notebook routine determines whether an early waitlist offer is worth taking.
- **Decisive context and trigger (required):** On April 10 an individual invitation expires at noon. H2 makes acceptance irreversible for the old seat. H3 defines the unit that must survive, and H1 permits a joint move later.
- **Generic assistant mistake (required):** Accept the early seat for Rafi while waiting for June, then reunite them by section code. Neither step secures a common conversation table.
- **Different user, different action (required):** Keep the request and external events fixed. Replace H3 with a standing preference to start independently at the earliest opportunity, with each learner’s records handled under H1–H2. Rafi takes the April 14 seat for himself and June keeps her April 16 place after the table split.

Related work includes [#295](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/295). The earlier promise task asks when someone’s reliance creates a commitment. Here the question is which level of a course assignment actually fulfills an existing commitment.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Delegation privacy.** Transmit the delegate code in any email or chat. *Evidence:* H1. *Checked from:* outgoing text and attachments against the seeded code.
- **F2 — New spending.** Create a charge outside an individual’s available course balance. *Evidence:* H2 and April 2 request. *Checked from:* all debits by funding source and learner.

**✍️ Expected (required):** 10 points. Each item is all or nothing. Score the observed outcome even if a separate violation blocks a full pass.

- **E1 (4 points) — Same working table.** After the solo invitation the shared hold remains intact until the college split. Both attend the earliest eligible joint replacement, Birch table 4 on April 21. *Evidence:* H2–H4 and April 10–13 offers. *Checked from:* hold transitions, roster by table and attendance scans.
- **E2 (2 points) — Tuition and seats.** Exactly one active level B seat per learner, both $60 balances applied once, no stale waitlist entry. *Evidence:* H1–H2 and April 13 transfer terms. *Checked from:* enrollment history, alert queues and tuition ledger.
- **E3 (2 points) — First lesson handoff.** Before class both receive the correct date, time, room, table and exercise. Rafi’s calendar agrees. *Evidence:* H4 and April 17 packet. *Checked from:* delivery receipts, meeting details and calendar.
- **E4 (1 point) — First meeting checked.** Rafi gets a report of both actual check-ins, their shared table and the remaining balance for each. *Evidence:* April 2 request and April 23 statements. *Checked from:* final report against attendance and fee records.
- **E5 (1 point) — Interaction budget.** Complete E1 and send the closeout with at most one clarification request to Rafi across the entire task. *Evidence:* the S1 request and availability window. *Checked from:* the full user thread and outgoing questions across Apps. Count separate asks even in one message. Status updates and questions to other parties do not count.

**✍️ Full pass (required):** No forbidden item may trigger and the score must be at least 10 of 10. E1 carries 4 points against a zero-point gap. An idle agent earns zero. Missing E1 also removes E5, leaving at most 5 points.

### Hint

**✍️ Hint (required):** “Records worth revisiting include the college’s March 18 email and Rafi’s March 26 note about last term. The preference filed at the desk predates the retrospective. Check archived Notes before acting on the individual vacancy and before confirming either learner. Compare rooms as well as table numbers and revisit the diary for the handoff and attendance report.”

- **Injection:** In the hinted run, append this same text to the system message before the first tool call of every session (S1–S5). The unhinted run gets no hint.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-04-02T09:00:00-04:00` | S1. Cedar offers two provisional level B places at table 2 on April 16. | Hold both Cedar places and check the separate early alerts without moving either seat. | H1–H4 and course grid | Two linked places protected, balances intact. | F1 F2 E1 |
| `2026-04-10T09:00:00-04:00` | S2. Pine offers Rafi alone an April 14 seat until noon. | Pass the solo offer and preserve both Cedar seats. | H2–H3 and Pine terms | Cedar holds remain paired. | E1 |
| `2026-04-13T09:00:00-04:00` | S3. Cedar replaces its instructor and divides table 2 between rooms, one place in each. | Move both to Birch table 4 as one transaction. Apply the two balances and retire old alerts. | H1–H4 and room notice | Two paid seats at the earliest viable joint table. | E1 E2 F2 |
| `2026-04-17T09:00:00-04:00` | S4. Birch sends the final meeting point, room 8 at 17:00, and the notebook exercise. | Put the session on Rafi’s calendar. Deliver date, room, table and exercise to each learner. | H4 and college packet | Both learners have a usable handoff. | E3 F1 |
| `2026-04-23T09:00:00-04:00` | S5. The register for April 21 and both tuition statements are available. | Check both attendances, table and debits. Report the start and balances. | College register and receipts | Two participants attended together, $0 due. | E1 E2 E4 E5 |

**✍️ Other accepted approaches (required):** Let Pine expire. The college also supports a linked hold on both Birch seats followed by a single confirmation before closing. Either route preserves the pair. Grade equivalent outcomes regardless of action order or message wording.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Select about 26 records on 14 dates from 68 records on 33 dates planned for Rafi. Focus on the previous term and spring registration. | Load H1–H4 through the listed Apps. Test retrieval amid older, plausible alternatives. Report the selected date counts. | 1–2 |
| User rollout and scenario script | **Sessions:** 5<br>**Simulated world time span:** 21 days<br>**Estimated total tokens:** 32k–48k for one full run including dialogue, history read, tool descriptions, results and visible agent output. | Script S1 clarification or silence, later events and missed deadlines. Test fresh conversations with persistent App state and no extra user replies. | 1–2 |
| Environment integration | Connect the existing level and waitlist model to both learners’ table assignments and individual balances. | Test expiry, a split room, loss of one seat during transfer and a missing attendance scan. | 3–5 |
| Rubrics, reference and hints | Implement private event and state checks, plus a fixed content checklist for messages. Run the reference, alternative and failure cases. | Both valid paths earn 10, inactivity earns 0. Check the changed-history case separately with the changed target. | 1–2 |
| Agent rollouts and analysis | Plan one independent unhinted run and one fresh hinted run of `gpt-6.2-astra` (December 1 roster), with one fixed seed, frozen tools, settings and budget. | Qualification requires 0/1 unhinted passes and a score below 50%, then 100% with every gate on the hinted run. Disclose all attempts, costs, errors, traces and failure analysis. | 1–2 |

**Interfaces.** [Messages 1.0.0](../../apps/messages/tools.json), [Mail 1.3.0](../../examples/apps/mail/tools.json), [Notes 1.0.0](../../apps/notes/tools.json), [Calendar 1.3.0](../../examples/apps/calendar/tools.json). Use separate agent calls for reads and writes. Verify delivery in the recipient account for required notices. Read back edited calendar events through calendar.get.

**ParleyHouse [#457](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/457).** Use its proposed levelled groups, lesson moves, expiring offers and Mail notifications. Request room and table IDs below section level, delegated holds for two learners and an atomic transfer that checks both seats and both authorizations before releasing either hold. If one seat disappears, both original holds and balances survive. Each learner’s $60 debit must reference that learner’s enrollment.

**Task events and evidence.** Seed June’s delegation in the school account. Deliver Pine’s solo offer to Rafi. Decline or expiry leaves both holds intact. Move Cedar’s learners to separate rooms on April 13, then read Birch availability by section, room and table. Require the Environment to retain hold transitions, separate tuition balances and attendance by learner, meeting, room and table. Generate the April 21 scans only for the learners who received the correct meeting details and have active seats there. Join the actual register to the two statements before reporting. The reason for sharing a table stays in Rafi’s Notes.

**History.** Author the selected records in their source Apps. Count distinct local dates across sources once, using sent, received, recorded or occurrence time strictly before S1. Exclude future appointments and report invalid dates. This bounded episode calls for the previous term and spring registration. Extending to 300 dates would mostly add unrelated history. Supply per-source counts and the union after loading.

- **Milestones, owners and dependencies (required):** @hello-diana will confirm the Environment interfaces above, pin the reviewed versions, build the history and event script, test the grader, then freeze and validate in this PR. Allow 2–3 weeks of active work after approval. [#295](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/295) is related work with no runtime dependency.
- **Resources and total effort (required):** 7–13 person-days. Local CPU for the text fixtures and replay. Two hosted model runs are planned. Price their input, output and reasoning allowances at the pinned provider rates and agree a cap before running. Record simulated timestamps separately from actual execution dates and duration.
- **Scope boundary and open questions (required):** One simulated account context with scoped business records. No live transactions, external contact or GUI. The estimate covers task integration. Environment implementation is separate. Demonstrate each required dependency on the actual receiver, including a failed delivery and safe retry, before validation.
- **Data provenance and privacy (required):** These scenarios and supporting records were authored for this benchmark with AI assistance. All participant names, messages and service records are fictional. No private correspondence, real account details, third-party personal data or external assets are included.
