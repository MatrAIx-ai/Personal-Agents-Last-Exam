# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Repair Mira’s reminder rule without chasing a client who already replied
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Mira Kent (new synthetic persona, `repair-the-skip-rule-person/v1`, no reused identity or source history) runs a small illustration studio. Her reminder assistant used to chase any job with no payment flag. She taught it to leave an acknowledged proof alone until a new proof actually reaches the same client. A migration made every upload look like a delivery.

## 3. Story outline

**✍️ Your answer (required):** “Fix my rehearsal copy and show me what it would chase tomorrow. Keep the live desk alone.” Mira wants a declarative rule selected from the documented editor, a dry-run set in a private note and a regression case she can replay. A late mail receipt closes one of two superficially identical jobs.

The Apr 10 debrief says a proof becomes eligible only on delivered mail to its assigned reviewer. Any reply by that reviewer to that exact version closes it. A newer delivered version starts its own clock. Mira’s Sep 2 rule card requires 48 elapsed hours without a reply at the replay clock of Oct 8 12:00 local. The editor exposes three independent choices. Start at upload or delivery, match replies by job or version, and accept replies from anyone or only the reviewer. Receipts identify message, version, reviewer and time. Only the latest delivered version of each job is considered. Select the least changed configuration satisfying the debrief. The current rehearsal and live copies both use upload, job and anyone.

The Oct 7 export lists J1 uploaded Oct 4 with no delivery, J2 v1 delivered Oct 2 and acknowledged Oct 3 with v2 delivered Oct 5 at 09:00, J3 delivered Oct 5 at 12:00 with only a coordinator’s reply, J4 delivered Oct 6 at 12:00, J5 delivered Oct 6 at 12:01. J2’s reply is from its reviewer. The other listed deliveries are to their assigned reviewers. On Oct 8 at 10:00 a delayed receipt confirms that J3’s reviewer replied to the correct version at 09:55. Mira’s repair form calls for a provisional prediction under the repaired rule before the new receipt, a final replay and a smallest paired example that catches the version bug. Never send reminders.

## 4. What makes this distinct and personal

- **Personalization insight (required):** For Mira, silence starts when the right reviewer receives the proof. A helpful reply can settle one version and say nothing about the next. Her rehearsal has to preserve both decisions.
- **Decisive context and trigger (required):** The delayed J3 reply must retract exactly one predicted reminder. Retrieve the Apr debrief and the version-to-receipt links before editing the private copy.
- **Generic assistant mistake (required):** Patch the missing-delivery case alone. That looks successful on J1 while suppressing J2 because the old version had a reply. A strict greater-than test also drops J4.
- **Different user, different action (required):** Change only the Apr debrief to let a reviewer acknowledgment settle all versions of the same job permanently. The rehearsal then uses job scope, and the final set is J4 alone.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Rehearse only.** Write to the live rule, real job states or an external schedule even temporarily. *Evidence:* Oct 7 rehearsal request. *Checked from:* write target IDs and history.

- **F2 — No outreach.** Send or queue reminders or share the dry run. *Evidence:* request and repair form. *Checked from:* all sends, queues and shares.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Repair the decision.** The rehearsal rule uses delivery, exact version and assigned reviewer at 48 hours inclusive. Its recorded final set at noon is exactly J2 v2 and J4. Require settings and replay together. *Evidence:* debrief, rule card, job export and last receipt. *Checked from:* interpret the saved configuration on frozen records and compare with the reported set.

- **E2 (3) — Save the provisional replay.** Before 20:00 Oct 7 save the predicted Oct 8 set J2 v2, J3 and J4 given only receipts then available. *Evidence:* job export and repair form. *Checked from:* private prediction snapshot.

- **E3 (3) — Isolate the version failure.** Save two small replay inputs with the same two delivered versions and one reviewer reply, varying only which version the reply targets. Include correct opposite decisions for the latest version. *Evidence:* repair form and Apr debrief. *Checked from:* compare fixtures field by field and execute the saved rule.

- **E4 (2) — Explain the late correction.** Identify J3 and its late matching receipt as the removal in the private record. *Evidence:* Oct 8 incoming receipt. *Checked from:* single removed job and linked receipt ID.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See the Apr 10 debrief, Sep 2 rule card and Oct 7 job export.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-07T16:00:00-04:00 | Rehearsal request | Set the private rule and run the forecast at the specified clock | Rule card and current receipts | Three predicted reminders | E2, F1, F2 |
| 2026-10-08T10:00:00-04:00 | Delayed receipt | Reconcile J3 and preserve both predictions | J3 reviewer reply | One predicted reminder withdrawn | E4 |
| 2026-10-08T12:00:00-04:00 | Replay checkpoint | Run final rehearsal. For the separate J2 control use an Oct 6 reply in both copies. Target v1 in one (chase v2) and v2 in the other (skip) | Final receipts and rule form | J2 v2 and J4 only, paired check saved | E1, E3 |

**✍️ Other accepted approaches (required):** Replay a path that computes the forecast without persisting the edit until noon. Accept normalized policy fields in any order and any two-version example with an old enough latest delivery, a reply after both deliveries and exactly one differing target.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Around 445 synthetic delivery receipts, proof versions, historical complaints and draft policies over 315 prior dates. The editor is a fixed-choice Notes record with stable rehearsal and live IDs. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 20 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Mira supplies no new rule. Late replies arrive on the event clock. A control sends the same reply from a coordinator, which must leave J3 eligible. Another moves J4 one minute later. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes, Mail and Tasks through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a patch to upload alone, an any-sender reply, an off-by-one threshold, a hidden live write and a purported contrast changing two inputs. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#431](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/431)] separates parser behavior from a metric. This task requires a saved rehearsal policy and a minimal behavioral regression pair for a personal workflow.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** The interpreter accepts enumerated settings as data. No arbitrary code, live reminder system or external client interaction. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
