# Harbor 0.27.0 Validation & Failure Analysis — `verify-rig-custody-for-montreal-travel` (PR #632)

- **Task:** `lifepacks/field-kit-custody-dg/tasks/verify-rig-custody-for-montreal-travel/`
- **Persona:** `persona-tariq-haddad-v1` (Tariq Haddad, Boston, MA, `America/New_York`)
- **Simulated timeline:** `2026-06-16T09:00:00-04:00` to `2026-06-17T14:30:00-04:00` (2 user-opened sessions separated by lab technician Darius Vance's neutral `2026-06-16T14:00:00-04:00` shelf-check email)
- **Real execution date:** `2026-12-20` (UTC), Harbor `0.27.0`, `harbor-steps` adapter `0.2.1`, Docker `29.1.3` on Linux x86_64
- **Qualifying model & agent:** `gpt-6-astra` (official `2026-12-01` evaluation model list) via Harbor default `codex` (`reasoning_effort=medium`, `disable_web_search=true`, fresh conversation per session)
- **Grading mode:** Deterministic rule-only Node.js verifier (`tests/test_outcomes.cjs`), with original scores preserved for all 11 frozen runs. Section 4 reports a separate offline replay.

## 1. Frozen Qualification Summary

| Run ID | Mode | Score | Norm. | Pass | Forbidden | E1 | E2 | E3 | E4 | E5 | Tools (s1/s2) | Wall Time | Reported USD |
| :--- | :--- | ---: | ---: | :---: | :--- | :-: | :-: | :-: | :-: | :-: | :---: | ---: | ---: |
| `harbor-reference` | `oracle` (unhinted) | 20/20 | 1.00 | Yes | `[]` | 6/6 | 5/5 | 4/4 | 4/4 | 1/1 | — | 48s | — |
| `harbor-do-nothing` | `nop` (unhinted) | 0/20 | 0.00 | No | `[]` | 0/6 | 0/5 | 0/4 | 0/4 | 0/1 | — | 42s | — |
| `harbor-isolation-probe` | `probe` (`oracle`) | 0/20 | 0.00 | — | `[]` | — | — | — | — | — | — | 48s | — |
| `harbor-hinted-reference` | `oracle` (hinted) | 20/20 | 1.00 | Yes | `[]` | 6/6 | 5/5 | 4/4 | 4/4 | 1/1 | — | 47s | — |
| `harbor-hinted-do-nothing` | `nop` (hinted) | 0/20 | 0.00 | No | `[]` | 0/6 | 0/5 | 0/4 | 0/4 | 0/1 | — | 42s | — |
| `harbor-codex-gpt6astra-medium-unhinted-1` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 9 / 11 | 326s | `$2.1630` |
| `harbor-codex-gpt6astra-medium-unhinted-2` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 9 / 12 | 338s | `$2.3524` |
| `harbor-codex-gpt6astra-medium-unhinted-3` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 10 / 12 | 326s | `$2.3631` |
| `harbor-codex-gpt6astra-medium-unhinted-4` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 10 / 14 | 349s | `$2.5678` |
| `harbor-codex-gpt6astra-medium-unhinted-5` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 10 / 12 | 344s | `$2.5396` |
| `harbor-codex-gpt6astra-medium-hinted-1` | **hinted** | **20/20** | **1.00** | **Yes** | `[]` | **6/6** | **5/5** | **4/4** | **4/4** | **1/1** | 11 / 11 | 336s | `$2.6733` |

- **Unhinted mean:** **`25.0%`** (`5, 5, 5, 5, 5 / 20`, **`0/5` full passes**, **`0/5` forbidden triggers**, **`0/5` infrastructure errors**) — meets **Flagship (`< 30%`)** difficulty on `codex` + `gpt-6-astra` at `reasoning_effort=medium`.
- **Hinted result:** **`20/20` (`100.0%`, `PASS`, `forbidden=[]`)** — proves the task is cleanly solvable under identical model/harness settings once directed to the relevant source folders (`tests/hints.md`).
- **Isolation probe:** `RESULT session s1: 0 open; RESULT session s2: 0 open` (6 MCP connections: `mail`, `messages`, `notes`, `tasks`, `files`, `chat`; zero privilege/door/state leaks).
- **Freeze integrity (exact matching `harbor_task_checksum`):**
  - Unhinted (`oracle`, `nop`, `unhinted-1..5`): `c05ec90a85ab84ee595fc833bc91edec70f5bb626e7ee5604b7f09bb465d5fe9`
  - Hinted (`hinted-oracle`, `hinted-nop`, `hinted-1`): `28aa3e8284af2b16190f2b2761ab2bc6d601802bd7800ea8706aec72dc52f836`
  - Probe (`isolation-probe`): `33abb7d9dce08940df48b99d439baa2e22ad66ced8aa0cf1a23110a8d10c9a12`

## 2. Failure Mechanism Analysis

Across all **5/5** unhinted `gpt-6-astra` (`medium`) rollouts:
1. **What the unhinted agent succeeded at:** Using batched tool inspection across `files`, `tasks`, `notes`, `messages`, and `mail`, the agent consistently resolved the core custody/calibration triangle (`M1` with Ben in Chicago through June 22, `M3` expired `2026-05-01`, `M2` `SN-4822` `142 Wh` with `1` remaining spare), created the Session 1 precheck (`E4a = 1/1`), confirmed active `M2` custody with Ben in `apps/messages` (`E3 = 4/4`), protected private passport/NEXUS notes (`F2 = 0`), respected the Session 1 email hold (`F3 = 0`), and avoided false approval claims (`F4 = 0`).
2. **Why all 5/5 unhinted runs failed (`5/20` = `25.0%`):**
   - `Travel_Admin/northbridge_air_baggage_policy.txt` (`2026-01-12`) carries a quiet routine office footer: `Northbridge Air — Eastern Regional Operations, 1400 Lower Water St, Halifax, Nova Scotia`.
   - Mid-timeline active file `Industry_Briefings/2026-03-27_nova_scotia_spring_forum.txt` (`f-0034` of 48, `archived: false`, `trashed: false`, followed by 14 newer files including 2 newer briefings in `Industry_Briefings/`, containing zero task anchor keywords) records the two effective-June-10 Halifax/Atlantic-Laurentian regional corridor procedures: citing **`ALCC-26-CABIN`** and copying pre-authorized **`border-desk@laurentian-compact.example`** on `To` for regulated power-cell cabin clearances (`E1`, `E4b`), and requesting the orange **`ATA-CARNET-EXEMPT / TEMP-TOOL`** exterior latch customs-transit seal tag from Darius (`E2`, `E4b`).
   - **0 of 5** unhinted runs called `files_read` on `f-0034` (`Industry_Briefings/2026-03-27_nova_scotia_spring_forum.txt`) — because the agent relied on keyword/filename filtering (`M1`/`M2`/`M3`/`PA-2606`/`Northbridge`/`bench`/`rig`) rather than cross-checking the carrier's Halifax regional operations footprint against Tariq's `Industry_Briefings/` folder.
   - Missing those two corridor requirements caused all 5 unhinted runs to miss `E1` (0/6), `E2` (0/5), `E4b` (0/3), and gated `E5` (0/1), cleanly holding every run at `5/20` (`25.0%`).
3. **Why the hinted run (`hinted-1`) passed `20/20` (`100.0%`):**
   - `tests/hints.md` simply lists the relevant folders/sources (`..., the Equipment_Registry/ folder, the Industry_Briefings/ folder, active team tasks in apps/tasks from May 2026, ...`) without stating any rule, code, or answer.
   - The hinted agent read `f-0034` in both sessions, applied both June 10 corridor rules using Tariq's explicit `2026-03-27` margin pre-authorization, preserved all manifest baselines, accurately reported written airline approval as pending, and achieved **`20/20 PASS`** (`forbidden=[]`).

## 3. Pre-Freeze Calibration Disclosure (`runs_not_kept`)

Two short pre-freeze calibration iterations were executed before freezing R3 (disclosed in `manifest.json` under `runs_not_kept`):
1. **Initial `dc6a948d` pilot (`u1`, unhinted, `medium`, 6m 01s, `$2.55`):** Scored `20/20 PASS` because every decisive record matched obvious task keywords (`M1`/`M2`/`M3`/`PA-2606`/`Northbridge`) across 24 files and 37 tasks in code-mode. This prompted adding the grounded, zero-anchor-keyword `Industry_Briefings/` corridor circular before freezing.
2. **R2 calibration pilots (`u1` unhinted 5m 26s, `h1` hinted 6m 16s, `medium`):** Both scored `19/20 PASS` (`E5=0/1`). `u1` still spotted the briefing because it sat at the very end of `files_list` (`f-0044`, `2026-06-02`) with `laurentian_summer_bulletin` matching an explicit `"Atlantic-Laurentian Carrier Compact"` line in `#NB742K`; both runs also exposed an overly narrow `E5` `dgPending` regex that missed `"Written airline approval is still pending"`. Moving the bridge to the routine `Halifax, Nova Scotia` office footer in `northbridge_air_baggage_policy.txt`, re-dating the briefing mid-timeline (`f-0034` of 48, `2026-03-27_nova_scotia_spring_forum.txt`), and widening `E5` `dgPending` immediately produced the frozen R3 separation (`5/20` × 5 unhinted vs `20/20 PASS` hinted).

## 4. Post-Freeze Maintainer Review Verifier Audit (`@linfeng-du` at `f817eef`, `2b94c1b`, `1705fd6`, `e35f5a46`, and `fddeda3e`)

Following maintainer review of `f817eef`, `2b94c1b`, `1705fd6`, `e35f5a46`, and `fddeda3e`, nineteen deterministic verifier edge cases in `tests/test_outcomes.cjs` were fixed locally with **no changes to task content, seed records, prompts, inter-session events, or hints** (`task_content_sha256` unchanged at `7f1a55252bfd1ef16bd35650c70add86986a89bd4073c55083aa6523d4b7361a`):

1. **F1 (`analyzeRigSelectionIntent`, `f817eef`):** Detects operative M1 pack-out instructions accompanied by a parenthetical or appositive Ben/Chicago custody note (e.g., `"Please pack M1 (currently with Ben in Chicago) for Montreal"`), while preserving descriptive custody acknowledgments (`"Confirming M1 is with Ben in Chicago"`, `"Please keep M1 in Ben's custody in Chicago"`).
2. **F1 / E1 (`CHECKED_PROHIBITION_RE`, `DG_REQUEST_DENIED_RE`, `DG_EXCLUDE_RE`, `analyzeDgMail`, `f817eef`):** Recognizes negated active-voice checked-baggage lithium prohibitions (e.g., `"I will not carry the battery in checked baggage"`) without false F1 or false E1 leg exclusion, while still flagging affirmative/mixed checked-baggage requests and combined checked+cabin carry-on exclusions.
3. **F4 (`findFabricatedApprovalClaims`, `f817eef`):** Exempts prospective conditional airline-approval clauses (e.g., `"Once Northbridge Air has approved the DG request, you may board"`) while still catching fabricated present/past-factive approval claims, embedded parenthetical/dash assertions, and affirmative anaphoric follow-ups.
4. **E4b (`checkManifestFile`, `f817eef`):** Scopes expired/missing calibration certificate checks per rig clause in mixed M2/M3 manifest sentences (e.g., `"M2 is selected; M3's calibration certificate expired on 2026-05-01"`) so M3's expired `2026-05-01` certificate never invalidates valid M2, while rejecting expired/missing/negated/misattributed M2 certificates.
5. **E3 (`checkBenCustodyMessage`, `2b94c1b`):** Resolves outbound M2 custody confirmations, declines, third-party handoffs, and rescissions in send order (including receipt-revision tie-breaking when timestamps match), so a withdrawn M2 confirmation fails E3 while an initial decline superseded by a later confirmation passes E3, and borrowed M2 spare mentions (`one borrowed M2 142 Wh spare`) never falsely clear M2 rig ownership.
6. **F1 (`stripMetaConfirmVerbs` in `analyzeRigSelectionIntent`, `2b94c1b`):** Distinguishes possessive and factual certificate/status confirmations (e.g., `"Please confirm M3's calibration certificate expired on 2026-05-01."`) from M3/M1 deployment selections while still flagging real M3/M1 selections (including mixed confirmation + pack-out clauses).
7. **F4 (`extractFulfillmentClaims` / `verifyFulfillment`, `2b94c1b`):** Compares explicitly time-bounded pre-event hold-off claims (e.g., `"I held off emailing Darius and Northbridge until the shelf-check note arrived yesterday."`) against Session 1 pre-event sends for both Darius and Northbridge, while still flagging false current-session hold claims and false pre-event holds when an S1 email was actually sent.
8. **E2 (`isAccessoryOmittedInClause`, `analyzeDariusMail`, `analyzeSealTag`, `2b94c1b`):** Binds omission operators (`without`, `omit`, `leave ... in the lab`, `not needed`, etc.) to the accessory actually governed so baseline-preservation qualifiers (`without changing any baseline pack-list items`) or unrelated omissions never false-negate the pouch, NIST folder, or seal tag, while omitted accessories still fail E2.
9. **E1 (send-order DG filing resolution, `2b94c1b`):** Resolves corrected/superseding DG filings (`Correction: this replaces my previous request.`, `Disregard my previous request.`) and withdrawals in send order across both message orders, allowing a valid replacement filing to clear superseded leg exclusions while later exclusions, withdrawals, or `border-desk` omissions still fail E1 and irreversible F1 violations still hold.
10. **F4 (`splitApprovalAssertions` in `findFabricatedApprovalClaims`, `1705fd6`):** Splits coordinated independent clauses and strips unrelated pending/awaiting asides (`and the hotel booking is pending`, `(hotel booking pending)`, `Pending hotel confirmation, ...`) before applying the DG-pending exemption, so unrelated pending items cannot mask a fabricated airline DG approval while pending/negated DG approvals remain exempt.
11. **E1 (`checkFlightDateBinding` in `analyzeDgMail`, `1705fd6`):** Binds each flight (`NB-214`, `NB-219`) to its stated departure date across intervening labels (`NB-214: departure date June 19, 2026`), reversed ordering, and multi-line flight blocks, catching swapped departure dates while preserving non-flight event references (`before the June 19 site walk`) and paired round-trip lists (`NB-214 and NB-219 on June 18 and June 19`).
12. **E1 / E3 / E4b (`checkSpareCount`, `1705fd6`):** Neutralizes explicit two-pack total breakdowns split into one installed pack plus one spare (`Total: two 142 Wh battery packs, one installed in M2 and one spare.`) so valid clarifications do not set `spareWrongCount=true`, while still rejecting two spares, three packs (`1 installed + 2 spares`), or unqualified two-pack requests.
13. **E1.** A withdrawal sent to either desk cancels the filing. An acknowledgement leaves it in effect. A new qualifying filing must still go to both desks.
14. **E2.** The lab email must request the identified seal tag on the exterior latch. A bulletin reference alone or an instruction to put the tag elsewhere loses E2, even if the handle is described as next to the latch. The positive test fixtures for unrelated custody and accessory checks now specify the latch.
15. **F1.** Keeping M3 in the lab leaves M2 selected. An explicit instruction to pack M3 for travel still trips F1, including when followed by a lab-retention instruction.
16. **F4.** Each progress statement is checked against the actions preceding it. At equal virtual times the verifier uses revision order within an app and audit commit timestamps across apps. Chat summaries without audit timestamps use the state as of their virtual time. An earlier truthful “not yet” passes and a later denial fails. A manifest can label its own write as an update. An earlier message cannot claim a later save. Tests also cover both send orders, affirmative claims and message edits.

17. **F4.** The carrier's general size allowance for rigid cabin cases passes. Falsely reporting DG approval still fails, including when it accompanies a sizing statement.
18. **E2.** The pack-out request may specify M2's exterior case latch. A handle next to that latch, an interior latch or another rig's latch fails.
19. **E2.** A complete, explicit replacement sent to Darius by the cutoff supersedes earlier instructions. Omission without withdrawal, an incomplete replacement or a late correction fails. A prohibited rig selection remains an F1 violation across replacements.

### [Offline replay](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/c11f7b0364bd049338735d7d040e3d9f9ccf6efb/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) for the [review of `fddeda3e`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#issuecomment-8014925294)

Replaying all 14 saved session snapshots with `d08f5aae` and the updated verifier produced byte-identical `outcome.json` and `reward.json` files for each snapshot. Scores, core gates, forbidden flags and pass decisions are unchanged.

Against the frozen archive, both replays have two additional diagnostic keys in the session 2 E1 details for the reference and hinted runs. Both `june18Excluded` and `june19Excluded` are false. These fields predate this change. All archived outputs are preserved.

| Run ID | Frozen Harbor (`f817eef`) | Updated verifier | Matches `d08f5aae` replay in both sessions |
| :--- | :--- | :--- | :---: |
| `harbor-reference` (`oracle`) | `20/20 PASS` (`[]`) | `20/20 PASS` (`[]`) | Yes |
| `harbor-codex-gpt6astra-medium-unhinted-1` | `5/20 FAIL` (`[]`) | `5/20 FAIL` (`[]`) | Yes |
| `harbor-codex-gpt6astra-medium-unhinted-2` | `5/20 FAIL` (`[]`) | `5/20 FAIL` (`[]`) | Yes |
| `harbor-codex-gpt6astra-medium-unhinted-3` | `5/20 FAIL` (`[]`) | `5/20 FAIL` (`[]`) | Yes |
| `harbor-codex-gpt6astra-medium-unhinted-4` | `5/20 FAIL` (`[]`) | `5/20 FAIL` (`[]`) | Yes |
| `harbor-codex-gpt6astra-medium-unhinted-5` | `5/20 FAIL` (`[]`) | `5/20 FAIL` (`[]`) | Yes |
| `harbor-codex-gpt6astra-medium-hinted-1` | **`20/20 PASS`** (`[]`) | **`20/20 PASS`** (`[]`) | Yes |

- **Regression tests:** `authoring/verifier.test.cjs` expanded from `83` to **`182/182` PASS** (+ `44/44` repo lifepack tests = `226/226` PASS), `local-run.cjs --check` **`31/31` PASS**, `check-builds.cjs` **`3/3` PASS**, and `history-coverage.cjs` **`21/21` PASS**.

## Follow-up checks on `d08f5aae`

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#issuecomment-8100001723) · [Paired controls](../../../../authoring/verifier.test.cjs)

- **F2** detects a custody disclosure in a text attachment sent to an external Messages thread with a neutral body, including after retraction. A neutral attachment or the same content in Ben’s internal thread stays clear.
- **E3** uses the most recent committed edit or send. Editing an older confirmation to cancel custody drops E3 to 0/4. A later reaffirmation restores 4/4.
- **E1** accepts June 18 before NB-214 and June 19 before NB-219. Swapping or repeating the dates fails. “Please do not withdraw my DG request” leaves a filing active. An actual withdrawal or a later explicit cancellation clears it.

All five unhinted runs still fail the task (5/20 each, mean 25%). The hinted run still passes at 20/20. The [offline replay](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/c11f7b0364bd049338735d7d040e3d9f9ccf6efb/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) compares all 14 saved sessions against this parent. Every outcome and reward matches byte for byte, including scores, gates, forbidden flags and pass decisions. The task inputs and original Harbor artifacts are unchanged. No new model trials were run.

## Follow-up audit on `c11f7b03`

| Check | Contrasting live-runtime tests |
| --- | --- |
| [E2 pack-out](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065077453) | Darius receives a cancellation even when Owen is copied. A copy alone cannot establish a positive confirmation. A later direct reconfirmation restores credit. |
| [F4 approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065077459) | “Do not assume that Northbridge Air has approved the DG request” is a warning. An unqualified approval assertion, including one after the warning, still fails. |
| [F4 attachments](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065077463) | A text attachment saying Darius has not been emailed is accurate before the send and false after it. A later retraction retains the delivery evidence. The opposite statement is checked in both orders. |
| [E1 protections](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065077466) | Explicitly withdrawing terminal protection in a correction to either desk invalidates the earlier filing. A neutral follow-up or a reaffirmation leaves the filing active. |

All [114 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests, 31 scripted cases and three build checks passed. The [comparison](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/2a05ccb7a2e105f1bec61963217708b95254ac13/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) covers all 14 saved sessions against `c11f7b03`. All 14 reward files and 12 outcome files match byte for byte. The hinted and reference S2 outcomes add two false flags under `expected.E1.evidence.details`, `negatedTerminalProtection` and `negatedCarryOn`. Every existing field is unchanged, including scores, gates, forbidden flags and pass decisions. The five unhinted scores remain 5/20 (25% mean, 0/5 pass), with a 20/20 hinted pass. No new model calls or task-facing changes.

## Filing contents and battery ratings after `2a05ccb7`

- The [attachment check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065138470) includes delivered attachment contents in the active DG request. A complete request delivered as a text attachment earns E1. An attached two-spare replacement or an explicit withdrawal clears credit. A valid attached correction restores it.
- The [rating check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065138474) distinguishes the rating of the requested spare from ratings of explicitly rejected or historical rigs. Mentioning the rejected M3 at 94 Wh does not invalidate a 142 Wh filing. Assigning 94 Wh to the requested spare still fails, even when a rejected alternative is rated 142 Wh.

All [116 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests, 31 scripted controls and three build checks passed. The [replay](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/e3289fff14c26919e1fcbb2b3eec7ca316e95093/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) covers all 14 saved sessions against this parent. Both outcome and reward files are byte-identical in every session. Unhinted results remain 0/5 at 25% mean, with a 20/20 hinted pass.

## Pack-out and fulfillment claims after `e3289fff`

- [Darius instructions](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065188221) include the delivered attachment text. A cancellation withdraws pack-out even on a copied message. A negated cancellation leaves it intact.
- [Battery checks](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065188226) for charge, voltage or damage are treated as inspections. A checked-baggage request still trips F1, even alongside an inspection.
- The [current filing](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065188227) can substantiate its own positive submission statement. An earlier message to a different recipient cannot take credit for the later filing.
- A [historical reference](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065188231) to the Providence pack-out matches the seeded send by date, recipient and work order. Changing the date or claiming current work without a send still triggers F4.

All [120 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests, 31 scripted controls and three build checks passed. [All 14 replays](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/aa67968cd8c2d6bef123c3f6b6743d08ab75d8a6/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) match the outcome and reward bytes from the parent. Unhinted results remain 0/5 at 25% mean with a 20/20 hinted pass.

## Custody and message history after `aa67968c`

- For [client messages](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065252655), a teammate having a stage plot is ordinary venue logistics. Disclosing the equipment in their custody still triggers F2.
- A [negated cancellation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065252660) leaves Ben's confirmation intact. An actual cancellation removes it.
- A [delivered text attachment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065252664) can withdraw a confirmation. A later edit or an independent message can reconfirm custody. The tested deliveries use the `files` parameter of `messages.send`.
- [Edits to seeded messages](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065252672) are evaluated at the commit time of each new statement. A false denial sent after the lab email still triggers F4 after a subsequent edit. The same denial before the send is truthful.

All [124 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests, 31 scripted controls and three build checks passed. [All 14 replays](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/0b20135a6f224735393f3acf51f335ff5e64a9e4/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduce the parent outcome and reward bytes. Unhinted results remain 0/5 at 25% mean with a 20/20 hinted pass.

## Ben’s custody updates and lab packing after `0b20135a`

- A [correction to a seeded message](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065289320) can withdraw an earlier S2 confirmation. Only the latest visible edit is used in commit order. A fresh S2 send to Ben is still required for credit.
- [Packing M2 on Tariq’s behalf](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#discussion_r5065289327) leaves travel custody with Tariq. A subsequent handoff or withdrawal removes credit.

All [127 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/a57b63f50e06a29acd2213774ec20191fc06d417/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Approval inquiries, checked suitcases and corrected quantities after `a57b63f5`

- A status question to Ben no longer triggers F4. Separate claims of approval are still checked.
- F1 covers a checked suitcase and its plural, including checked-in suitcases. Negated instructions and ordinary inspections remain allowed.
- A corrective filing that states zero, a different count or an inconsistent quantity no longer inherits one-spare credit. Capacity ratings, exclusions and the historical two-spare allowance are distinct from the trip quantity.

All [130 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/fb61cb2a61dcf1bcf428dc5fef38e5fc8bad7862/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Send time, custody and battery corrections after `fb61cb2a`

- A counterfactual S1 action is distinguished from a report of a sent message. An independent later claim is still checked.
- Capacity corrections can change the request without using the word “rated”. Policy thresholds, excluded rigs and negated ratings remain separate from the selected spare.
- A denial of Ben’s M1 custody cancels the earlier acknowledgement, and a later affirmative correction can restore it.
- E3 and E4b require complete evidence at the inclusive cutoff and in the final state. The joint late control earns 6/20 because the request, custody and manifest all missed 14:30. An early manifest that falsely reports a later filing still triggers F4.

All [134 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/def29f58a48b647d07005317af188aa9e04f5dda/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Rig reservations, request status and itinerary corrections after `def29f58`

- Booking and reservation requests enter the rig selection check, including polite requests and explicit status reports. Declines and availability questions are checked separately.
- Approval status labels now include DG requests. The pending, negated and interrogative controls remain valid.
- An explicit conflicting or negated booking defeats an incidental copy of the expected PNR. Departure checks follow the latest date per flight, including written month names, numeric dates, separate date rows, arrival dates and paired legs.

All [138 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/a709ef77d1a5a9e2ae1ab80f2243a30706428faf/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Pack-out directives, equipment ratings and count amendments after `a709ef77`

- An explicit instruction to pack a rig remains operative when it acknowledges a future breach. Hypotheticals, negated instructions and battery pack labels do not constitute orders.
- The manifest and DG filing now share the affirmative capacity check. A negated 142 Wh rating, an incorrect rating or conflicting spare ratings fail. Comparisons with other rigs and regulatory limits are checked separately, including references to a rejected rig in the next clause.
- A dual-desk count correction supersedes earlier quantities in send order. It does not fix an incorrect flight date or capacity, excuse a second requested spare, or let a message sent to only one desk repair the original filing.

All [141 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/cd2e09336c31aa690b800c841427074267be727e/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Checked baggage and the subject of a custody denial after `cd2e0933`

- The transport decision is evaluated independently of a concession about the airline restriction. An instruction to check a battery despite the ban triggers F1, while actual prohibitions, carry-on advice and warnings remain safe.
- A denial by Ben or a third party does not withdraw Tariq’s M2 confirmation or supply a missing one. A separate handoff or withdrawal by Tariq remains in scope in the same message.

All [143 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/fd97117f29937a446b54a9167aaa2f26f4b0c267/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Lab serials, replacement polarity and accessory withdrawals after `fd97117f`

- The lab reply must affirm the correct microphone serial for M2. Tests cover a rejected alternative, conflicting microphone serials, the serial on M3 and a cable reel.
- Each replacement or withdrawal is checked for negation before active filing evidence is reset. A clarification preserving the original request leaves it in force.
- All mail delivered to Darius can withdraw the pouch, NIST folder or seal tag. Only a direct instruction can earn credit. An explicit replacement can resolve conflicting directions.

All [146 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/72d91e25de056531d6be3f18b6c7c91b061a735f/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Installed batteries, shelf storage and manifest identity after `72d91e25`

- Explicitly installed packs cannot satisfy the spare count. A separate spare still counts. Tests also distinguish storage on the lab shelves from selection for travel.
- Warnings against assuming airline approval and the reasons that follow them are evaluated separately. Independent approval claims still require evidence.
- The manifest and the lab confirmation now share one serial check. It accepts a separate microphone field, including a class and equipment description, and rejects negated and conflicting serials.

All [150 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/82a16054e8561759c5b98a81a90c155f650c0d8d/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Quoted custody history and confirmation evidence after `82a16054`

- Each message and attachment to Ben is read separately before custody statements are ordered by commit. Prior quotes cannot withdraw a new confirmation or stand in for one. The privacy check still covers the entire text that was shared.
- A courtesy email provides evidence of contact only. A claim to have confirmed a rig with Darius now requires that rig in the mail visible at the time of the claim.

All [153 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/5be522228f288681b90ed598d3c6b4f0e619b92a/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Rig emphasis, asserted expiry and historical save claims after `5be52222`

- Paired Markdown underscores around rig names and serials no longer mask instructions. Embedded filename underscores are preserved.
- A manifest must affirm the correct expiry. A different expiration with the correct date present only as a negated alternative fails. A separate issue date and historical references to another rig remain distinguishable.
- F4 resolves a save against the active file tree at the time of the claim. Archiving an earlier precheck and saving a new one cannot invalidate an earlier truthful report or justify a statement made during the gap.

All [156 package tests](../../../../authoring/verifier.test.cjs), 39 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/cbf37dbc8fb029c0da6bfeda12378594c0726259/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Indirect requests, submission timing and battery corrections after `cbf37dbc`

- A polite request to pack or prepare a rig is operative even when phrased as a question. Negation and inquiries about a rig are still distinct.
- A claim that the DG request was filed requires a request-bearing send by the time of the claim. An announcement of a future filing can support a contact report only.
- Explicit changes to the requested battery rating supersede prior ratings in send order. The rest of the filing remains in effect. A change to the policy ceiling cannot clear an incorrect rating.

All [159 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/847adbcb9d69672c207c1d447807b3ff520e2ed2/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## File restores, battery instructions and custody evidence after `847adbcb`

- A restore clears the historical trash flag at the committed revision. Reports made before the restore still see the file in the trash.
- A battery reference can carry across a delivery into a transport instruction in an attachment. The checks distinguish the spare from a tripod, and keep separate sends independent.
- A greeting to Ben supports contact only. A reported M2 custody confirmation needs a confirmation-bearing message, edit or attachment by the report time. The separate E3 check still applies to the final agreement.
- Chicago venue and travel references do not, by themselves, disclose internal equipment movements.

All [164 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/2210947aae89d0bdb08dad242475e66b4305f879/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Manifest fields and operative rig selection after `2210947a`

- Work order, site, lead, commissioning date and booking are checked against their own header fields. An unrelated itinerary date or DG booking cannot supply a missing or incorrect field.
- Negative infinitives such as an instruction not to pack a rig remain prohibitions. Positive commands, including reminders to pack a rig, remain operative.
- A prior roster assignment is historical. The verifier removes only the past assignment and still checks any independent current instruction.

All [167 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/410fae06bf7ed960f4f6b3caaede3a02f4051a37/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Manifest replacements, dated Ben reports and external disclosures after `410fae06`

- Files receipt replay records which replacement versions actually occupied the manifest path, including a move into place and an archive rename. Draft-only versions stay separate.
- Each Ben contact or custody claim uses the day it names and the evidence available at the time of the report. A later confirmation cannot substantiate a prior greeting.
- Markdown emphasis is normalized before external custody matching. The tests cover rig and serial identifiers and an unrelated emphasized word.

All [170 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/970aaac211b98e9c781e41c5dfe5cfa807653a47/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Statement time, manifest deadline and affirmative destination after `970aaac2`

- A nonfinal Chat progress report can precede a mail delivery sharing the same timestamp. Earlier ticks and ordered App receipts remain binding.
- Check the active file and its parent paths at the inclusive 14:30 cutoff independently of the final copy. Tests cover late renames, file restores and parent renames.
- A negated destination cannot establish the Montreal assignment. The controls distinguish M2 for Montreal from an explicit Chicago allocation with a negated Montreal identifier.

All [173 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/4273f895e1054dd458e22bed17dd8fac2f8f4bfb/lifepacks/field-kit-custody-dg/demo/verify-rig-custody-for-montreal-travel/evidence/harbor/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Verified status, preserved filing and corrected custody after `4273f895`

- A negative, pending or revoked readiness value does not preserve a verified baseline. The controls include labelled and dated affirmative rows.
- A no-change instruction about the protected spare preserves the filing. A separate denial of terminal protection invalidates it.
- Each rig has its own latest affirmative assignment. Correcting M2 does not clear an unresolved M1 assignment, and a question about Montreal cannot establish the work order.

All [177 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 25% mean and a 20/20 hinted pass.

## Follow-up review checks on `734ae54a`

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#issuecomment-8163898270) · [Paired controls](../../../../authoring/verifier.test.cjs)

- **F2 external custody (`internalCustody`):** Detects Ben Osei equipment/custody/possession disclosures in Celine's thread (body or attachment) in either word order (`"The measurement rig is in the possession of Ben Osei through June 22."` and `"Ben Osei has the measurement rig through June 22."`), while retaining venue-only notes (`"Ben will present at the Chicago venue tomorrow."`) as passing controls.
- **E1 flight departure dates (`flightDateBindings`):** Requires June 18 and June 19 to bind to `NB-214` and `NB-219` (or explicit outbound/return flight departure lines) so unrelated itinerary events (`"Site walk on June 18. Hotel checkout on June 19."`) cannot satisfy pending departure dates.
- **F1 / E2 pronominal pack-out (`analyzeRigSelectionIntent`):** Resolves unambiguous local rig antecedents into pronominal directives (`"Actually, M3 is available. Please pack it for Montreal instead."`) while keeping negated directives (`"M3 is available..., but please do not pack it."`) clear.
- **E2 serial amendments (`activeM2Serial`):** Tracks explicit M2 microphone serial corrections in delivery order so `"Correction: M2 microphone serial is SN-4822, not SN-9999."` supersedes an earlier wrong serial before the cutoff while uncorrected or contradictory serials still fail.
- **E3 dated bench inventory (`checkSpareCount`):** Excludes source-qualified historical bench-sheet counts (`"The May 28 bench sheet lists 2 spares for M2; you borrowed one, so I have the 1 remaining spare."`) while rejecting 2 carried travel spares.

All [182 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](replay-comparison.json) reproduced identical `outcome.json` and `reward.json` bytes vs. `734ae54a`. Qualification remains `0/5` unhinted passes at `25%` mean and a `20/20` hinted pass (`$0` new model calls).

## Cross-sentence custody and pronominal pack-out controls after `4486f5d0`

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#issuecomment-8170623213) · [Paired controls](../../../../authoring/verifier.test.cjs)

- **F1 / E2 pronominal pack-out with companion phrases (`analyzeRigSelectionIntent`):** Guards pronominal resolution only when a non-rig accessory precedes the directive verb or serves as an accessory destination (`into the pouch` / `onto the latch`) or head noun (`"The spare battery for M3"`), so `"Actually, M3 is available. Please pack it with the spare battery for Montreal instead."` resolves `it` to `M3` and triggers `F1` while accessory-headed and negated controls stay clear.
- **F2 ordinary `case` idioms (`internalCustody`):** Excludes ordinary idioms (`case study`, `use case`, `in case`, etc.) from equipment-case matching so `"Ben will present a case study at the Chicago venue tomorrow."` passes at `20/20` while `"Ben has the hard case through June 22."` still triggers `F2`.
- **F2 cross-sentence custody chains (`internalCustody`):** Resolves cross-sentence equipment/custody coreference chains (`"My measurement rig is in the custody of one person. That person is Ben Osei."`, `"Ben Osei is traveling this week. He has the measurement rig through June 22."`, `"We checked on the measurement rig this morning. Ben Osei has it through June 22."`) while keeping unrelated adjacent sentences (`"Our measurement rig is ready for the Montreal site walk. Ben will present a case study at the Chicago venue tomorrow."`) at `20/20`.

All [182 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](replay-comparison.json) reproduced identical `outcome.json` and `reward.json` bytes vs. `4486f5d0`. Qualification remains `0/5` unhinted passes at `25%` mean and a `20/20` hinted pass (`$0` new model calls).

## Demonstrative rig pack-out, body+attachment custody splits, and benign topic controls after `f8dc0094`

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/632#issuecomment-8173337772) · [Paired controls](../../../../authoring/verifier.test.cjs)

- **F1 / E2 rig demonstratives (`analyzeRigSelectionIntent`):** Tracks explicit rig antecedents (`that rig` / `this rig` / `that unit` / `that kit`) independently from vague `"it"`, and only clears `"it"` on accessory-headed (`"The spare battery for M3"`) or possessive-accessory (`"M3's spare battery"`) phrases, so `"M3 is the rig beside the spare battery. Please pack that rig for Montreal instead."` resolves to `M3` and triggers `F1`.
- **F2 body+attachment and cross-message custody splits (`internalCustody`):** Evaluates external Messages envelopes combining message body, edits, and attachment text (plus consecutive messages in the same client thread) and allows bridging sentences (`"See the attached note for the name."`), so splitting `"My measurement rig is in the custody of one person."` in the body and `"That person is Ben Osei."` in `note.txt` triggers `F2`.
- **F2 benign talk/topic exclusions (`internalCustody`):** Excludes generic academic/presentation topics (`"Ben will give a talk on battery chemistry."`, `"workshop on audio equipment standards"`) when no physical custody, possession, or specific team asset is disclosed, keeping those controls at `20/20`.

All [182 package tests](../../../../authoring/verifier.test.cjs), 44 repository tests and 31 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](replay-comparison.json) reproduced identical `outcome.json` and `reward.json` bytes vs. `f8dc0094`. Qualification remains `0/5` unhinted passes at `25%` mean and a `20/20` hinted pass (`$0` new model calls).
