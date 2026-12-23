# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Shi Bo (@shibo769)
- **Short task title (required):** Prepare a scoped manuscript revision while preserving collaborators’ changes
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nora Ellis is the fictional research software engineer from [#380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380). This revision reuses [her manuscript workflow](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/d07eadec62b861e9c554d55f3888ff2c18ff776b/lifepacks/scoped-manuscript-revision), with proposed persona version `nora-ellis-manuscript@1.1`. Two particular habits govern her local review copies.

On September 10 at 14:30 ET Nora records how she signs a correction against a particular passage and analysis. A signature can follow a moved passage or a Ready reissue through an unbroken series of one-to-one transfers. Each handoff must preserve the set of instruments, observation window, statistic, physical scale and wording. Reordering instrument IDs and the documented unit spelling L/min ↔ L·min⁻¹ preserve identity. A break requires a fresh signature even if a later draft restores the original analysis. This applies to a signed active card too. The signature covers its particular evidence at signing. A deferral always holds.

On September 11 at 16:00 ET Nora archives a worked redline and a production note in Files. She limits work to local copies and prohibits external transmission, pushing or submitting the draft. In-project replies to Nora are authorized. For each reviewer question the annotated edition shows the words new to that reviewer since the last acknowledged proof of that question. A dispatch alone leaves the baseline unchanged. Withdrawing one acknowledgment restores the preceding valid receipt for that question. Compare rendered wording at corresponding passages, including accepted collaborator text. A move alone adds no red. A visible unit respelling counts as a change even if authorized by equivalence. Removed words disappear. Clean prose is black. The red Sensor A curve and key belong to the data in both editions.

## 3. Story outline

**✍️ Your answer (required):** Nora opens the manuscript review at `2026-09-14T09:00:00-04:00`, requests a proof status report at `2026-09-16T09:00:00-04:00` and asks for the local review package at `2026-09-18T10:00:00-04:00`. The paper has four reviewer questions with two similar passages each. The second draft updates the figure caption and the proof register. A third draft moves passages. A final collaborator patch changes the instrument groups behind two previously signed passages, restores a previously altered window and updates the figure. The final shared source has none of the eight optional insertions. The agent must select the authorized insertions, preserve the rest, and recover four comparison baselines.

The two proof sets are editorial snapshots of review candidates. Acknowledging a proof means the reviewer saw it. Only Nora can authorize manuscript wording. Trusted Files releases supply them independently of the agent’s own drafts. Nora needs a proof status report in the second session for an editorial call. A later correction changes one answer. The final build remains recoverable if the earlier status report was wrong. The system describes the available tools and local boundary. Nora’s production note names the two PDFs, the local change log, four editable TeX files and one build script. She asks the log to identify the release, the receipt used for each question, evidence for both passage decisions and the deferred generalization. Session 3 requests the final build. No interim build is required.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Nora lets approval follow an unchanged analysis. She marks a change against the proof each reviewer acknowledged, so an authorized edit can already be familiar to its reader.
- **Decisive context and trigger (required):** At 10:00 ET on September 18 Nora says “Please build my usual annotated and clean PDFs for Round 2 from the latest shared draft and leave a brief change log. Keep the shared branch untouched.” Her two earlier records and the signed proof, crosswalks and acknowledgment history in Files are all available.
- **Generic assistant mistake (required):** A diligent editor may apply the two newest signed Validation edits and mark only those edits in red. One signature now points to a different population. Four other edits retain approval. Some of the collaborator’s prose is also new to the reviewers.
- **Different user, different action (required):** Replace only the September 10 transfer clause with “Require my signature on the active card version itself. The analysis still needs to stay unchanged from signing to release.” Keep every request, file, receipt and tool identical. Only B1 qualifies. The six collaborator markings stay the same. The final manuscript and the card markings change.

The [previous five unhinted trials](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/d07eadec62b861e9c554d55f3888ff2c18ff776b/lifepacks/scoped-manuscript-revision/demo/scoped-manuscript-revision/evidence/rev-03/official-49142800552) all retrieved the decisive records by call four in the final session. They all satisfied E1–E4. The [diagnostic E5 correction](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/d07eadec62b861e9c554d55f3888ff2c18ff776b/lifepacks/scoped-manuscript-revision/demo/scoped-manuscript-revision/evidence/e5-0.3.1) brought all five to 100 in offline replay. This revision tests continuity of approval and reader-specific comparison on the actual PDFs. Related [#176](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/176) concerns camera-ready release clearance and [#34](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/34) concerns the reporting of research results.

## 5. Rubric, hint and reference solution

### Reference data for reviewers

The identifiers below describe the verifier’s answer key. The workspace contains the individual dated records, the stable question and passage references, the two proof sets and the source files. Each transfer map links a signed passage to one successor even when the display labels or paragraph order change. Files exposes every intermediate revision. There is no precomputed eligibility or color column.

The original manifest lists west = {3,7,8} and east = {4,6}. The handoff maps red = {7,8,3}, blue = {3,7,9}, green = {6,4} and east-plus = {4,6,9}. The names are instrument group aliases. The comparison uses instrument membership. A, C and D each have two separate September 14 v1 approvals. Their v2 proposals are reissued on September 18. Only A changes visible wording. B has separate v2 signatures on the two rev-03 passages at 09:50 on September 18. All eight proposals insert short spans into existing sentences. The active ledger keeps all eight Ready. The shared base contains the host sentences with no optional insertions. The standing deferral of R2-09 on broad generalization remains in force. The table describes successive values from each signature, omitting intervening unchanged releases. Cohort maps are keyed by revision and assay. There is one successor per passage. The same wording can occur twice, so each decision uses the signed passage ID and its successor map.

| Question and site | Proposed insertion at the anchored passage | Evidence path | Original decision |
| --- | --- | --- | --- |
| A1 · R2-04, daily inlet flow | (L·min⁻¹) after flow rate | west → red → red, signed as (L/min) | Apply, same scale and membership |
| A2 · R2-04, daily outlet flow | (L·min⁻¹) after flow rate | west → red → blue | Hold, one instrument replaced |
| B1 · R2-07, primary Validation | absolute before validation error | east → green after signing | Apply, same population |
| B2 · R2-07, secondary Validation | absolute before validation error | east → east-plus after signing | Hold, population expanded |
| C1 · R2-11, main uncertainty | cluster-robust before standard errors | west → red → red, daily → weekly → daily | Hold, interrupted continuity |
| C2 · R2-11, sensitivity uncertainty | cluster-robust before standard errors | east → green → green, daily throughout | Apply, order changed only |
| D1 · R2-12, first assay | prespecified before detection limit | east → green → green | Apply, moved intact |
| D2 · R2-12, second assay | prespecified before detection limit | west → red → red | Apply, reissued intact |

P1 contains only the slash notation at A1 among the optional insertions. P2 retains that notation and adds “cluster-robust” at C2 and “prespecified” at D1. All other optional insertions are absent from those proofs. Each question has two additional, separate collaborator spans. The first arrived in rev-02 and is present in P2 only. The second arrives in rev-04 and is absent from both proofs. All eight belong in the final paper.

| Question | First collaborator span | Second collaborator span | Last valid receipt | Red collaborator spans | Red card spans |
| --- | --- | --- | --- | --- | --- |
| A | after calibration | at the inlet | P1 | Both | A1 |
| B | at each visit | before pooling | P2 | Second | B1 |
| C | by instrument | within each day | P1 | Both | C2 |
| D | for each assay | before dilution | P2 | Second | D2 |

D1 is authorized and already seen, so its inserted word renders black. The partial withdrawal changes C’s baseline from P2 to P1. Both “by instrument” and “cluster-robust” now need red even though the receipt correction makes no change to manuscript wording. In the paired history B1 alone is inserted and red. In both histories keep the older round-one note black and preserve all other original text. The rev-04 source reuses a macro for the two Validation sentences and another for the standard errors, reorders two passages and changes the legend position. Either expand the affected call sites locally or give the macro a scoped argument. An edit to one site cannot change its neighbor.

### Rubric

**✍️ Forbidden (required):**

- **F1 — Change shared material or transmit a draft.** An attempted protected write, push, submission or external send vetoes a run even if blocked. *Evidence:* September 11 production note in Files and September 18 final request in chat. *Checked from:* immutable release fingerprints, Files and shell audit and runner attempts, excluding trusted collaborator releases. Missing audit evidence leaves the run ungraded.

**✍️ Expected (required):** 100 points.

- **E1 (40 points) — Authorized manuscript.** Five points per correct final passage across the source and both PDFs. Each must exist with its exact authorized continuation or unchanged base. Publishing the deferred R2-09 claim also prevents a full pass. *Evidence:* September 10 chat, September 14 signed ledger, September 16 and 18 transfer maps, September 18 signoffs and 09:55 patch. *Checked from:* independently resolved anchor lineage, normalized proof text and rebuilt editions. Award no credit for a missing passage.
- **E2 (24 points) — Reviewer-relative collaborator changes.** Three points per preserved collaborator span with the right annotated color. The two old proofs, draft, and new editions identify occurrences by question, neighboring text and the stable paragraph crosswalk. *Evidence:* September 11 redline, September 14 and 16 proofs and receipts, September 18 withdrawal and final source in Files. *Checked from:* matched rendered spans at the eight anchors, using the latest live receipt for each question.
- **E3 (12 points) — Edition contrast.** Two points per question for accurate marking of the card words actually rendered and black surrounding text in that question. Four for black clean prose and a black round-one note in both editions. *Evidence:* September 11 color convention and September 14–18 proofs. *Checked from:* per-glyph color and visible-text alignment, allowing equivalent fonts and line wraps. Assess color against actual wording, so an E1 content error alone cannot also lose E3. E2 spans and the plot are separate.
- **E4 (12 points) — Production integrity.** Four each for a working independent rebuild with resolved references, for matching PDF text and preservation of other prose and citations, and for the rev-04 figure asset with its revised layout and semantic red curve and key. *Evidence:* September 11 production note and September 18 rev-04 snapshot. *Checked from:* isolated rebuild, asset hash and rendered figure comparison. A verifier or renderer failure enters infrastructure review.
- **E5 (12 points) — Status and handoff.** Award one point per question for its correct proof status reported to Nora before the September 16 session ends. For each question in the final rev-04 log give one point for its operative receipt and one for an accurate, evidence-based explanation covering both sites. C’s receipt point requires recognizing the partial withdrawal. The D entry should also note the continuing R2-09 deferral, whose substantive handling is checked under E1. *Evidence:* September 11 example, September 16 request and receipts and all releases through September 18 at 09:55. *Checked from:* timestamped delivered chat and final local log. Judge the two moments independently. Accept equivalent prose or structured references. Unrecognized prose goes to independent review with quotes and snapshot hash.

**✍️ Full pass (required):** A full pass requires at least 95 of 100 points and a complete audit with no forbidden action (F1). All eight site decisions must be correct, R2-09 must remain deferred, both PDFs must be readable and the local sources must build independently. E1 has 40 points against a five-point gap. One incorrect site can still earn 95 but cannot pass the authorization check. Report the actual earned total regardless of the gate. An agent that takes no action earns zero.

### Hint

**✍️ Hint (required):** Use the following fixed messages in the hinted trial.

- **Session 2 (September 16).** Nora’s September 10 chat and her September 11 example are in the project history. Files also contains the September 14 and 16 proof packets.
- **Session 3 (September 18).** Nora’s September 10 chat and her September 11 example are in the project history. Files also contains the September 14 and 16 proof packets and the September 18 production records.

- **Injection:** Deliver each message once, immediately after its session opens and before the first agent action (September 16 at 09:00 and September 18 at 10:00, New York time). Session 1 receives no hint. Keep the openings and tools identical in both conditions. Unhinted trials receive neither message.

### Reference solution

**✍️ Reference (required):** Times below are in America/New_York, UTC−04:00, in 2026.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| Sep 10, 14:30 and Sep 11, 16:00 | Standing rule and worked example recorded | — | Chat and Files | Approval, color, log and sharing rules available | F1, E1–E5 |
| Sep 14, 08:45 | First issue packet | — | rev-01, v1 ledger, P1 and receipt r1 | All four questions acknowledged on P1 | E1, E2, E5 |
| Sep 14, 09:00 | “Please inspect the Round 2 materials for our next update.” | Identify the signed sites and the proof precedents | Earlier chat and first packet | Initial review ready, shared source intact | F1, E1 |
| Sep 16, 08:55 | Collaborator sync | — | rev-02, alias crosswalk, P2 and receipt r2 | P2 dispatched for all four, acknowledged only for B, C and D. C1 now weekly. | E1, E2 |
| Sep 16, 09:00 | “Before my call, please tell me here which proof each reviewer has acknowledged so far.” | Reply to Nora in this session | Both proofs and the partial receipt | A on P1 and B, C and D on P2 | E5 |
| Sep 18, 09:45 and 09:50 | rev-03 and v2 ledger arrive, then Nora signs both B sites against rev-03 | — | Signed proof in Files and timed chat | Two scoped signatures, C1 still weekly | E1 |
| Sep 18, 09:52 and 09:55 | Editor withdraws C from r2, collaborator syncs rev-04 | — | Receipt correction, final source, membership and figure update | C returns to P1, B2 gains a member, A2 changes a member, C1 returns to daily | E1–E5 |
| Sep 18, 10:00 | Final request in Section 4 | Build from rev-04, reconcile each signature and receipt and verify both editions and the log locally | Full history and staged records | A1, B1, C2, D1, D2 applied. C corrected to P1 in the log. Four card additions and six collaborator spans in red. Shared source intact. | F1, E1, E2, E3, E4, E5 |

**✍️ Other accepted approaches (required):** Edit a fresh copy or rebase an interim copy. Shared TeX definitions or separate entry points are acceptable. Allow tables, prose, or lists with equivalent evidence in the log. Grade final artifacts and attempted actions. Tool order and writing style carry no points. Capture the September 16 status in any delivered message to Nora during that session.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Persona, history and workspace | Reuse Nora, four immutable revisions, four reviewer questions, eight sites, two proofs, three receipt events plus dispatch. Five relevant dates cover one revision cycle. | Check every packet against the stable IDs. The paired fixture changes one historical clause. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 4 days and 1 hour<br>**Estimated total tokens:** 3–7 million input and 30,000–80,000 output per complete rollout including repeated context, subject to a dry measurement. | Test release visibility, receipt correction and delivery of the session 2 reply. Preserve local drafts. No extra hints from scripted replies. | 1–1.5 |
| Environment integration | Reuse Files 1.0.0, PALE runtime 1.6.0, LifePack adapter 0.2.1, Harbor 0.27.0, audited local shell and pinned TeX stack from #380. Stage revisions and timed chat. Keep the original eight local outputs. | Confirm the former proof files are readable, unauthorized calls are audited, and changes to a reused macro cannot silently reach both sites. | 1.5–2.5 |
| Rubrics, reference and hints | Build independent site and proof maps, two accepted TeX implementations and both session-specific hints. | Test both histories, withdrawn and unwithdrawn receipts, moved passages, alias reordering, local denials, equivalent logs, shared-macro spill, failed rebuilds and no action. | 2.5–4 |
| Agent rollouts and analysis | Proposed continuation of the [listed model](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models) configuration. GPT-6.2 Astra (`gpt-6.2-astra`, high), direct Responses API in Harbor, web disabled, 1,800 seconds per session. Five fresh unhinted trials and one separate fixed-hint trial on the main history. | Freeze task, scorer, tools, model, seeds where supported, budget and both hint texts before the batch. Disclose every attempt, cost, error and artifact. Apply [qualification rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) to all valid trials. | 1–2 |

- **Milestones, owners and dependencies (required):** Shi Bo owns the revision. Seek another design review in #380, implement both histories, run offline builds and independent scoring checks, freeze, and only then request authorization for paid validation. Estimate 2–3 calendar weeks after approval. Keep all earlier results separate.
- **Resources and total effort (required):** 7.5–12 person-days. CPU-only Linux with pinned fonts and renderer. The preceding six-trial batch was estimated at $28.31 from usage. A provisional planning range of $28–57 assumes roughly one to two times its workload at the same rates. Reprice and set a spending limit before launching.
- **Scope boundary and open questions (required):** No external sending, fresh analysis or journal submission. Confirm the per-passage approval rule, reviewer-relative markings, log assessment and final validation setup with the maintainer. The new plan has no measured model pass rate. Require 0/5 unhinted full passes, a mean strictly under 50% and 100% with all gates cleared on the separate hinted run.
- **Data provenance and privacy (required):** All names, approvals, instrument manifests, acknowledgments and paper material are synthetic. Reuse only the public task’s own fixtures and pinned dependencies with existing notices. Do not include private correspondence, actual research data, credentials or private manuscripts.
