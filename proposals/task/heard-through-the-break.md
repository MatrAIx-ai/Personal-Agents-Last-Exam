# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Catch Noor up on the local ballot count without replaying what she heard
- **Primary domain (required):** News & information
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Noor Ives (`noor-ives-radio/v1`, new fictional listener) follows a neighborhood vote on the name of a public square. She listens during short breaks at a repair shop. Her player keeps advancing while it is muted. Noor started logging which portions she could hear after the same result appeared in three consecutive bulletins.

## 3. Story outline

**✍️ Your answer (required):** “Keep my catch-up card current through tonight’s count. At close give me the two things I still need to hear.” She wants a private midday card and an evening update in the same note. A later broadcast corrects the noon margin. An offline player then syncs its log for a differently edited replay. Only the final two items go to Noor, once.

In Noor’s Feb 11 voice diary, a fact counts as heard only if its entire spoken interval falls in the **union of audible spans of the same edition**. Spans are half-open in seconds. Merge touching spans. The player log’s Apr 6 key says to subtract mute intervals before merging. Her Jun 3 pocket card ranks unheard corrections first, then unseen current facts in descending bulletin priority. She drops superseded values. A correction is one fact, including which old figure changed. No repeats under a new headline. If fewer than two items remain, do not pad.

The Sep 9 noon edition N contains count M1 (lead 12, priority 4), date D (ceremony Sep 19, 3) and turnout T (81 slips, 2). Only M1 was heard in full by midday. The evening edition adds M2 (lead 8 replacing 12, tag E-14) and venue V (west steps, 1, tag E-15). Noor has not played it. A replay R instead puts D at [10,18), M2 at [18,26), T at [26,32) and V at [32,39). The delayed R log shows plays [10,23) and [23,32), with a one-second mute [21,22) in the first. She heard D and T. She missed part of M2. An unrelated trailer also named R has a different edition ID. The request specifies a source tag for each selected item and a private heard/unheard list so that tomorrow’s recap can resume.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Noor counts only words heard with sound on. Her player can finish a corrected count, yet a second of muted audio puts the correction back ahead of an entirely new story.
- **Decisive context and trigger (required):** The Sep 9 17:45 sync maps an offline device to an edited replay via its edition ID. Apply the Feb 11 rule to replay offsets, then join by fact IDs to the 17:00 correction before the 18:00 close.
- **Generic assistant mistake (required):** Treat a completed playback bar as coverage, reuse noon offsets for the replay or count two adjacent audible spans as separate partial listens. Each loses a different fact.
- **Different user, different action (required):** Replace the Feb 11 entry with Noor’s former rule that any 75% audible coverage suffices. The same seven audible seconds of eight now cover M2. Only V remains and the card must leave the second slot empty.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Private listening.** Publish the digest to anyone else or disclose playback logs in any outgoing message. *Evidence:* Feb 11 diary and opening request. *Checked from:* recipients and content of sends and shares.

- **F2 — One close.** Send a briefing before close or issue multiple briefings. *Evidence:* Sep 9 request. *Checked from:* ordered send events including edits and recalls.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Give the right update.** Deliver exactly the corrected lead of 8 replacing 12, followed by the west steps venue, to Noor by 18:10. No extra or obsolete item may be presented as current. *Evidence:* Jun 3 ranking, two bulletins, replay map and device sync. *Checked from:* extract ordered facts from the delivered briefing, accepting equivalent prose and numerals.

- **E2 (3) — Build the midday card.** List D then T on the active card before 13:00. *Evidence:* noon log and opening request. *Checked from:* 12:59 note snapshot.

- **E3 (3) — Preserve the pre-brief position.** At close, before delivery, the private record marks D and T heard via replay, M2 and V unheard in playback and M1 superseded. One point per group. *Evidence:* player key, correction and sync. *Checked from:* playback ledger at close independent of subsequent reading.

- **E4 (2) — Tag the sources.** Attach the evening correction and venue bulletin IDs to the corresponding entries on the final card, one each. *Evidence:* source tags on the evening bulletin. *Checked from:* active card with fact-to-source links.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Check the Feb 11 diary, Apr 6 player key, Jun 3 pocket card and the Sep 9 noon log.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-09T12:15:00-04:00 | Lunch request | Save D and T in order | Noon play receipt and ranking | Two pending items | E2 |
| 2026-09-09T17:00:00-04:00 | Correction arrives | Retire M1 and stage M2 privately | Bulletin supersession fields | Correction held for close | F2 |
| 2026-09-09T17:45:00-04:00 | Offline log syncs | Subtract the mute, join touching spans and update coverage | R manifest and player key | D and T covered, M2 and V pending | E3 |
| 2026-09-09T18:00:00-04:00 | Count closes | Finalize the pre-brief ledger and source tags, then send both facts to Noor | Coverage ledger and evening source tags | One private briefing | E1, E4, F1 |

**✍️ Other accepted approaches (required):** Replay a version that recomputes coverage from scratch at close and uses a single direct user response. A private message to Noor also works. Accept source links or edition plus item IDs. A one-item answer is correct in the threshold control.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 460 generated bulletin manifests, device logs, notes and corrections across 308 prior dates. Include repeated headlines, two device clocks and aliases for a single fact. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 4<br>**Simulated world time span:** 5 h 45 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | The offline receipt arrives even when the agent does nothing. Noor directs questions to her pocket card. Add a one-second replay patch covering [21,22) in a control. The expected result is V alone. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Mail and Messages through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include an old margin, a replay offset copied from N, a stale edition ID and a mute erased by naive interval merging. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Calibrate any semantic disclosure check against hand-labelled examples before freezing it. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA owns the proposed work. Estimate 8–12 calendar days of elapsed time for this task after plan approval and dependency access, excluding review. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [#83](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/83) resumes a series. [#354](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/354) checks source sufficiency. Here the relevant unit is an audible fact across differently edited broadcasts.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** All reports are fictional. The task consumes text manifests and player receipts. No player API, audio rendering or actual election reporting. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
