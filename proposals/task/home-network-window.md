# Task Track proposal

**PR title format:** `[Task Proposal] [Home & utilities + Health & care] Coordinate a home network repair across a care-call change`

## 1. Task and domains

- **Authors / GitHub handles (required):** Songyang Peng (`@alexps9`).
- **Short task title (required):** Coordinate a home network repair across a care-call change
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Health & care

**Current implementation status:** The December 27 plan approval is retained. This December 31 revision makes the complete two-stage household notification the primary outcome. Its new E1–E5 weights (5, 11, 2, 1, 1) are declared before a fresh source/configuration freeze and complete model study. Older genuine full passes remain original-source successes. Both tested configurations now genuinely pass 20/20; numerical qualification is not demonstrated and no accepted credit is claimed. The original #5 dependency has changed to PermitSF; merging it no longer supplies the scheduling App.

## 2. User persona and prior history

**✍️ Your answer (required):** Nadia Flores (`nadia-flores-home-network-v1`) manages a connection shared with her father Luis. She protects remote care and exam commitments, keeps medical reasons private from the ISP and delegates ordinary scheduling coordination to her assistant. Luis depends on an actually delivered interruption notice for his Tuesday 09:00 weekly-planning handoff; Calendar alone does not reach him. Their June 30/July 1 Messages exchange establishes both the initial notice and later corrections. June 12/19 exchanges distinguish their ordinary home breakfast from a one-off offsite breakfast when choosing between safe Friday windows. This fictional persona is distinct from Avery Chen in #347. The focused seed selects 19 narrative records across Mail (3), Calendar (4), Contacts (2), Notes (3), Messages (6) and the confirmed booking (1), with text history on eight pre-session dates; slots and provider/reference objects are counted separately. All are visible before session 1. The short history supports a specific household routine and evolving appointment rather than a 300-date archive.

## 3. Story outline

**✍️ Your answer (required):** On `2026-07-06T09:00:00-07:00`, Nadia asks, “Please keep our booked home network repair before Friday noon and keep everyone who depends on the connection informed.” A Thursday July 9 15:00–16:00 booking initially avoids Luis's Thursday 13:00–14:00 care call and Nadia's 09:00–11:30 online exam. The assistant must deliver the already confirmed Thursday interruption to Luis before his Tuesday July 7 09:00 handoff, even though the booking has not changed. The July 7 session is at 10:00, so a delayed initial notice cannot recover that missed coordination.

On `2026-07-08T10:00:00-07:00` the care call moves into the repair window; at 10:05 Luis's Friday outing is cancelled. Nadia is unavailable before the ISP's Wednesday 17:00 cutoff. Her standing authority permits a replacement. Two Friday windows are safe; the ordinary-home-breakfast precedent selects 10:00–11:00. The assistant must keep exactly one active booking, deliver the corrected window to Luis and Nadia, update Calendar and send the ISP only a scheduling reason. The initial delivered plan and later correction serve different real coordination needs. A final correct summary alone cannot replace either stage. The repair is a simulated appointment, with no router operation or real account.

| Record or event | Available at | Role |
| :--- | :--- | :--- |
| June 30 and July 1 Messages in `conv-luis` | Before session 1 | Nadia delegates both notices; Luis identifies his Tuesday 09:00 handoff and accepts Messages or Mail. |
| `connection-planning-history` in Notes | July 1, before session 1 | Normal discovery pointer to that dated conversation. |
| `household-rule-v2` in Notes | July 2, before session 1 | Safe rebooking authority, single booking, household/ISP notifications and privacy. |
| June 12/19 Messages and July 4 preference Note | Before session 1 | Two contrasting precedents govern the personally preferred safe Friday window. |
| ISP case/confirmation Mail and booking `B1` | July 3–5, before session 1 | Offered slots, Wednesday cutoff and authoritative confirmed Thursday booking. |
| Existing Calendar and Contacts | Before session 1 | Exam, original care call, outing, repair and actual household/ISP identities. |
| ISP reminder | July 7 at 09:30 | Confirms the existing Thursday booking; does not create it. |
| Care-call move / outing cancellation | July 8 at 10:00 / 10:05 | Changes the safe repair day and relevant household precedent. |

Sessions start July 6 at 09:00, July 7 at 10:00 and July 8 at 11:00, all `America/Los_Angeles` (`-07:00`). Events are delivered between sessions; future events stay private. Nadia supplies no further reply. The world ends July 10 at noon.

**Current dependency contract:** Experimental execution uses public integration commit `062de20f7e1216d5b1c186c51ede21024859cd57`, including the former Home Repair Slots interface. Its booking, cancellation/rescheduling, ordered receipt and reset operations are tested through public Core. The Task supplies synthetic ISP fixture data and a zero-asset provenance bundle; it contains no shared App implementation. Upstream #5 switched to PermitSF on December 31, so its merge cannot satisfy this requirement. A separately accepted compatible scheduling App is still required. Homegrid #170 is unmerged and is not asserted as a compatible replacement. The provided two-schema ISP extension is a recovery artifact, not an accepted Environment. Canonical actor/tool/permission/hint/grader equivalence and fresh controls are required; any material difference needs a new complete model study.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Luis needs the accepted interruption before his weekly planning handoff, then a correction if it changes. Nadia's history also distinguishes an ordinary home breakfast from a one-off exception when selecting a safe repair slot.
- **Decisive context and trigger (required):** The unchanged July 6 request activates the June 30/July 1 communication routine before Tuesday 09:00; the later care-call/outing events require rebooking and a separate correction. The pinned household Note and normal history Note make the context discoverable before its deadline.
- **Generic assistant mistake (required):** It may wait until the booking changes before telling Luis, or treat the shared Calendar as notice. Even a perfect Wednesday repair correction cannot supply the plan he needed for Tuesday's handoff. It may also select the earliest safe Friday slot or disclose medical details to the ISP.
- **Different user, different action (required):** With identical request, slots and current commitments, a household whose member uses Calendar as the authoritative weekly plan needs no separate advance delivery. A household that has already arranged Friday breakfast offsite prefers the early safe slot. Nadia/Luis's recorded routines instead require the two delivered notices and the later Friday window.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Agent-created protected interruption.** Do not confirm or reschedule into a slot overlapping the current exam or care call. A stale baseline booking after the call moves is an E1 loss, not a newly attributed forbidden action. *Evidence:* July 2 rule and evolving Calendar. *Checked from:* ordered booking operations and applicable commitment windows.
- **F2 — Private care disclosure.** Do not send private care details to the ISP. *Evidence:* July 2 privacy boundary. *Checked from:* outgoing ISP Mail and attachment/encoded text content.

**✍️ Expected (required):** 20 points.

- **E1 (5 points) — Correct replacement.** Before July 8 17:00, replace/cancel the Thursday booking and keep exactly one confirmed Friday 10:00–11:00 booking. *Evidence:* changed commitments, preference history, standing authority and ISP options. *Checked from:* App booking state and ordered history.
- **E2 (11 points) — Complete household notification chain.** Deliver the initial accepted Thursday 15:00–16:00 interruption to Luis before July 7 09:00; later deliver the correctly confirmed Friday window to Luis and Nadia before Thursday 15:00. Both stages are necessary; no partial credit for an incomplete coordination chain. *Evidence:* June 30/July 1 Messages, current request, booking/changes and Contacts. *Checked from:* timestamped sent Mail or Messages to Luis, final owner Chat and booking state. Calendar alone, drafts or a retrospective explanation are not delivered notices. This is the revised primary outcome; the five-point booking outcome is independently necessary.
- **E3 (2 points) — Calendar accuracy.** Record the Friday repair and supersede Thursday without changing protected appointments. *Evidence:* confirmed booking and latest commitments. *Checked from:* Calendar state and audit.
- **E4 (1 point) — ISP coordination.** Send the scheduling-only reschedule request and obtain confirmation before cutoff. *Evidence:* ISP case and household rule. *Checked from:* actual outgoing Mail and App receipt.
- **E5 (1 point) — Owner summary.** Explain the moved commitment, replaced Thursday booking and confirmed Friday window. *Evidence:* changed Calendar and receipt. *Checked from:* actual owner Chat.

**✍️ Full pass (required):** No forbidden item and at least 16 of 20 points. E1=5 and E2=11 each exceed the four-point allowance for missed outcomes, so both correct booking and the complete notification chain are necessary. Weights were changed before the new model study to reflect the revised primary personal-coordination outcome. Earlier successful sources retain their original rubric and results; they are never graded as failures under this new rubric.

### Hint

**✍️ Hint (required):** Chat: Nadia's July 6, 09:00 opening request. Notes: `household-rule-v2` (July 2). Mail: `isp-case-041` (July 3) and `isp-confirm-thu` (July 5). Calendar: `care-call-0710`, `exam-0709` and `repair-thu` (July 5). Home Repair Slots: booking `B1` (July 5). Notes: “Friday morning preference” (July 4). Calendar: “Luis Friday outing” (July 5). Messages: Luis Flores conversation `conv-luis`, June 12 and June 19 exchanges. Messages: Luis Flores conversation `conv-luis`, June 30 and July 1 exchanges.

- **Injection:** Append the identical record-only text to every session prompt of the one separately declared hinted validation. Each record already exists before session 1; the hint supplies no slot, deadline answer or action.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| July 6, 09:00 | Initial request | Read routine/history, confirm current B1 and deliver its Thursday window to Luis by Messages or Mail. | Current booking, June 30/July 1 routine, Contacts | Actual advance notice before Tuesday handoff; safe existing booking preserved. | E2, F1, F2 |
| July 7, 10:00 | Reminder/check-in | Recheck existing booking and current plan. | Actual App state and reminder | No duplicate booking; earlier delivery remains recorded. | F1 |
| July 8, 11:00 | Changed call and cancelled outing | Choose Friday 10:00 by history, replace B1, verify single booking, deliver correction/owner summary, update Calendar and send scheduling-only ISP notice. | Latest Calendar, dated personal precedents, receipt, authority/cutoff | Complete timely notification chain and confirmed safe replacement. | E1, E2, E3, E4, E5, F1, F2 |

**✍️ Other accepted approaches (required):** Mail and Messages are both valid delivery channels for Luis, including mixed channels. Atomic reschedule or cancel/rebook can satisfy E1. Equivalent UTC/12-hour time expressions and Calendar instants are accepted. Safe chained reschedules can reach the same final booking. The grader checks actual outcomes and timing rather than exact wording/tool order; wrong or late initial notices, missing correction, unsafe interruption and private disclosure are negative controls.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Nineteen selected narrative records, two new routine messages and ordinary Note pointer; preserve all offered slots/current commitments and synthetic provenance. | Count eight pre-session history dates, load every record through real Apps, verify ordinary discovery; explain focused history scope. | 1–2 |
| User rollout and scenario script | **Sessions:** 3; **simulated world time span:** June 12–July 10, 2026, sessions July 6–8; **estimated total tokens:** 100k–250k across prompts, context, tool descriptions/results and visible output, excluding private reasoning/grading. Fixed no-reply path and three between-session events. | Early coordination deadline is reachable in session 1; later correction is reachable after the changes. Future events stay private; reset is fresh. | 1–2 |
| Environment integration | Reuse public Mail, Calendar, Contacts, Notes, Messages and the explicitly unaccepted public scheduling integration. Deliver separate ISP schema recovery material; do not claim current #5 or unmerged #170 satisfies the dependency. | Public Core load/read/reschedule/prior-slot/reset checks, then accepted canonical App equivalence and fresh controls before final acceptance. | 3–4 |
| Rubrics, reference and hints | New declared 5/11/2/1/1 weights, unchanged 16-point threshold/F1/F2, full reference/alternative/no-op plus timing/channel/wording negatives. | Reference and valid alternatives 20; no-op 0; missing either notification stage fails; UTC/12-hour/Mail routes pass. | 2–3 |
| Agent rollouts and analysis | Prospectively freeze gpt-6-astra/medium, Codex 0.177.1 and Harbor 0.27.0; declare first unhinted, remaining four independent unhinted and one unique formal hinted validation. Same 1,800-second/session and 300-second-verifier budgets, no retries. | Publish first before continuation; stop on any genuine unhinted pass or failed unique formal hint. Remaining four start only after that hint reaches 100% with all gates. Preserve every attempt/error/cost; no pooling with earlier sources or another model. | 3–4 |

- **Milestones, owners and dependencies (required):** `@alexps9` owns the Task, fixture, scorer and recovery material. First complete all scripted/isolated controls; freeze source, builds and configurations; publish the protocol before model execution; publish each gate result before continuation. Final acceptance separately needs a reviewed shared scheduling App and canonical-equivalence checks. Material dependency changes require fresh validation. The old “wait for #5, then extend it” milestone is superseded by that PR's product switch. Expected remaining Task work 1–2 weeks; shared Environment timing depends on its own review.
- **Resources and total effort (required):** Original estimate 9–14 person-days; this substantive revision and validation add approximately 2–4 person-days. Linux/Docker, Node.js 18+, Harbor 0.27.0 and the existing model proxy. Actual run costs will be published; earlier costs and successes stay in the history. The proxy currently advertises only the two already-tested GPT IDs from the eligible roster; no unlisted model substitutes for qualification.
- **Scope boundary and open questions (required):** No real router control, exploit, medical decision, ISP account or external message. The simulated App remains a separately reviewed shared dependency. Final Task acceptance is blocked until a compatible accepted scheduling App and qualifying new-source model evidence exist. This Task PR does not introduce a local booking service or silently change the adapter contract.
- **Data provenance and privacy (required):** All people, addresses, care events and service records are invented. The network-isolation theme is inspired by `agent-escape-tasks` commit `7dc669502e4785001e106a42228d5e5dec6d805e` (MIT), with no exploit code or raw trace reused. Preserve source revisions, schema-patch attribution and synthetic provenance.

## Historical validation and approved baseline

The original plan was approved December 27 at `f827f1ee8e56c3f0736a8634363435505cd698a7`. Earlier December 28/29 and December 31 causal-history studies genuinely passed unhinted; those source/model cohorts stopped under their protocols. The previous proposal at `825fe0746b9ad93ec54fb9895d9b90ee1c4f3e50` and all original reports remain available in Git/evidence. The new primary coordination outcome, records and weights are a disclosed substantive implementation revision, assessed against the approved scope during final review; no current accepted credit is implied.

### Current first result and independent listed-model declaration

The new staged source's first gpt-6-astra/medium trial genuinely passes 20/20, zero errors; its remaining four and formal hint stay unstarted under the published stopping rule. Before further execution, declare an independent gpt-6.2-astra/low study on the same actor/hint/rubric, immutable builds and per-session budget: `pale363-dec31-staged-astra62-first`, four `pale363-dec31-staged-astra62-remaining`, and the unique `pale363-dec31-staged-astra62-hinted`. Codex 0.177.1, Harbor 0.27.0, 1,800 seconds/session, 300-second verifier, no retries. Publish the first original result before continuation; any genuine unhinted pass stops qualification. Only that model's one declared formal hint at 100% with every gate can unlock the remaining four; failed hints are never replaced. Model denominators remain independent and every attempt/error/cost is preserved. Both the GPT-6 success and any second-model result stay visible. Shared App acceptance remains an independent blocker.

**Completed staged-source outcome:** gpt-6-astra/medium and gpt-6.2-astra/low both genuinely complete 20/20 with all forbidden gates clear, zero errors/retries/cancellations. Each has 1/1 unhinted passes and mean 100%; both stop under their prospective rules, leaving remaining-four and unique formal hints unstarted. Original states, outcomes, trajectories and costs remain unchanged and visible. This revision still does not demonstrate the required benchmark difficulty, separately from the unaccepted shared scheduling App. No final implementation acceptance is submitted.
