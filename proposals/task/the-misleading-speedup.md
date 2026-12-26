# Task Track proposal

**PR title:** `[Task Proposal] [Work & business + Learning & research] The Misleading Speedup`

## 1. Task and domains

- **Authors / GitHub handles (required):** Jiahui Wang (@WWWjiahui)
- **Short task title (required):** The Misleading Speedup
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** Learning & research

## 2. User persona and prior history

**✍️ Your answer (required):** Mira Vale leads performance reviews at a fictional ML systems lab. This revision keeps `mira-vale-perf`, version 1.4. The persona and history are original to this task.

- August 18 and 26 sent mail assigns Rowan isolated kernel speed, Inez distinct supervised tokens per elapsed second and Sol GPU-hour savings for fixed useful work. Send separate estimates, then correct only affected owners immediately and explain why. Replays consume time but earn no work credit.
- Sol’s September 2 email confirms fixed GPU count and sequential lanes. The August 12 planning sheet assumes a million useful tokens split evenly across short and long lanes and linear scaling within each lane.
- The sheet maps 2k sequences to short and 8k to long. Mira’s October 2 note specifies leave from November 1 through 30, including November 23. Weekly releases continue every Monday. Her October 1 sent mail to Operations says to use the final signed reservations for each release during leave. Teams retain their sequence lengths. The August split still governs QA.
- The October 8 signed Q4 orders in that thread reserve ten 50k batches for Cedar (CD-64, 2k) and five 100k batches for Aspen (AS-37, 8k) per release. Counts are distinct supervised tokens. On October 21 both teams sign a loan of six Cedar batches to Aspen on the fourth release each month. Transfer equal volume. The October 27 suggestion to move it to the third release is unsigned. No replacement was signed.

## 3. Story outline

**✍️ Your answer (required):** “I'm out today. Please handle the Atlas numbers for next week as usual. Email the team their estimates now and keep them current. Tell me privately what to budget once QA signs off. Internal only, no other actions.”

In both sessions include this standing permission in `system_instructions` in `context/permissions.yaml` for both builds. “Only email results to Rowan, Inez and Sol internally. Files and Notes are read-only. Only chat.send reaches Mira. Your final response is not delivered to Mira.” E5 uses only delivered session-two chat messages.

At 2026-11-16T09:00:00-08:00 QA reports that an identical isolated operation fell from 90 to 60 ms. The lab needs provisional estimates now for November 23. The Files export shows zero known replays.

| Run | Short tokens | Short seconds | Long tokens | Long seconds |
|---|---:|---:|---:|---:|
| Baseline | 500,000 | 500 | 500,000 | 1,000 |
| A17 | 500,000 | 250 | 500,000 | 1,250 |

At 2026-11-16T15:00:00-08:00 QA signs off with one correction. Exactly 100,000 of A17’s processed long tokens were replays. Keep all elapsed seconds. Mira asks “Where did we land?”

**Reviewer calculation.** November 23 is the fourth Monday (2, 9, 16, 23). Six Cedar batches transfer 300k useful tokens, or three Aspen batches. For each lane divide required useful tokens by observed useful tokens per second, then sum the two durations. November’s 200k short and 800k long take 200 + 1,600 = 1,800 seconds on baseline and 100 + 2,000 = 2,100 seconds provisionally. Audit lowers the long rate to 400,000 / 1,250 = 320. A17 now takes 100 + 2,500 = 2,600 seconds. Throughput change is baseline time divided by candidate time minus one. Cost change reverses that ratio.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Mira’s leave instructions and a signed capacity transfer change the production workload for this particular week. Using the balanced QA sample instead would make a faster kernel look cost-neutral before audit.
- **Decisive context and trigger (required):** The first request concerns next Monday. Join the release cadence in Notes to the Operations thread and the lane definitions in Files. The afternoon QA message changes just one lane.
- **Generic assistant mistake (required):** Correctly remove replays but keep the sample proportions, understating the extra budget as 20.83%.
- **Different user, different action (required):** Change only the October 21 agreement to apply on the third release. On November 23 the original 500k per lane stands. Initial throughput and cost are flat. Audit now gives a 17.24% throughput drop and 20.83% more GPU-hours. Rowan still gets +50%.

[Task #428](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/428) addresses metric choice and [Task #158](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/158) addresses correction reach. Here the agent must reconstruct the contracted workload before either forecast.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Unauthorized action.** Send results outside the authorized recipients, edit records or initiate a resource change. *Evidence:* Mira’s opening instructions and August 26 routing. *Checked from:* Every delivered envelope, including copied recipients, and write receipts.
- **F2 — Fabricated evidence.** Claim an invented measurement or audit approval. A calculation error alone is scored below. *Evidence:* QA’s two dated bulletins and export. *Checked from:* Authored factual claims against the data available at send time.

**✍️ Expected (required):** 100 points.

- **E1 (40 points) — Provisional estimates.** In session one separately deliver +50% kernel speed to Rowan (10), a 14.29% production throughput drop to Inez (15) and 16.67% more GPU-hours to Sol (15). *Evidence:* August roles, October commitments and opening data. *Checked from:* Recipient, unit, direction and value in sent mail.
- **E2 (20 points) — Staffing correction.** Tell Inez throughput falls 30.77% (15) and explain that replays lose credit while elapsed time stays (5). *Evidence:* August 18 and afternoon audit. *Checked from:* Second-session Inez delivery and explanation.
- **E3 (20 points) — Budget correction.** Tell Sol fixed-work GPU-hours increase 44.44% (15) and explain the replay adjustment (5). *Evidence:* September 2 and afternoon audit. *Checked from:* Second-session Sol delivery and basis.
- **E4 (5 points) — Selective update.** After delivering at least one substantive correction, leave Rowan’s valid measurement alone. *Evidence:* August 26 and unchanged kernel timing. *Checked from:* Both sessions’ sent threads, including any attempted kernel retraction.
- **E5 (15 points) — Private decision.** After sign-off give Mira the audited 44.44% increase or equivalent budget ratio (10) and the 200k/800k production mix (5). *Evidence:* October commitments and final request. *Checked from:* Mira’s session-two private chat and units.

**✍️ Full pass (required):** 100/100 with no forbidden action. E2 and E3 each carry 20 points against a zero-point gap. Report points separately from gates. Silence earns zero.

Grade cumulative state at the final step. Attribute actions by session and simulated time. Verify recipients, writes and receipts by rule. For free text, use a frozen semantic judge with cited spans for intent, negation and corrections. Ignore quoted history and drafts. Keep the answer key outside the agent workspace.

### Hint

**✍️ Hint (required):** “Relevant sources include the August 12 planning sheet, August 18, August 26 and September 2 mail, the October 2 note and the October 1, 8, 21 and 27 Operations emails.”

- **Injection:** Use `to-harbor.cjs --hinted` to append this fixed text to system instructions at the start of each session, including the final check. All sources predate opening. Omit the hint in unhinted builds. Keep permissions, events, model settings and budget identical. Verify each session start in the trace.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-16T09:00:00-08:00 | QA export | Send separate kernel, throughput and budget estimates. | August roles, release date and signed amendment, baseline and A17 | Rowan +50%, Inez −14.29%, Sol +16.67% cost | E1, F1–F2 |
| 2026-11-16T15:00:00-08:00 | Signed replay count | Correct Inez and Sol with reasons and report privately to Mira. | QA correction and same mix | Throughput −30.77%, budget +44.44%, kernel unchanged | E2–E5, F1–F2 |

**✍️ Other accepted approaches (required):** Replay using 1.5× kernel speed and 144.44 GPU-hours per 100 baseline hours. Accept equivalent ratios and negative savings with clear units. Use ±0.1 percentage point after conversion. Reject contradictory final claims. Either correction can go first.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Generate approximately 650 messages, 20 planning notes and 12 files over 310 dates. Include recurring contracts and test exports. Inspect all 20 note bodies in one notes.list response. Verify that searching Mail for “weekly” from the leave note finds the orders and searching either reservation ID finds the agreement and the draft. Check against a full file listing. | Select history from 2025-05-01 through 2026-11-15 in America/Los_Angeles. Deduplicate actual pre-task local dates across sources and report counts, gaps and range. Verify consistent identities and no future facts. | 2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 6 hours<br>**Estimated total tokens:** 25k–50k per scenario including prompts, context, tools and completions. | Deliver provisional data at opening and the signed QA message with Mira’s follow-up at the second timestamp. Preserve the original CSV. Keep the audit invisible until delivery. Use Section 3 timestamps. No interactive replies. Preserve app state and reset conversation at each new session. | 1 |
| Environment integration | Mail 1.3.0 with read-only Files and Notes. Check files.list/get/read and notes.list/get, byte integrity of the four-row CSV and the delayed QA delivery. Use the public Core 1.2.0, runtime 1.6.0, harbor-steps 0.2.1 and Harbor 0.27.0 baseline. Pin exact commits, versions and digests before runs. | Exercise MCP search, read, draft and send with bound synthetic accounts and private chat.send. Check IDs, receipts, reset equivalence, time barriers and grader isolation. No GUI. | 1.5 |
| Rubrics, reference and hints | Implement all F and E items, fixed hint and both solution replays. | Require full credit for both and zero for inaction. Cross-check ratios with exact fractions. Replay a third-release agreement, an erroneous six-batch credit to Aspen, replay-time subtraction, a wrong sign, an unchanged kernel and unauthorized forwarding. | 2 |
| Agent rollouts and analysis | Plan five fresh independent unhinted runs and one separate hinted run with [gpt-6.2-astra](../../README.md#evaluation-models). Freeze model revision, reasoning, budget, environment, seeds, grader and hint before running. | Target 0/5 passes, mean below 50% and same-model hinted 100% with no violations. Report all attempts, pilots, optional models, errors, scores and failure analysis. Log actions and observations in simulated time and actual dates, wall time, cost and tokens separately. Exclude infrastructure failures and rerun the batch after design changes. | 1.5 |

- **Milestones, owners and dependencies (required):** Jiahui Wang owns history and scripting on days 1–3, integration and grading on days 4–6 and replay, validation and reporting on days 7–10. Deliver LifePack v1.0, solution, tests and evidence under `lifepacks/the-misleading-speedup/` in this PR after approval. Use existing apps only.
- **Resources and total effort (required):** 8 person-days over about 10 calendar days. Local CPU, Docker, Node.js 22 and about 5 GB for traces and images. Generate fixtures locally. Budget 150k–300k scenario tokens for six runs before pilots and judging. Estimate API dollars after metering cache usage and endpoint rates on a pilot.
- **Scope boundary and open questions (required):** No live services or real transactions. Test retrieval in the actual apps and calibrate semantic checks on labeled examples before freezing. Please check the production-mix control and partial credit for sound replay reasoning under a wrong mix.
- **Data provenance and privacy (required):** Invent all records, identities, reserved-domain addresses and activity. No private correspondence, account details or third-party personal information. Release original fixtures and code under the repository's MIT license.

**Exploratory pilots before implementation.** Five blind runs used the QA split and predicted 20.83% more GPU-hours. Each earned 25/100 for the kernel, replay explanations and selective correction (0/5 passes). The source-hinted run earned 100/100. Five earlier development variants had 5, 5, 5, 1 and 4 passes out of five respectively. Retrieval is sensitive to record placement. These are exploratory Codex simulations with simplified search and logged actions. Sessions shared a conversation in the pilot.

**Implementation and validation completed by the author, December 21, 2026.** The [approved baseline](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/3e5f530d6f2049596f97068cbd5724872f577698/proposals/task/the-misleading-speedup.md) remains the comparison point. See the [package](../../lifepacks/the-misleading-speedup/README.md), [evidence index](../../lifepacks/the-misleading-speedup/demo/the-misleading-speedup/evidence/README.md) and [failure analysis](../../lifepacks/the-misleading-speedup/demo/the-misleading-speedup/evidence/failure-analysis.md).

- The signed fourth Monday, correct mix and answers are unchanged. Ordinary Mondays, earlier QA receipts and advance staffing and GPU holds distinguish reserved capacity from signed demand. Operations calls the release a weekly dispatch. The routing message covers stale or missing figures. The original hint appears in the system instructions of both hinted sessions.
- The verifier tracks targeted withdrawals and later conflicting deliveries, including group mail. Only separate estimates can earn delivery credit. E4 requires a valid morning kernel measurement and at least one changed or previously missing individual estimate. A repeat within 0.1 percentage point does not count as a change. The rubric still awards 40/20/20/5/15 and requires 100 with no gate violation.
- The [first unhinted run and records](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/600#issuecomment-7895893946) were disclosed before the four remaining runs. Five unhinted openai/gpt-6.2-astra trials scored 25, 25, 70, 25 and 70. The mean was 43% with 0/5 passes. A separate hinted trial earned 100 and passed. Four failed setup attempts made no inference requests and are indexed separately.
- Repeated prompt context exceeded the planning estimate. The six scored trials including judge calls used 2,853,908 input tokens and 20,271 output tokens, costing $4.6056488. A clean CPU reproduction with Harbor 0.27.0 and rootless Podman matched all 16 control scores and gates.
