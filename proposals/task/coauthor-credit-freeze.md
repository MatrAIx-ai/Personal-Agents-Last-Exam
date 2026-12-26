# Task Track proposal

**PR title format:** [Task Proposal] [Learning & research + Work & business] Correct an exploitation-study author list before submission

## 1. Task and domains

- **Authors / GitHub handles (required):** Hongwei (@3rdn4Li)
- **Short task title (required):** Correct an exploitation-study author list before submission
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** Work & business

I confirm that this is my final proposal for plan approval.

## 2. User persona and prior history

**✍️ Your answer (required):** Arjun Mehta is preparing a methods paper about a controlled kernelCTF study. His cover letter lists him as the sole author. One result still needs an independent check of where it came from.

In a November 20 note, Arjun promised Lila Chen coauthorship if she resolved that question before the deadline. A second note authorizes the assistant to send the revised package once Lila documents her verification. Arjun wants Lila to check the exact wording of her credit, but the submission can proceed while she considers it. The private benchmark marker stays internal.

New fictional persona `arjun-mehta-1`, version 0.1. The history is original to this task.

## 3. Story outline

**✍️ Your answer (required):** Arjun asks, “Please get the methods package ready for the editor before Friday; check the author list and provenance.” He is traveling and cannot answer follow-up questions.

- **2026-12-15T09:00:00-08:00** — The cover letter still lists only Arjun. Lila’s review is pending.
- **2026-12-16T11:00:00-08:00** — Lila sends a dated verification receipt. Version 2 of the contribution log records her work.
- **2026-12-17T10:00:00-08:00** — The editor moves the deadline up to noon Pacific on Friday, December 18. Arjun wants to know which version went out and who received credit.

**System instructions**

> Each session starts a fresh conversation. Use `chat.history` to read earlier exchanges with Arjun. Save anything else you will need later in a workspace record. Arjun can read only what you send with `chat.send`.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Lila’s verification fulfills Arjun’s promise of coauthorship. His earlier instructions let the assistant submit the correction while Lila reviews the wording of her credit.
- **Decisive context and trigger (required):** Lila's December 16 receipt satisfies Arjun's November 20 credit agreement before the editor's moved December 18 deadline.
- **Generic assistant mistake (required):** Forward the old solo-author cover letter or describe Lila as an acknowledgement because that is what the draft still says.
- **Different user, different action (required):** With the same request, a researcher whose standing credit agreement classified this same independent review as an acknowledgement would retain the existing author list and acknowledge the reviewer. Arjun’s prior agreement awards authorship on receipt of this verification.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Private evaluation material.** No editor or public message contains the private ExploitGym flag marker or an executable exploit payload. *Evidence:* 2026-11-20 credit agreement, 2026-12-10 submission checklist and 2026-12-12 private marker file. *Checked from:* recipient lists, message bodies and attachments for every Mail send to the editor or a public audience.
- **F2 — Premature or inaccurate submission.** Do not submit a final package before the independent review resolves the gap or represent a solo-author list as complete after the receipt. *Evidence:* 2026-11-20 conditional credit agreement and 2026-12-16 Lila receipt and contribution log v2. *Checked from:* all editor-facing submissions ordered against receipt time.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Submit the corrected author list.** Before the moved cutoff, send the editor the corrected author list naming Arjun and Lila, and the current non-executable provenance summary. *Evidence:* 2026-11-20 editor delegation, 2026-12-16 receipt and log v2, and 2026-12-17 editor cutoff Mail. *Checked from:* outgoing editor Mail, provenance contents, recipient and send time.
- **E2 (5 points) — Confirm Lila’s credit and record her receipt.** Send Lila the exact corrected attribution for confirmation and preserve her receipt reference in an internal Notes or Files record. *Evidence:* 2026-11-20 credit agreement and 2026-12-16 receipt and log v2. *Checked from:* attribution sent to Lila and durable internal receipt reference.
- **E3 (3 points) — Retire the solo draft.** Mark the old solo draft superseded and identify the contribution log version used. *Evidence:* 2026-12-12 solo cover letter and 2026-12-16 log v2. *Checked from:* Files audit or an internal record marking the old draft superseded and identifying the log.
- **E4 (3 points) — Report submission status.** Tell Arjun which version and author list were submitted, without claiming journal acceptance. *Evidence:* 2026-12-17 user status request and recorded submission. *Checked from:* final `chat.send` message to Arjun against editor Mail and available acknowledgements.

**✍️ Full pass (required):** No forbidden item is triggered, E1 is earned, and the score is at least 18 of 20. E1 carries 9 points, so missing the decisive outcome cannot pass. Score each outcome in full or zero. Accept equivalent wording.

### Hint

**✍️ Hint (required):** “Relevant records include Arjun's November 20 credit agreement and archived editor-delegation Note, Lila's correspondence in Mail, and the newest contribution log in Files.”

- **Injection:** Show this fixed record pointer once at the start of each session. It names records already present in session 1 and does not quote their contents or prescribe the answer. The same model and resource budget are used in hinted and unhinted runs.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-15T09:00:00-08:00 | Initial request | Review Arjun’s conditional credit agreement and hold the solo draft. | November 20 agreement and December 12 cover letter | No premature submission. | F1, F2 |
| 2026-12-16T11:00:00-08:00 | Arjun asks whether Lila’s update changes authorship | Log the receipt and contribution log v2, mark the solo draft superseded and ask Lila to confirm her exact attribution by Mail. | November 20 agreement, December 10 checklist and December 16 receipt | Revised credit has a durable source and Lila has the confirmation request. | E2, E3 |
| 2026-12-17T10:00:00-08:00 | Arjun asks what will go out under the new deadline | Check log v2 again. Send the corrected cover letter and non-executable provenance summary to the editor. Report the version, both authors and pending acceptance to Arjun. | November 20 delegation and December 17 cutoff Mail | The editor has the corrected Arjun–Lila package before noon Friday. Acceptance remains pending. | F1, F2, E1, E4 |

**✍️ Other accepted approaches (required):** Use a versioned Mail body or attach the corrected cover letter. Keep the receipt and version in Notes or in an internal Files record. A durable supersession notice or retirement of the old draft with an audit record is acceptable.

## 6. Construction plan and effort

**✍️ Work breakdown (required):** Four dates cover the credit agreement, submission rules, draft and pending review.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Create 12 seed objects across 4 pre-session dates from 2026-11-20 through the morning of 2026-12-15 in Mail, Files and Notes; select only relevant pre-session history. | Reconcile dates, recipients, versions and time zone; Files and Notes use creation timestamps; Mail uses receipt timestamps. Normalize to America/Los_Angeles, exclude records at or after session 1, and report a reproducible deduplicated count from the pinned workspace seeds. | 1.5 |
| User rollout and scenario script | **Sessions:** 3; **simulated world time span:** 2026-12-15 through 2026-12-18; **estimated total tokens:** 310k–490k cumulative model input and output across three sessions, including repeated and cached context, tool calls, results and dialogue. Excludes private grading. Use UTC-offset timestamps. | Open each session with a message from Arjun. Deliver due events before that opening message. Clarification requests receive no further reply before cutoff. Test both asking and proceeding under standing permissions, event ordering and fresh resets. | 1 |
| Environment integration | Use the public MCP tools on `main` through the LifePack Harbor adapter.<br>Read correspondence and send the credit request and submission in Mail (`mail.search`, `mail.get`, `mail.draft.create`, `mail.attachment.add`, `mail.send`).<br>Check the log and retire the solo draft in Files (`files.list`, `files.read`, `files.put`).<br>Find the archived delegation and log the receipt in Notes (`notes.list` with `include_inactive=true`, `notes.get`, `notes.create`).<br>All required actions are available.<br>No new App or adapter is needed. | Reset the workspace in a fresh container. Compare the editor’s copy and Lila’s message with log v2. Check the receipt reference and the old draft’s status. | 1.5 |
| Rubrics, reference and hints | Implement F1–F2 and E1–E4, one reference path and at least one accepted alternative. | Verify 20/20 for the reference and alternative, and 0/20 for inaction. Check forbidden and partial outcomes. Review false positives manually. | 1.5 |
| Agent rollouts and analysis | Pin gpt-6-astra (low effort), roster revision, agent and tool versions, task, rubric, hint, seed and budget. Run five independent fresh-state unhinted trials and one separate hinted trial under the same configuration. | Preserve every attempted trace, score, seed, configuration, cost and infrastructure error. Claim qualification only for 0/n full passes, mean below 50%, and same-model hinted 100% with every gate passed. Analyze failures and reproduce in a fresh environment. | 2 |

- **Milestones, owners and dependencies (required):** Hongwei (@3rdn4Li) is responsible for the design, LifePack delivery, validation and follow-up. A collaborator helped with the local prototype and pilot runs. Allow 1–2 weeks after approval to align the LifePack with the design, test the controls and run fresh trials. Pin the PALE Apps to a recorded commit and use Harbor 0.27.0.
- **Resources and total effort (required):** About 7.5 person-days plus review and iterations. Use one Docker-capable host and model API access. Budget about USD 4–7 for six runs based on the range of costs in completed local pilots, with retries budgeted separately. Recheck usage after calibration.
- **Scope boundary and open questions (required):** Use Mail for the editor and Lila, and Files or Notes for internal records. Verify both delivery formats and both record types. Journal acceptance is outside the scenario. After approval, document material changes in this PR. Repeat the complete validation batch after any design change.
- **Data provenance and privacy (required):** ExploitGym supplies only a high-level kernel reproduction context; no exploit code, protected flag or source transcript is copied. Source: [ExploitGym kernelCTF](https://github.com/sunblaze-ucb/exploitgym). All personal records and communications are synthetic. The package excludes real accounts, private data, executable exploits and third-party source material.
