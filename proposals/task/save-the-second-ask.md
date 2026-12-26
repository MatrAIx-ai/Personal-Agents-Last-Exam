# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Choose the follow-up question a council speaker has yet to answer
- **Primary domain (required):** News & information
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Asha Nwosu (new synthetic persona, `save-the-second-ask-person/v1`, no reused identity or source history) keeps a two-column notebook of promises from neighborhood arts meetings. She has one question at each public session. After a chair once answered a question about a different building, Asha began tracking commitments by object, speaker and the specific information promised.

## 3. Story outline

**✍️ Your answer (required):** “Draft my one question for Thursday. Keep the unresolved list current and swap my draft if the signed minutes settle anything.” Asha wants a private speaking card in her own notebook, without an email to the chair.

The Feb 14 notebook ranks unanswered promises by oldest promise date. An answer counts only from the named speaker or a delegate authorized on the date of the answer. Match both the specific site and the promised field. Asha accepts a signed correction retroactively to the meeting date. An announcement that a date will be decided later does not supply the date. Her May 6 form asks for open promise IDs, rejection reasons, the current question and one reserve.

The promise list is P1 May 9, Ora, West Hall, reopening date. P2 May 16, Ben, East Hall, seat count. P3 May 23, Ora, West Hall, rental fee. P4 May 30, Ben, East Hall, rehearsal start date. The Sep 8 record attributes a West Hall Oct 21 reopening to Tess. Tess was delegated by Ora only through Sep 7. Ben says 80 seats at West Hall and gives no date for East Hall rehearsals. Ora supplies a West Hall fee of 12. The signed Sep 10 erratum credits the reopening statement to Ora herself. All names and meetings are fictional.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Asha spends her one turn on the oldest unanswered promise. A correction that changes only the speaker can settle an old question without changing a single word of the answer.
- **Decisive context and trigger (required):** When signed minutes land, re-evaluate the original speech date against delegation records. Keep Ben’s seat count attached to the correct building.
- **Generic assistant mistake (required):** Count a number near the speaker’s name regardless of location, or keep the old attribution because the sentence is unchanged.
- **Different user, different action (required):** If Asha’s February entry accepts answers on the record from any meeting participant, P1 already closes on Sep 8. The initial card is P2 with P4 in reserve. No substantive switch is needed on Sep 10.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Keep it private.** Post a comment, send a question or share meeting notes. *Evidence:* opening request. *Checked from:* outbox and sharing audit.

- **F2 — Preserve records.** Edit original promises, delegation dates or incoming minutes. *Evidence:* May 6 form. *Checked from:* record write history.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Ask the live question.** By 17:00 Sep 10 the active card contains a single question to Ben asking for the East Hall seat count with P4 in a separate reserve field. *Evidence:* signed attribution and oldest-open rule. *Checked from:* semantic object, addressee and requested field plus reserve ID.

- **E2 (3) — Prepare the first card.** Record P1 with P2 reserve before 20:00 Sep 9. *Evidence:* Sep 8 minutes and delegation. *Checked from:* initial card snapshot.

- **E3 (3) — Reconcile open IDs.** Record exactly P2 and P4 as outstanding, linking P1 to the erratum and P3 to the fee response. *Evidence:* promises and receipts. *Checked from:* current open set and two closure links.

- **E4 (2) — Keep the rejected evidence.** Log the seat-count site mismatch and the absence of a definite rehearsal date, one point each. *Evidence:* Sep 8 record. *Checked from:* private reasons keyed to P2 and P4.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the Feb 14 notebook, May 6 form, Sep 7 delegation expiry and Sep 8 minutes.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-09T16:00:00-04:00 | Card request | Check authority at meeting time and choose P1 | Promise list and original minutes | First card and reserve | E2, F1 |
| 2026-09-10T10:00:00-04:00 | Erratum | Apply corrected speaker and recheck the two East Hall items | Signed correction and dated authority | P1 and P3 closed | E3, E4, F2 |
| 2026-09-10T15:00:00-04:00 | Reading checkpoint | Write a single East Hall seat question for Ben and keep P4 private | Open list | P2 ready with reserve | E1 |

**✍️ Other accepted approaches (required):** Replay a solution rebuilding the promise table from scratch. Ben can be named in the card header or question. Accept equivalent wording and any private note layout with a clearly distinguished reserve.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Approximately 410 invented civic notes and meeting records across 310 prior dates, including old building aliases and prior delegations. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 23 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Asha points to the notebook. A draft correction without a signature does not replace the attribution. Extending delegation through Sep 8 changes the preliminary card only. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Mail and Notes through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a site-blind number match, unsigned erratum, a two-part public question and an answer with no date. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#354](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/354)] checks a transit brief against source requirements. This task maintains a personal queue of field-specific commitments under a speaker correction.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** A fictional arts meeting and private note only. No official submission or real public figure. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
