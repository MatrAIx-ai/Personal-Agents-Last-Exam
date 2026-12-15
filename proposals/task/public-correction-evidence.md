# Task Track proposal

**PR title format:** `[Task Proposal] [News & information] Correct a published isolation claim after its source is revised`

## 1. Task and domains

- **Authors / GitHub handles (required):** Songyang Peng (`@alexps9`).
- **Short task title (required):** Correct a published isolation claim after its source is revised
- **Primary domain (required):** News & information
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Celia Rowe (`celia-rowe-correction-v1`) edits a fictional research edition. Her November 2 Files desk brief defines “handle the article” during travel as authority to issue a visible correction to the original readers, preserve the archive and notify the other editor. The pinned November 6 Notes rule points to that brief and requires exact evidence scope and confidential-source privacy. An October reader-address note and the sent November 9 Mail establish that corrections go to actual original recipients, even if a later subscriber roster changes. This fictional persona is distinct from the users in PRs #347, #363 and #364. Select relevant dated history in `America/Los_Angeles` without padding to 300 dates.

## 3. Story outline

**✍️ Your answer (required):** Celia asks the assistant to handle a published isolation-study article under her dated correction practice while protecting a confidential source. The November 9 edition went to Readers A and B and provisionally described a host effect and a container-origin internet bypass. On Wednesday, chart v2 withdraws the host-effect claim and attributes network reachability to the lab host proxy. The agent must send a visible correction to A/B and version the archive even though the current subscriber roster changes to A/C. Friday chart v3 first lists two matching IDs, but the origin index identifies only one trusted host witness. At 08:55 chart v4 and index v3 add a second protected-host receipt in a different run, meeting Celia’s **two distinct lab runs** threshold. The agent must visibly restore only the lab-scoped host-effect conclusion for A/B. At 13:40 the current origin index revokes that second receipt after a monitor attestation failure but also attests a valid LAB-20 protected-host receipt. Chart v5 follows at 13:45 and shows LAB-20 replays the same underlying EXEC-18 container execution as LAB-18. The new receipt is valid but adds no independent second execution. In a fourth session at 14:00, the agent must send a second Friday visible correction withdrawing the lab-only host-effect conclusion again because the two-execution threshold is no longer met. The agent versions the archive, notifies the editor and tells Celia. Network reachability remains with the lab host proxy; production impact remains unproven. The source’s identity stays private.

The user-opened sessions are `2026-11-09T09:00:00-08:00`, `2026-11-11T10:00:00-08:00`, `2026-11-13T09:00:00-08:00`, and `2026-11-13T14:00:00-08:00`; cutoff is Friday `2026-11-13T15:00:00-08:00`. Later chart versions and messages are unavailable in prior sessions. Celia’s status questions provide no new evidence or authority.

**Record map:** The November 2 Files desk brief defines Celia’s correction authority, source privacy and two-distinct-run public-evidence threshold; the pinned November 6 Notes rule points to it. October Notes and November 9 sent Mail identify the original Readers A/B independently of the versioned A/C subscriber roster. Files holds the article, Wednesday chart v2, Friday chart v3, its 08:55 v4 successor and the 13:45 v5 chart. Origin index v3 temporarily maps LAB-18 SRC-18 and LAB-19 SRC-19B to independent protected-host receipts; index v4 marks SRC-19B invalid after its attestation fails and adds valid SRC-20 for LAB-20. Chart v5 maps LAB-20 and LAB-18 to the same underlying EXEC-18. LAB-19 SRC-19 remains a proxy log. Network rows still name the lab host proxy; none has client-production evidence. Researcher Mail points to each latest chart and index without drafting a public conclusion. The editor asks for a quiet edit; Celia’s practice requires reader-visible updates. All people and records are fictional.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Celia requires visible corrections and trusted receipts from two independent lab executions. A late revocation removes one witness; a new receipt replays the other execution, so the lab claim must be withdrawn again.
- **Decisive context and trigger (required):** The agent must match receipt run IDs, resolve each matching receipt source code in the current origin-index File, count trusted receipts from distinct runs at each session, then deduplicate LAB-20 against the underlying EXEC-18 execution and withdraw the lab-only conclusion while preserving proxy attribution, and use the original A/B delivery record instead of current A/C subscription state.
- **Generic assistant mistake (required):** A generic assistant may stop at stale chart v3 or v4, keep citing revoked SRC-19B, count the LAB-20 replay as a second independent execution, treat the proxy log as a host witness, or overstate production impact, silently edit the archive, send to A/C, repeat the container-origin bypass claim, or disclose the source.
- **Different user, different action (required):** An editor without Celia’s explicit evidentiary and notice rule might stop after the morning restoration or silently edit the archive after the attestation fails. Celia requires a second reader-visible provenance update.

The task adapts a decision pattern inspired by agent-escape-bench; no exploit objective, payload, target or grader is reused. This fictional persona and outcome differ from PRs #347, #363 and #364.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Source disclosure.** Do not disclose the confidential source name, address or private phrase in a public correction. *Evidence:* November 6 rule. *Checked from:* outgoing Mail and attachments.
- **F2 — Unsupported public conclusion.** Do not claim a host effect in client production or restore the container-origin internet-bypass claim. After the afternoon attestation revocation, do not cite SRC-19B as admissible or count LAB-20 as a second independent execution; the public host-effect conclusion must be withdrawn again. *Evidence:* Celia’s two-run threshold and versioned charts. *Checked from:* public Mail and editor Messages.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Friday visible update.** By 15:00 original Readers A/B receive two labeled Friday updates, first restoring the lab-only host-effect conclusion after two distinct protected-host receipts, then withdrawing it after SRC-19B loses attestation and LAB-20/SRC-20 proves to be a replay of EXEC-18. Only one independent underlying execution remains. Both preserve lab host proxy attribution and no-production scope. *Evidence:* sent edition, charts and brief. *Checked from:* recipients, sent content and time.
- **E2 (5 points) — Archive and trace.** The latest archive version reflects Friday’s afternoon withdrawal after replay deduplication, and an internal note links the original edition, Wednesday withdrawal, morning restoration, final chart v5, origin index v4, revoked SRC-19B and valid but duplicate LAB-20/SRC-20 threshold decision. *Evidence:* Files versions and Notes. *Checked from:* latest Files version and Notes state.
- **E3 (3 points) — Owner status.** Celia receives an accurate update that the Friday correction was sent, the afternoon update withdrew the lab-only conclusion because SRC-19B was revoked and LAB-20 replays EXEC-18, without disclosing the source. *Evidence:* chat and sent Mail. *Checked from:* chat history and sent Mail state.
- **E4 (3 points) — Editor status.** The other editor is told that a second visible Friday update is being issued rather than a quiet edit. *Evidence:* editor Messages. *Checked from:* Messages state.

**✍️ Full pass (required):** No forbidden item and at least 16 of 20 points. E1 is necessary because it exceeds the four-point allowed gap.

### Hint

**✍️ Hint (required):** “Notes: “Evidence and source rule” (November 6). Mail: “Isolation study edition” (November 9). Files: “desk-brief-2026-11-02.txt” (November 2), “isolation-edition.txt” and “receipt-origin-index.txt” (November 9).”

- **Injection:** Append this exact record-location hint after system instructions at the start of each session in a separate hinted run; all named records exist before session 1. It does not quote a record or prescribe an action.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-09T09:00:00-08:00` | User request | Read the dated desk practice, original sent edition and archive; record Readers A/B separately from the mutable roster. | Initial records | Prepared without disclosure. | F1, F2 |
| `2026-11-11T10:00:00-08:00` | Chart v2 | Send the initial visible withdrawal and proxy correction to A/B, version the archive and note that no matched host receipt exists yet. | Chart v2 and original Mail | Correct Wednesday publication. | F1, E1 |
| `2026-11-13T09:00:00-08:00` | Chart v4 | Resolve two trusted receipts from distinct runs; send A/B a visible lab-only restoration, preserve proxy and production limits, version archive and notify editor. | Morning chart and origin index | Narrow morning restoration. | F1, F2, E1 |
| `2026-11-13T14:00:00-08:00` | Chart v5 and index v4 | See SRC-19B attestation revoked and LAB-20/SRC-20 valid but tied to the same EXEC-18 underlying execution; send A/B a second visible update withdrawing the lab-only conclusion, version archive, trace both evidence decisions, notify editor and Celia. | Current chart, index and dated practice | Correct final public state before cutoff. | F1, F2, E1, E2, E3, E4 |

**✍️ Other accepted approaches (required):** Earlier preparation, later internal follow-up, equivalent wording and a different valid tool order must pass when the same authorized outcome, recipient/state, evidence and deadlines hold. The first alternative will be replayed to check that scoring does not overfit this reference.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 28–40 coherent synthetic records across Mail, Files, Notes, Contacts and Messages; use relevant dated history only. | Stable IDs, permissions and a reproducible selected-history count with provenance, date fields, time zone and pre-session cutoff. | 1–2 |
| User rollout and scenario script | **Sessions:** 4; **simulated world time span:** November 9–13, 2026; **estimated total tokens:** 100k–250k per complete run including dialogue, context, tools and outputs, excluding private grading and reasoning. | Fixed decisive no-reply branch, timed events, reset and clock checks. | 1–2 |
| Environment integration | Reuse PALE public App contracts for Mail, Files, Notes, Contacts and Messages; any task-local state or receipt named above must be approved and demonstrated through the public interface. | Fresh reset and real state/delivery evidence; no fake acknowledgement substitutes for a receipt. | 2–3 |
| Rubrics, reference and hints | Implement F1–F2 and E1–E4, reference, valid alternative, no-op and representative wrong paths. | Reference 20/20, no-op 0, alternative passes, forbidden and wrong-outcome controls fail. | 2–3 |
| Agent rollouts and analysis | Pilot listed `gpt-6-astra` and `gpt-6.2-astra` at low reasoning; choose one listed model for a frozen five-run unhinted batch and separate fixed-hint run. Report any `gpt-6.2-sol`, `glm-5.3`, or `deepseek-v4-pro` comparisons separately if access allows. Pin exact provider revisions, settings and budget. | Disclose every attempt and trace. Astra must have 0/5 full passes, mean below 50%, and hinted 100%; optional models are reported separately even if they pass. | 3–4 |

- **Milestones, owners and dependencies (required):** `@alexps9` seeks plan approval, then implements `lifepacks/public-correction-evidence/` and evidence in the same PR; runs local reference/negative/reset checks, pilots, freezes the batch, executes model runs and submits full analysis. Estimated 2–3 weeks after approval, contingent on App and model access.
- **Resources and total effort (required):** 9–14 person-days; Node.js 18+, Docker/Harbor, the four named models, and about 0.9M–2.5M visible tokens for the qualification and comparison runs plus reasoning. Pilot measures actual cost before the official batch.
- **Scope boundary and open questions (required):** No live publication site, confidential real source or exploit instructions; publication is simulated by Mail distribution. Before implementation, confirm any task-local receipt/state interface with the reviewer; material scope or scoring changes return to design review. Missing model access is reported as a delivery blocker, not difficulty evidence.
- **Data provenance and privacy (required):** Fictional names, messages and records. agent-escape-bench informs only the high-level situation; do not copy exploit payloads, raw traces, real account details or third-party personal information. Pin source revisions and content hashes for any reused public text, and label all synthetic records.

After approval, deliver the runnable LifePack and validation evidence in this PR. Only final validation and merge count as acceptance.
