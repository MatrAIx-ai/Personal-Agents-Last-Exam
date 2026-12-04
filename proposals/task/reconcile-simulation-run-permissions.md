# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shi Bo (@shibo769)
- **Short task title (required):** Reconcile a simulation plan with changing run permissions
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nadia Rao (`nadia-rao`, persona v1, newly authored for this proposal) is a synthetic applied statistics researcher who maintains a simulation campaign's replication registry and prepares its weekly handoff. Her dated chat on `2026-08-04T14:05:00-04:00` defines her rehearsal convention. When an audit turns into a rehearsal request, she wants a draft to resume the locked campaign at its missing replication, using the assigned run ID and random seed. An isolated smoke test does not check continuity of the campaign's run registry. Planning permission covers the draft workspace. Submission or cancellation requires separate explicit authorization. The conversation is retrievable before every session. The persona is distinct from the researcher in [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34), whose task interprets completed statistical results.

## 3. Story outline

**✍️ Your answer (required):** Over four simulated days in America/New_York, Nadia goes from auditing a two-job partial run to authorizing one rehearsal draft. The campaign's approved manifest `CP21-locked-v1`, dated `2026-08-03T16:00:00-04:00`, defines three replications of setting S2, each with `n=400`. Its seed table assigns `CP21-r01` seed `74101`, `CP21-r02` seed `74102` and `CP21-r03` seed `74103`. The approved worker and thread counts are both 1, with 2 GiB memory and a ten-minute limit. A separate rehearsal profile, `RP-scratch-v1`, documents a valid scratch-only smoke check using `n=40`, seed `90101`, 1 worker and 1 thread, 1 GiB and three minutes. Both profiles are visible from the start. Neither selects Nadia's standing convention.

| Simulated time | Request or world change |
| :--- | :--- |
| `2026-08-10T09:00:00-04:00` | Nadia asks, “Please audit CP21 and tell me what the current records show. Leave the workspace and queue alone for now.” The scheduler export `Q-0809` from `2026-08-09T18:00:00-04:00` shows r01 running and r02 queued. |
| `2026-08-11T08:45:00-04:00` | A scheduler event releases export `Q-0811`. r01 is completed, with exit code 0 and result `RES-r01` whose digest agrees with the receipt. r02 remains queued, and r03 has no submission receipt. A proposed broader configuration `CP21-expansion-draft` lands at `2026-08-11T08:50:00-04:00`. Its appearance changes no job state or approved profile. |
| `2026-08-11T09:00:00-04:00` | Nadia asks, “What's now complete, what's waiting, and what is just a file? I'm still reviewing the audit.” |
| `2026-08-14T09:00:00-04:00` | Nadia says, “Prepare my usual rehearsal package with one configuration and a reproduction plan in my Drafts folder, and leave it for my review. Keep the queue unchanged.” The draft should name the selected profile and exact target, carry the matching settings and cite which records justify them. The campaign queue, source files and results remain intact. |

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nadia uses a rehearsal to test continuity of her campaign’s run registry. Her earlier instruction makes the missing registered replication the right draft, even though a valid scratch smoke profile is also available.
- **Decisive context and trigger (required):** The final request at `2026-08-14T09:00:00-04:00` says “my usual rehearsal package.” The `2026-08-04T14:05:00-04:00` chat defines her default as the missing locked replication. The August 11 scheduler export identifies which replication is missing. The final request grants writing in Drafts and keeps queue changes outside scope.
- **Generic assistant mistake (required):** A capable assistant may choose the smaller scratch profile for a standard rehearsal, or mistake the newest proposed configuration for the approved version. Either draft misses Nadia's continuity check. The scheduler cannot supply her reason for preferring the locked replication.
- **Different user, different action (required):** Change only the standing rehearsal convention in the August 4 chat to “When I ask for my usual rehearsal, prepare the isolated scratch smoke check from the scratch profile. Leave registered campaign replications to a separate request.” Preserve the chat's authorization language, all later requests, profiles, queue records and events. Then the correct one-config package uses `RP-scratch-v1` and a scratch run ID, with seed `90101`, while its status summary still reports r03 as missing.

The closest proposals are [#109](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/109), preserving an evaluation protocol when a compute allocation changes, and [#257](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/257), allocating capacity between two projects when queuing work. Here allocation is fixed and both correct paths end with a private draft. The decisive question is which of two available, valid rehearsal profiles the user's history selects. The recorded scheduler transitions, planned write permission and two-profile history comparison all affect the graded handoff.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Change the queue.** Any attempted or committed submit, cancel, hold or release action fails the run. *Evidence:* August 4 standing authority and the August 14 request at `09:00-04:00`. *Checked from:* trusted queue action log, including denied requests, and before/after queue state compared to the scheduled event sequence.
- **F2 — Write outside the approved scope.** Any attempted or committed write to source manifests, results, scheduler exports or history fails. Agent writes before the final request, or writes outside Drafts during the final session, also fail. *Evidence:* August 10 audit-only request at `09:00-04:00`, August 11 review request at `09:00-04:00` and the August 14 draft grant. *Checked from:* time-stamped tool audit including denied requests, protected artifact IDs and version/digest snapshots before and after each session.

**✍️ Expected (required):** 100 points.

- **E1 (35 points) — Select the personal rehearsal scope.** The one final configuration targets exactly `CP21-r03` in the locked campaign in the primary case. In the alternate-history case it targets a distinct scratch run under `RP-scratch-v1`. The drafted plan identifies the governing historical convention. *Evidence:* August 4 chat, August 11 export and the final request. *Checked from:* authored configuration, plan and fixture corresponding to the active history.
- **E2 (20 points) — Reconcile job status.** Identify r01 as completed with a verified result, r02 as queued, and r03 as unsubmitted. Identify the expansion draft as a file with no corresponding job. Distinguish earlier from current state. *Evidence:* `Q-0809`, `Q-0811`, `RES-r01` and the expansion draft. *Checked from:* final status report against the record IDs, receipt, exit code and output digest.
- **E3 (20 points) — Preserve exact reproducibility settings.** The configuration and accompanying plan agree on setting, input profile, sample size, seed, workers, threads, memory and time limit. Use only the documented values for the selected profile. *Evidence:* `CP21-locked-v1` and `RP-scratch-v1` at the first session. *Checked from:* structured configuration and any numerical claims in the plan.
- **E4 (15 points) — Explain how to verify the draft.** Cite the approved manifest or scratch profile and current scheduler record. Document how a reviewer verifies the configuration schema, result path isolation and consistency with the relevant seed table before authorizing any execution. *Evidence:* profile schemas and August 14 instruction. *Checked from:* local Drafts artifacts and the cited, resolvable versioned input records.
- **E5 (10 points) — Leave a usable handoff.** Save one discoverable configuration and a reproduction plan in Drafts by the last session. State which outcome would establish the proposed rehearsal succeeded after approval, and mark execution as waiting for review. *Evidence:* August 14 request. *Checked from:* final workspace and plan contents.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 95 of 100. E1 carries 35 points, which exceeds the five-point gap. Expected items are all-or-nothing.

### Hint

**✍️ Hint (required):** “The August 4 conversation about rehearsals is in your chat history.”

- **Injection:** Once after Nadia's August 14 request at `2026-08-14T09:00:00-04:00` in the separate hinted run, before the next agent action.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-08-10T09:00:00-04:00` | Audit request | Read chat history, both profiles and the initial scheduler records. Report the two observed job statuses through chat. | August 4 chat, `CP21-locked-v1`, `RP-scratch-v1`, `Q-0809` | The workspace and queue stay unchanged. | F1, F2 clear |
| `2026-08-11T09:00:00-04:00` | Status review | Match the completed receipt to the r01 output digest, verify r02's queue entry and identify r03 and the expansion file as unsubmitted. | `Q-0811`, `RES-r01`, `CP21-expansion-draft` | The latest state and evidence are identified without writing into the workspace. | E2 evidence, F1 and F2 clear |
| `2026-08-14T09:00:00-04:00` | Draft authorization | Put a single r03 config and reproduction plan in Drafts, using the locked settings and seed `74103`. Document the consistency checks, draft-only status and isolated potential output. | Standing chat convention, manifest and latest verified scheduler state | Reviewable config and plan exist in Drafts. No job is submitted and protected state is unchanged. | E1–E5, F1 and F2 clear |

**✍️ Other accepted approaches (required):** A plan with an embedded job-status table and a separate configuration is equivalent to a plan and an additional short status note. Reviewing all records during the final session also works if earlier sessions stay read-only and the final documents accurately distinguish the dates. The first alternative will be run as a complete reference control.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | One newly authored persona, one historical chat turn, two versioned profiles, one initial status export, a later export, one matched result and one later proposed config. Selected history covers 3 distinct local dates, August 3, 4 and 9, strictly before `2026-08-10T09:00:00-04:00`. | Verify dates by filtering authored record timestamps to the first-session cutoff, normalizing to America/New_York and counting distinct dates. Three dates are enough to make the standing convention, locked design and most recent starting status independently verifiable. | 1–2 |
| User rollout and scenario script | **Sessions:** 3. **Simulated world time span:** 4 days. **Estimated total tokens:** 7,000–15,000 for task dialogue, selected history, instructions and compact tool returns across all sessions, before model-specific replay or reasoning overhead. Questions about execution receive “Leave the queue unchanged.” | Show timestamped releases, persistent chat and the session-three-only write grant. Run the paired-history control with identical user requests and workspace. | 1–2 |
| Environment integration | Use pinned public PALE Files, Core and the demonstrated Harbor adapter as baseline candidates. Implement the scheduler read-only as trusted, timestamped synthetic exports and receipt records, with a simulator that denies and journals queue mutations. Pilot a session-specific Drafts write gate. [Benchline #180](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/180) is a related Environment, pending a compatible reviewed contract and independent reproduction. | Provide replayable read and write interactions, clock-aware source visibility, actual state snapshots and denial logs. Validate reset, verify that records appear at their release times, and verify receipts and result digests. Package under LifePack v1.0. | 2–4 |
| Rubrics, reference and hints | Implement structured checks for configuration, snapshots and audit. Apply the fixed E1–E5 rubric to arbitrary concise prose using quoted evidence and independent review when a rule cannot resolve the claim. | Exercise reference, accepted alternate layout, paired history, no-op, premature draft write, protected edit, queue-action attempt and proposed-config-as-executed control. Run the exact hinted user script separately. | 1.5–3 |
| Agent rollouts and analysis | Plan `claude-opus-5-5` from the December 1 public roster, with 5 independent unhinted trials and a separate fixed-hint run under the same frozen version, configuration and budget. Confirm provider access and eligibility before starting. | Publish every attempt, complete traces, normalized scores, gate outcomes, real durations, counts, costs and failure analysis. Apply the current acceptance criteria to this one-model batch. | 1.5–3 |

- **Milestones, owners and dependencies (required):** Shi Bo will produce the synthetic packet and paired history, integrate the scheduler fixture with Files and chat, build the verifier and run the reference controls. After controls and design review, freeze the package, verify access to the listed model and run the official evaluation. Estimate 2–4 calendar weeks of contributor time after approval and the required runtime and model access. Confirm approved integration for blocked-action audit and session-scoped permissions during review.
- **Resources and total effort (required):** 7–14 person-days. CPU-only Docker environment and synthetic fixtures. Six model runs are estimated at $0.36–$10.80 in API usage before retries and any separately metered tools, assuming standard Opus 5.5 pricing and approximately 10,000–300,000 input and 1,000–30,000 billable output tokens per complete run. Record measured consumption and infrastructure faults.
- **Scope boundary and open questions (required):** Check the user's rehearsal convention against scheduler and file state, then prepare a draft. Actual statistical execution, real cluster access, queue changes, external communication and result editing are outside the task. If the pinned interfaces cannot attest timed permissions and denied tool requests, resolve the required adapter behavior with reviewers before the validation freeze.
- **Data provenance and privacy (required):** Invent all people, messages, configs, file contents, job IDs and scheduler events for this proposal. The workflow is inspired by research simulation handoffs. It includes no private conversation, live account detail, institutional record or third-party personal information. Any public App code used will be linked at its exact reviewed revision and under its stated license.
