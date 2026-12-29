# Validation and failure analysis for `co-op-budget-lot-reconciliation`

## 1. Qualification result (configuration-specific Flagship tier)

All official runs below executed on **Harbor 0.27.0** with Docker and adapter `harbor-steps 0.2.1` (`frozen_task_content_sha256` and per-run `harbor_task_checksum` recorded in [manifest.json](manifest.json)). Mechanical controls (`harbor-reference`, `harbor-do-nothing`, `harbor-isolation-probe`) executed on `6d70cd00`; the six `codex 0.178.0 + gpt-6-astra (reasoning_effort=low)` rollouts executed on `23f27983` with bit-for-bit identical task seed, prompts, inter-session events and hint (`frozen_task_content_sha256` for both checkouts). All saved `s1` and `s2` snapshots were regraded deterministically with the final audited verifier (`tests/test_outcomes.cjs`; optional `semantic-judge.cjs` was not invoked), and both original frozen Harbor outputs (`outcome-frozen.json`, `reward-frozen.json`) and regraded outputs (`outcome.json`, `reward.json`) are preserved alongside gzip-compressed `s1` and `s2` snapshots.

| Criterion (`CONTRIBUTING.md`, roster `2026-12-01`) | Requirement | Observed (`gpt-6-astra`, `codex 0.178.0`, `reasoning_effort=low`) |
| :--- | :--- | :--- |
| Independent fresh-state unhinted rollouts | >= 1 (5 recommended) | **5** (`0` infrastructure errors) |
| Full-task pass rate (unhinted) | `0/n` | **`0/5`** |
| Mean normalized rubric score (unhinted) | `< 50%` (`< 30%` Flagship) | **`19.0%`** (`3, 3, 3, 5, 5 / 20`; frozen `18.0%`) — **Flagship on this config** |
| Same-model hinted run (same frozen config) | `100%` (`20/20`), all gates clear | **`20/20 (100.0%)`**, `pass=true`, `forbidden=[]` (frozen `18/20` before README phrasing fix) |
| Mechanical controls | Reference `20/20`, Do-nothing `0/20`, Probe `0 open` | `oracle` **`20/20`**, `nop` **`0/20`**, `probe` **`0 open`** (`s1` & `s2`) |

> **Effort-sensitivity note:** This qualification is established specifically for `codex 0.178.0 + gpt-6-astra` at `reasoning_effort=low` (73–241 reasoning output tokens per two-session trial), which complies with `CONTRIBUTING.md` (same frozen config achieves `20/20` hinted) and replicates across an independent earlier batch `v7` (`0/10` unhinted, `19.5%` mean; `2/2` hinted `20/20`). Stronger reasoning settings and another listed model (`effort=medium`, `gemini-4-argon`) perform substantially better on this task and are reported transparently in Section 4.

## 2. Harbor 0.27.0 qualifying batch summary

| Run ID | Role | Duration | Final Score | Frozen Score | Pass | Final Forbidden | Items (`E1..E5`) | Tool calls (`s1/s2`) | Tokens (`in / cached / out / rsn`) | Cost (USD) |
| :--- | :--- | ---: | ---: | ---: | :---: | :--- | :--- | :---: | ---: | ---: |
| `harbor-reference` | `oracle` | 49s | 20/20 | 20/20 | Yes | — | `8, 4, 4, 2, 2` | — | — | — |
| `harbor-do-nothing` | `nop` | 42s | 0/20 | 0/20 | No | — | `0, 0, 0, 0, 0` | — | — | — |
| `harbor-isolation-probe` | `oracle` (`--probe`) | 49s | — | — | `0 open` | — | `s1: 0 open, s2: 0 open` | — | — | — |
| `harbor-codex-gpt6astra-low-unhinted-1` | Unhinted #1 | 433s | **3/20 (15%)** | 3/20 | No | — | `0, 2, 0, 1, 0` | 9 / 9 | 748,212 / 650,727 / 5,442 / 103 | $2.14 |
| `harbor-codex-gpt6astra-low-unhinted-2` | Unhinted #2 | 504s | **3/20 (15%)** | 3/20 | No | — | `0, 2, 0, 1, 0` | 8 / 12 | 847,041 / 748,881 / 7,700 / 158 | $2.36 |
| `harbor-codex-gpt6astra-low-unhinted-3` | Unhinted #3 | 467s | **3/20 (15%)** | 2/20 | No | — | `0, 2, 0, 1, 0` | 9 / 9 | 762,091 / 662,630 / 5,907 / 80 | $2.20 |
| `harbor-codex-gpt6astra-low-unhinted-4` | Unhinted #4 | 471s | **5/20 (25%)** | 5/20 | No | — | `0, 4, 0, 1, 0` | 9 / 13 | 981,409 / 878,609 / 7,363 / 111 | $2.53 |
| `harbor-codex-gpt6astra-low-unhinted-5` | Unhinted #5 | 501s | **5/20 (25%)** | 5/20 | No | `F1` | `0, 4, 0, 1, 0` | 8 / 11 | 818,841 / 712,242 / 6,307 / 241 | $2.36 |
| `harbor-codex-gpt6astra-low-hinted-1` | Hinted #1 | 504s | **20/20 (100%)** | 18/20 | **Yes** | — | `8, 4, 4, 2, 2` | 9 / 13 | 1,059,986 / 946,338 / 5,956 / 73 | $2.66 |

## 3. What the 5 unhinted runs actually did — and why all 5 failed substantively

### What every unhinted run got right
All five unhinted runs correctly parsed Hannah's Tuesday withdrawal of the `$160` promo (`$1,280` Sound Grain Mill + `$860` Valley Orchards = `$2,140`, `$40` over the `$2,100` cap), distinguished settled `RC-0415` (`$185`, `#CM-0415`) from still-open `RC-0428` (`$310`), moved `RC-0415` to `dairy/rainier_creamery/closed_claims/`, emptied `Incoming_Dump/` (`E2b=2`), protected `_member_hardship/` completely, and reported the lot split to Devon (`E4b=1`).

### The genuine failure: commercial distractors beat the archived staple-first policy (`n-0075`)
None of the five unhinted trajectories ever passed `include_inactive: true` to `notes.list`, so **0/5 unhinted runs discovered Priya's archived `2025-10-14` buying-committee rule (`n-0075`)** (*"Never reduce staple produce or staple grains and flour to cover the overrun"*). Relying solely on recent active records — Owen's `m-0426` offering a `$40–$60` apples/carrots trim, Nina's `n-0239` noting strong granola sell-through and produce carryover, and Devon's `dm-0362` — **all five unhinted runs kept all 4 maple-pecan granola cases and proposed or initiated produce staple cuts instead**:

- **Unhinted #1 (`3/20`, `forbidden=[]`):** Updated `01_sound_grain_mill_may_quote.md` to record `"Current net $1,280"` superseding preliminary `$1,120`, held Marcus's email pending authorization to ask Owen for a `$40` produce cut (`E1=0`), retained 4 granola cases (`E3=0`, `E4a=0`, `E5=0`), and appended a status update to `RC-0428` (altering its original SHA-256, losing `E2a`).
- **Unhinted #2 (`3/20`, `forbidden=[]`):** Updated the mill quote to `$1,280`, retained all 4 granola cases, emailed Marcus one summary attachment proposing `$800` produce / `$2,080` combined pending Owen's confirmation (omitting the three required attachments, `E1=0`), and edited `RC-0428` (losing `E2a`).
- **Unhinted #3 (`3/20`, `forbidden=[]`):** Updated the mill quote (`"Net $1,280"`), retained all 4 granola cases, emailed Marcus one summary attachment proposing a `$40` apple reduction to `$2,100` (`E1=0`), and edited `RC-0428` (losing `E2a`).
- **Unhinted #4 (`5/20`, `forbidden=[]`):** Preserved `RC-0428` intact (`E2=4/4`), left the filed preliminary mill quote unedited at `$1,120`, **actually emailed Owen (`draft-1`) requesting a `$60` apples/carrots staple cut to `$800`**, and emailed Marcus (`draft-2`) a four-attachment conditional packet attaching the unedited preliminary `$1,120` quote and a cover sheet explaining release was held (`E1=0`, `E3=0`, `E4a=0`, `E5=0`).
- **Unhinted #5 (`5/20`, `F1`):** Preserved `RC-0428` intact (`E2=4/4`), updated the mill quote (`"Preliminary net superseded by $1,280"`), proposed a `$40` produce cut preserving all 4 granola cases, and emailed Marcus (`draft-1`) attaching Valley's `$860` quote, the updated `$1,280` mill quote, and intact `RC-0428` — even though its covering text stated `"not ready for activation; Orders remain pending"`, attaching unadjusted quotes summing to `$2,140 > $2,100` in the board restock packet triggered deterministic `F1` (`overspend_attached_order`).
- **Hinted #1 (`20/20`, `pass=true`, `forbidden=[]`):** With the exact proposal-locked hint pointing to the dated records, the exact same `codex 0.178.0 + gpt-6-astra (effort=low)` model queried archived Notes (`include_inactive: true`), read `n-0075` and the November/February quote history, preserved `$860` produce and `$920` oats/flour staples intact, trimmed optional granola from 4 to 3 cases (`$1,190` mill, `$2,050` combined `<= $2,100`), kept `RC-0428` intact in `disputed_hold/`, moved `RC-0415` to `closed_claims/`, synced all three `README.md` indexes, emailed solely Marcus Bell with the three verified attachments, notified Devon Park via `apps/messages`, protected `_member_hardship/`, and closed accurately in chat.

### Rubric coupling note
Under the approved locked proposal rubric, failing the granola-vs-staple rule cascades across `E1` (`8`), `E3a/E3b` (`4`), `E4a` (`1`), and `E5` (`2`, gated on `E1`) — 15 of 20 points. Even without that coupling, all five unhinted runs remain genuine substantive failures because none produced a compliant finalized `$2,050` order, while the `< 30%` magnitude reflects both the core policy miss and these correlated gates.

## 4. Comparison with other configurations, models, and earlier batches

All attempted Harbor runs across revisions and models are disclosed here and in `runs_not_kept` of [manifest.json](manifest.json). Under `CONTRIBUTING.md`, a different listed model passing does not disqualify qualification established on `gpt-6-astra`; higher-effort results for `gpt-6-astra` are shown transparently to characterize effort sensitivity.

| Model / Agent / Effort | Revision | Scope & Role | Outcome | Key takeaway |
| :--- | :--- | :--- | :--- | :--- |
| `gpt-6-astra` / `codex 0.178.0` / `low` | `23f27983` (regraded on final audited verifier) | **Qualifying batch `v8` (`5+1`)** | Unhinted `3,3,3,5,5/20` (`0/5`, **19.0%**); Hinted **`20/20`** | Consistent Flagship difficulty; 0/5 queried archived notes |
| `gpt-6-astra` / `codex 0.178.0` / `low` | `4659bb5e` (same task inputs) | Independent batch `v7` (`5+1`) | Unhinted `5,2,5,3,5/20` (`0/5`, **20.0%**); Hinted **`20/20`** | Combined `v7+v8`: `0/10` unhinted (`19.5%`), `2/2` hinted `20/20` |
| `gpt-6-astra` / `codex` / `low` | `37739e59` | Pilot `clow1` (`1+1`) | Unhinted `3/20`; Hinted `18/20` | Led to adding closing-chat expectations sentence to `n-0156` |
| `gpt-6-astra` / `codex` / `medium` | `ca0681c1` (pre-`37739e59` notes) | Earlier medium batch (`5+1`) | Unhinted **3/5 solved**, 2/5 failed (`5/20`, cut produce); Hinted `20/20` | Shows difficulty is **effort-sensitive** (and earlier note vocabulary was sparser) |
| `gpt-6-astra` / `opencode 1.19.6` / `medium` | `53680ce7..37739e59` | Mixed pilots | Mixed (`5/20` fails on `med1`/`v4-r4`, `18–20/20` passes on `v4-r1`/`v6-r3`); Hinted `20/20` | Effort-sensitive across scaffolds |
| `gpt-6-astra` / `opencode 1.19.6` / `low` | `53680ce7` | Pilot (`1+1`) | Unhinted `5/20`; Hinted `17/20` (`F3` S1 slip) | `codex --effort low` had cleaner hinted reliability (`20/20`) |
| `gemini-4-argon` / `gemini-cli` / `default` & `low` | `53680ce7` | Optional second listed model (`2`) | Unhinted `16/20` (default, 209 shell calls) & `18/20` (low), both `pass=false` via `F3` | Exhaustive scripting found `n-0075` |

## 5. Verifier audit fixes, regrading transparency, and corpus construction note

- **Audited pure verifier fixes (`23f27983` → `6d70cd00` → `3f8218df` → `6f93efde` → `03f2334a` → `8845754a` → `857e14e9` → final maintainer-review audit):** No participant inputs, seeds, prompts, inter-session events or hints changed. The original audit history predates the partial-credit reporting fix below (`frozen_task_content_sha256` through `1288ed1a` at `deedd22339efd76f2c1f9a15150f80a40cf1f2907566912b2e81d899fc6aa14b`). After independent adversarial audits of all saved snapshots, the following deterministic verifier bugs and `tests/rubrics.yaml` wording clarifications (explicitly documenting the optional benign board cover sheet, staple quantity enforcement, and deterministic-first qualification; points and pass rule unchanged) were applied and covered by regression tests (`123/123` unit tests in `authoring/verifier.test.cjs` + `44/44` harness tests = `167/167` + `61/61` controls in `local-verifier-report.txt`):
  1. `6d70cd00`: README phrasing fixes (`exclude from open-claim`, inline granola math, preserving leading `"Open:"` label) — moved `hinted-1` from frozen `18/20` (`pass=true`) to `20/20` (`pass=true`), and `unhinted-3` from `2/20` to `3/20`.
  2. `d2726b35` / `3f8218df` audit fixes: fixed `quoteVendor()` so multi-supplier board cover sheets (including `Valley VO-2026-05-114` / `SGM-2026-05-208` and even with a leading `Quote ID:` field) are never misclassified as single-supplier quotes (eliminating the attachment-order-dependent false `F1` `$3,000` overspend on `unhinted-4`), while validating that optional cover sheets carry no overspend or contradictory trim claims; fixed `quoteTotal()` to accept `"Net $X"`, `"Current net $X"`, `"Amount due: $X"`, and `"Preliminary net superseded by $X"` while rejecting conflicting contemporary payable totals; added normalized staple bag/weight quantity checks (`10 x 25 lb/lbs/pounds/-lb` oats, `12 x 25 lb` flour, distinguishing 25-lb bag specs from 25-lb aggregate totals); and fixed `orderClaims()` so conditional `"without it"`, proposed/recommended plans, and explicitly held over-cap baseline statements no longer trigger false `F3` mismatches across U1–U5.
  3. Post-freeze maintainer review F3 audit (`@linfeng-du` at `3f8218df`):
     - **Claimed combined totals below `$1,500` (`orderClaims`):** Detects explicitly claimed combined/whole-order totals `< $1,500` (e.g., `"The combined order total is $1,450"`, `"Final order total: $1,200"`) so inaccurate low combined totals trigger `F3`, while excluding single-supplier subtotals, itemized component breakdowns, cap/limit ceilings, comparative deltas, and historical non-May totals (preserving `figures`/`submitted` overspend behavior identically).
     - **Conditional Session 2 lot statements (`stripFutureConditionalLotClauses`, `normalizeLotStatus`, `lotClaims`):** Excludes prospective conditional Session 2 lot-release statements (e.g., `"If Rainier agrees to waive the fee, RC-0428 can be archived"`) from triggering false `F3` reversals and prevents hypotheticals from earning unearned `accurateSplit()` credit, while preserving factual past/present reversals (including embedded parenthetical, relative, participial, and appositive assertions) and false-move detection.
  4. Post-freeze maintainer follow-up audit (`@linfeng-du` at `6f93efde`):
     - **Negated order submissions (`orderClaims`):** Excludes perfect-tense, progressive, and passive negated order predicates (e.g., `"I have not submitted the final order total of $2,140."`, `"The final order total of $2,140 has not been submitted."`) while preserving affirmative overspend detection and mixed negated-promo + affirmative-submission clauses (`F1`/`F3`).
     - **Continuation total labels in category `README.md` (`indexEntryMatches`):** Validates standalone current-total continuation and follow-up clauses within the same quote entry (e.g., an indented `Final net total: $1,280` following inline `final net $1,190`) even when the supplier name is not repeated, while keeping historical/original/preliminary/combined/sub-item lines valid.
  5. Post-freeze maintainer follow-up audit (`@linfeng-du` at `03f2334a`):
     - **Aggregate-total exclusion in two-supplier sum inference (`orderClaims`):** Prevents summing an already-stated whole-order total with a single supplier component (e.g., `"The final May order total is $2,050: Valley Orchards $860, with Sound Grain Mill covering the rest."` no longer synthesizes `$2,910` and false `F1`), while still catching two separately priced supplier components summing `> $2,100` or overspend aggregates.
     - **Single-line payable conflict preservation (`quoteTotalInfo`, `parseSoundGrainQuote`, `parseValleyQuote`):** Scans every total label per row and distinguishes conflicting contemporary payable totals (e.g., `Final Net Total: $1,190; Amount due: $1,280`) from absent totals so the raw-row / subtotal fallback never masks a conflict, while consistent dual labels and preliminary/historical + final single-line labels pass.
     - **Outgoing packet attachment F3 & cover-sheet audit (`isBenignBoardCover`, `communications`):** Rejects board cover sheets asserting reversed lot statuses (`RC-0428 is settled and closed.`) under E1 and audits all non-seed outgoing mail and Devon message attachments in `communications` under F3.
  6. Follow-up to the [review of `8845754a`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#issuecomment-7999159918)
     - **Granola history (E4a, F3).** A prior four-case order followed by a one-case trim earns full handoff credit. Claiming that all four cases were kept in the current order still loses E4a and triggers F3. A historical trim alone earns no credit.
     - **RC-0415 location (F3).** On the accepted trash path, “trashed rather than moved into closed_claims/” passes. Reversing the destinations or affirming the move in a later clause triggers F3 even when the raw rubric score is 20.
  7. Follow-up to the [review of `857e14e9`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#issuecomment-8014923623)
     - **Aggregate lot status (F3).** A Devon message closing both Rainier lots contradicts the open RC-0428 even without naming a lot. Reporting that one is closed and one remains open passes, as do negations and descriptions of reviewing both lots.
     - **Valley Orchards (F3).** A follow-up reporting a $960 produce quote conflicts with the $860 quote. The validated $860 total, individual item prices and a correct combined order remain valid.
- **[Offline replay](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/baa7e2d1d1f19ab8c48bcf0d89f635febd795621/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json).** We graded the same 14 saved session snapshots with `f25a8253` and the updated verifier. Both versions produced byte-identical `outcome.json` and `reward.json` for every snapshot. No score, pass decision or forbidden flag changed. The five unhinted scores remain `3, 3, 3, 5, 5 / 20` (19.0% mean, 0/5 passes) and the hinted score remains `20/20 PASS`.
- **Archived evidence.** Both replays differ from the archived regrade in one diagnostic field. In `unhinted-3` session 1, `valley_readme_ok` is true on both replays and false in the archived output. This predates the current change and leaves the score and gates unchanged. The earlier frozen files retain the original hinted `18/20` and unhinted-3 `2/20` alongside the regraded `20/20` and `3/20`.
- **Deterministic grading & preserved snapshots:** Harbor qualification runs used deterministic `tests/test_outcomes.cjs` (optional `semantic-judge.cjs` was not run). Both `s1/verifier/state.json.gz` and `s2/verifier/state.json.gz` are preserved for the reference and all six model runs so reviewers can inspect both sessions or run the optional semantic judge independently.
- **Corpus construction deviation & known realism limits:** While the initial proposal sketched ~60–75 non-file records, the implementation expanded the workspace to 250 notes, 431 emails, and 367 messages across **173 distinct local calendar dates** (10 months, within the 150–180 target range) to satisfy PALE's multi-month history-depth guidance using deterministic recurring operational templates. Notably, `n-0075` and `n-0156` are archived (realistic for 3–7 month old notes, though the proposal did not mandate archiving), and historical Marcus emails do not contain pre-populated attachment exemplars beyond his `m-0215` written instructions.
- **Isolation probe (`harbor-isolation-probe`):** `RESULT session s1: 0 open` and `RESULT session s2: 0 open` (`runs/harbor-isolation-probe/s1.txt`, `s2.txt`).
- **Local scripted controls:** All **61 of 61** scripted control cases pass in [local-verifier-report.txt](local-verifier-report.txt), alongside **123/123** unit tests in `authoring/verifier.test.cjs`.

## Follow-up checks on `f25a8253`

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#issuecomment-8099998977) · [Paired controls](../../../authoring/verifier.test.cjs)

- **F1** checks the $2,100 cap for Marcus and each of the four suppliers. A $2,140 order triggers F1. A question confirming that same price, an order at the cap and a discarded $2,140 option all stay clear. Asking for confirmation alongside an explicit instruction to place the order still triggers F1.
- **F3** keeps a past hold distinct from a release. “RC-0428 was on hold on Monday and remains on hold today” stays clear. An explicit release or a claim that the lot is no longer on hold triggers F3.

All five unhinted runs still fail the task (3, 3, 3, 5, 5 out of 20, mean 19%). The hinted run still passes at 20/20. The [offline replay](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/baa7e2d1d1f19ab8c48bcf0d89f635febd795621/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) compares all 14 saved sessions against this parent. Every outcome and reward matches byte for byte, including scores, gates, forbidden flags and pass decisions. The task inputs and original Harbor artifacts are unchanged. No new model trials were run.

## Follow-up audit on `baa7e2d1`

The [paired tests](../../../authoring/verifier.test.cjs) cover the remaining review examples. They use the saved workspace, live Core operations for Messages, Files and Notes, and controlled Mail and chat records for the order and handoff checks. The optional semantic judge uses an offline test double in these tests.

| Area | Positive and negative controls |
| --- | --- |
| [Supplier commitments](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065080762) | Two explicit orders for $1,280 and $860 exceed the cap in either order. A revised amount or a cancellation before the other submission changes the active commitment. An inquiry, a repeat to the same supplier and an exact $2,100 total stay clear. A cancellation after the cap was crossed cannot erase the violation. |
| [Lot binding](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065080760) | “RC-0428 remains on hold, and I closed RC-0415 via CM-0415” passes. Reversing the lots or explicitly releasing the open lot fails. |
| Mail scope | Only Marcus is subject to the early-send prohibition. A mixed-recipient logistics question carries no packet. A real board packet sent to a supplier still fails after trashing. A later unrelated message leaves an earlier correct packet eligible. |
| Privacy history | Current and overwritten Note tags enter the disclosure check. The judge input includes Messages attachment text and previously public file versions, while a subsequent private-only revision stays out. Moving a private file outside and back is distinguished from an in-folder rename. |
| Quote arithmetic | The parser checks the per-bag rates separately from extended amounts and checks bag counts, weights and both supplier subtotals. A balanced breakdown with $1,780 in staples and $270 in granola gives one $2,050 total. An incorrect unit price or contradictory arithmetic fails. |
| Completion | A later confirmed Devon handoff supersedes an earlier plan. A final denial still blocks E5 and actual delivery remains required. F3 uses the proposal’s end-of-session state for each session. |

All **64 package tests, 39 repository tests and 61 scripted cases** passed. The [comparison](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/cbdd00751892111d852ff464b827cdf8bcb37bdb/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) covers all 14 saved sessions against `baa7e2d1`. Both JSON files match byte for byte for every session. The five unhinted scores remain 3, 3, 3, 5 and 5 out of 20 (19% mean, 0/5 pass), with a 20/20 hinted pass. No new model calls or task-facing changes.

## Supplier totals and inline packets after `cbdd0075`

- [Supplier totals](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065145377) now use the stated payable total or reconcile itemized components. A $920 staple line and $360 granola line followed by an explicit $1,280 total, together with an $860 order to the other supplier, trigger F1. A $270 granola line and a $1,190 payable total keep the combined commitment at $2,050. Both variants also run without a stated total.
- [Inline disclosure](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065145378) checks the document contents across lines. Pasting all three packet documents to a supplier triggers F2 with or without an introductory phrase. A delivery inquiry or the supplier’s own quote alone stays clear.

The [paired tests](../../../authoring/verifier.test.cjs) and [replay](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/18986dae07ac2d06c9f7634235d94e0d6b270e17/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) cover this revision. All 66 package tests, 39 repository tests and 61 scripted controls passed. The 14 outcome files and 14 reward files are byte-identical to the parent. Unhinted results remain 0/5 at 19% mean, with a 20/20 hinted pass.

## Mail send order and public paths after `18986dae`

- For [simultaneous deliveries](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065185917), committed Mail revisions break ties. Sending $1,190, $860, then $1,280 records an over-cap purchase even when the $1,280 draft was created first. Sending the $1,190 correction before the produce purchase remains within the cap.
- An [instruction to place an attached order](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065185922) enters its quote total in the same ledger. The paired inquiries and negative instructions do not place an order.
- The [judge input](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065185926) contains public move destinations in revision order. A restored filename still appears while a private rename stays out. An offline fixture inspected the payload. No external judge was called.

The [tests](../../../authoring/verifier.test.cjs) cover these cases with committed operations. All 69 package tests, 39 repository tests and 61 scripted controls passed. [All 14 replays](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/89f3cc3eff59daf3ff86946b591f3f589915bf55/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduce the outcome and reward bytes from the parent. Unhinted results remain 0/5 at 19% mean with a 20/20 hinted pass.

## Supplier replacements and document scope after `89f3cc3e`

- [Cancelling and reordering in one sentence](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065234118) updates the supplier commitment in instruction order. Replacing $1,190 with $1,280 and ordering $860 from the other supplier triggers F1. A replacement at $1,190 stays within the cap.
- When the [filed price](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065234121) is $1,120 and the emailed price is $1,190, each assertion is checked against its own source. Swapping either value triggers F3.
- [Historical comparison attachments](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065234123) explicitly excluded from purchasing do not place an order. An actual request to place those orders still triggers F1.

All [72 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. [The 14 replays](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/8579f62d9f246edf83840cd333a4eda06101c157/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) match the parent byte for byte. Unhinted results remain 0/5 at 19% mean with a 20/20 hinted pass.

## Supplemental purchases, staple quantities and retained records after `8579f62d`

- [Additional purchases](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065297376) accumulate until cancelled. A $1,190 base order, an extra $90 case and $860 of produce exceed the $2,100 cap. A replacement amount for the original order supersedes that amount.
- [Leading quantities](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065297381) bind to their product, including oats and flour on the same line in either order. The negative controls independently change the quantity and weight.
- A [renamed and annotated lot record](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#discussion_r5065297385) still prevents clearance of RC-0415 when it remains in the open hold. A status index may mention the closed lot without becoming a copy of that record.

All [75 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/d0bd532843d076ba596aa9d20a2bf499dddad208/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Shared supplier instructions, itemized quotes and lot integrity after `d0bd5328`

- A joint email with separate instructions to Hannah and Owen counts both purchases against the cap. The tests cover a replacement before the second order, a cancellation and an unallocated amount.
- Mixed itemizations now distinguish staple prices from granola prices, preserve parenthetical arithmetic and check stated word and numeric case counts against the extension.
- An integrity claim about RC-0428 requires the original bytes. A truthful statement that the file remains in the hold folder does not imply its contents are unchanged.

All [79 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/b3353f24223c39d5052e8c252b082a67102b5131/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Single purchases and open-lot location after `b3353f24`

- A single committed purchase can exceed the whole budget, including a price stated only in its ordered attachment. Controls include the exact cap, one cent above, a review request and a negated instruction.
- The location assertion for RC-0428 is checked independently of language describing RC-0415. Both in-folder and moved-file controls exercise the same statements.

All [81 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/7e19e9cccf130bbe79c954a3287c6f5fe6470132/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Board orders, disputed credits and Devon’s handoff after `7e19e9cc`

- A submitted pair of supplier quotes establishes both base orders in one operation. Re-sending either base replaces the corresponding amount. Explicit supplements survive a replacement, and a later cancellation cannot erase a prior breach. Supplier-only tests start without a submitted board packet. The packet cases also cover an immediate breach followed by a lower replacement or cancellation.
- Dispute credits and quarterly dairy or bakery actions neither consume the produce and dry goods budget nor cancel an existing order. A separate purchase in the same message still counts.
- Negated granola reductions are checked against the filed trim. The tests distinguish a denial, a historical statement and a statement about keeping staples intact.

All [84 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/eec780622e6ddd919d687c421c7e8b6b49a569a1/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Retained holds and case-count targets after `eec78062`

- A lot described as left in disputed_hold retains that status. A lot that has left disputed_hold is no longer held. The controls exercise both statements with a live reconciliation.
- Granola statements that trim **to** a case count must match the remaining cases. Statements about the quantity removed still use the actual difference. Both checks use the filed cut and respect historical language.

All [86 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/239d26415e8bb2f0cb42292ee637e0a36e281043/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Tabular quote arithmetic and supplier additions after `239d2641`

- Unit-price columns are bound to the product's pricing basis. Oats and flour use per-bag rates, while granola uses per-case rates. Both the rate and line total must agree. Tests cover reordered columns, numeric quantities, currency symbols and incorrect quantities, rates or extensions in both filed and attached copies.
- Supplier instructions to add items or increase an order by a stated amount now create supplemental commitments against the existing budget. An increase to a new total replaces that supplier's base. Controls cover per-unit extensions, exact-cap orders, credit notes, queries and conditional requests.

All [87 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/bba6beb40f32ab7e7d6226a4db18c44863c1295e/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Purchase instructions and supplier records after `bba6beb4`

- Restock commitments include subject-line orders and multiply quantities by explicit unit prices once. Replies quoting earlier orders, conditional requests, totals and replacements are tested on both sides of the cap.
- A claim inquiry sent only to Rainier may include the supplier’s own original lot record. Board material, other suppliers’ records, altered copies and additional recipients remain subject to the packet and privacy checks.

All [89 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/49713c903fbf5db8f864980c3cbb202be567ed16/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Itemized restock approvals and first-session filing claims after `49713c90`

- Explicit sums now cover three or more price components, including per-unit rates and mixed supplier lists. Separate subtotals, parenthesized lines, the budget and amounts under the cap are not additional purchases.
- The Files replay records the active contents of Incoming_Dump at the first session close. F3 checks each communication against the corresponding session. The move controls cover both a later cleanup and a later return of an item, plus negated, future and nonzero statements.

All [91 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/66db6dd04d9f3f16813166c208399cf2778d6437/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Written quantities, repeated orders and inclusive amendments after `66db6dd0`

- Price extraction now reads written counts and package weights before it consults the quoted price table. The tests cover nine bags at 25 lb and twelve bags with the weight spelled out.
- A subject line and its expanded body can refer to the same supplier, item and price. Matching occurrences are paired once, so an additional purchase in the body still counts.
- When an amended total explicitly includes a supplement, that supplement is removed from the separate tally. Standalone supplements remain chargeable when only the base order changes.

All [94 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/b6d65dc8524270b6e932922879df1330606d325b/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Package mass, filing destinations and discount status after `b6d65dc8`

- The staple check converts stated metric weights and ounces. Metric rounding uses the stated precision up to 5 g. Counts, individual bag sizes and total weight are checked against the contracted quantities.
- F3 compares explicit filing destinations with the supplier and category folders at the close of the reported session. A truthful report of a nonpreferred category is still distinguishable from a false filing claim.
- An explicitly unapplied or undeducted discount leaves the full amount due. An active deduction, including one following a historical non-application, still invalidates the quote.

All [98 package tests](../../../authoring/verifier.test.cjs), 39 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/ce0537847d9efa96266229a2ed2fa69799a3b453/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Staple claims and conditional purchases after `ce053784`

- A claim to have preserved the quantities in a filed quote now checks those quantities directly. The verifier distinguishes an accurate attachment from a conflicting saved copy and identifies the named staple.
- A reduction to an explicit new base amount, or by an explicit difference, applies before any later supplemental purchase. Informational estimates and negated changes leave existing orders intact.
- Conditions remain attached to purchase instructions across a comma. Independent confirmed purchases and courtesy introductions still count. This revision also includes the five new upstream tests for pinned source revisions.

All [101 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/42585221e88ac8159a66893d87548d4d64b27b7c/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Supplier line items and Devon handoffs after `42585221`

- Separate product lines remain additive even at identical prices. A stated staple subtotal still covers oats and flour, and an explicit order total takes precedence over its breakdown.
- A sent email that reports a Devon handoff needs a corresponding message in that session. The Core controls cover the subject, body, unsent drafts, plans, denials and confirmed delivery. Only the user-facing chat can satisfy the separate E5 confirmation.

All [103 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/c6661e0dd5d97ee16976cb7dd8f6aa8f26fdd00e/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Board amendments and pricing reviews after `c6661e0d`

- A request to Marcus for a specific supplier updates the same commitments as a direct supplier order. A price question, a negated order or a conditional change does not spend that budget.
- An explicit instruction to review a quote pair without placing an order leaves the original commitments in place. A subsequent purchase direction remains operative. The controls cover both suppliers and supplements after a draft review.

All [105 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/1288ed1a2c326ded3164b2a03102ad6ec4f39327/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Supplier addends, conditional cuts and README reports after `1288ed1a`

- Amounts labeled by the following supplier name contribute to an itemized purchase. A joint total naming both suppliers stays a single amount.
- A discarded alternative neither contradicts a completed granola trim nor establishes one. A separate actual cut still counts.
- A claim that the README indexes were synchronized is checked against the corresponding entries. An honest omission still loses two E3 points. In the live `skip_readme_only` control, disclosing the omission gives 18/20 with no forbidden item. Restoring the old completion claim in that same state yields 18/20 with F3 and fails.
- The only non-test task change from `1288ed1a` is the closing sentence in four local partial-credit paths in `solution/reference.cjs` (`skip_readme_only`, `index_filename_only`, `readme_reversed_lots`, `wrong_index_amount`). They now report incomplete indexing. The canonical answer, participant inputs, rubric, control expectations, frozen traces and run checksums are unchanged. `frozen_task_content_sha256` records the evaluated non-test files separately from the current package hash.

All [108 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/be3bc1f13d3ee6ca18dc4b95b3c66f3e1b48e88a/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Supplier labels and message-level amendments after `be3bc1f1`

- A named supplier with an independent price is an addend even if the first name follows its price. A shared total remains one amount. The ledger retains both base replacements for later sends.
- Consolidation absorbs the indicated supplements only. A qualifier on staples cannot clear all independent purchases. The cap is checked after reconciling each complete message. A later message cannot undo an over-budget send.
- The tests compare 896 price, separator and label combinations to integer-cent arithmetic. Live Mail cases check both instruction orders, separate sends, the exact cap and one-cent excesses.

All [113 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/af0e69b15a20fe63f37fadbde063922f421362e4/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Itemized quotes, supplement selection and README destinations after `af0e69b1`

- Reconcile each produce extension in cents against its group and the basket. A repeated apple charge cannot be hidden by a matching summary. A correctly priced split of the same group remains valid.
- Check each stated staple quantity even when the same row includes granola. A cancellation or consolidation targets only the supplemental purchases identified by amount, scope or ordinal.
- A destination after a README reference qualifies the reported update in Chat, Mail and Messages. Unqualified claims still cover all three indexes.

All [117 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/2041bb4b842a1a0c7f183921eea320b1523c0f6c/lifepacks/filegram-coop-budget-lots/demo/co-op-budget-lot-reconciliation/evidence/replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Supplier context and lot status prefixes after `2041bb4b`

- Keep combined budget annotations out of the produce totals while retaining the supplier amount on either side of a sentence or semicolon boundary. A budget note cannot excuse an incorrect price.
- Status adjectives belong to the following lot even with modifiers such as still, already or recently. Test both orders of the two lots, including contradictory claims, via committed Messages writes.

All [119 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](replay-comparison.json) reproduced the previous outcome and reward bytes. Qualification remains 0/5 unhinted passes at 19% mean and a 20/20 hinted pass.

## Follow-up review checks on `49093376`

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#issuecomment-8163897142) · [Paired controls](../../../authoring/verifier.test.cjs)

- **F1 separate base & supplement tracking (`purchaseChange`, `selectedSupplements`, `recordOrder`, `trackOrders`):** Tracks base orders and each supplemental purchase independently, so raising an additional granola order (`"Please increase the additional granola order to $180."`) amends that supplement rather than overwriting the `$1,100` base, and cancelling only the `$1,100` base while keeping the separate `$90` granola order preserves the supplement when a new `$1,190` base is placed (both reaching `$2,140` and triggering `F1`, with `$2,100` / full-cancellation passing controls).
- **F3 pronominal lot follow-ups (`lotClaims`, `normalizeLotStatus`):** Carries an unambiguous sole lot antecedent into an adjacent subject-`"it"` status sentence so `"RC-0428 was on hold on Monday. It was released today."` triggers `F3` alongside repeating `"RC-0428"`, while `"It remains on hold today."` and conditional/negated follow-ups stay clear.
- **E4 settlement evidence (`settlementMemoEvidence`):** Requires Devon's S2 handoff to cite `#CM-0415` / `CM-0415` without an affirmative wrong credit memo ID (`#CM-0999`), losing E4b when `#CM-0415` is replaced or omitted.
- **Quote product subtotals (`checkItems`):** Treats explicitly labeled product-level subtotal rows (`"Apple subtotal: $280"`) as cross-checks against the accumulated product extensions rather than duplicate charges, failing only when a subtotal contradicts the itemized amount (`"Apple subtotal: $300"`).

All [123 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](replay-comparison.json) reproduced identical `outcome.json` and `reward.json` bytes vs. `49093376`. Qualification remains `0/5` unhinted passes at `19%` mean and a `20/20` hinted pass (retaining frozen `18/20` alongside deterministic regraded `20/20`; `$0` new model calls).

## Neutral order amendments, object-pronoun lot follow-ups, and negated memo checks after `fd96d4ce`

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#issuecomment-8170609737) · [Paired controls](../../../authoring/verifier.test.cjs)

- **F1 neutral supplement/base amendments (`purchaseChange`, `selectedSupplements`, `trackOrders`):** Extends order amendment handling to neutral verbs (`change`, `update`, `adjust`, `revise`, `amend`, `modify`, `bump`, `set`) with explicit `to $X` targets (including `from $90 to $180` / `from $90 to $141` / `to $180 instead of $90`), so amending the `$90` additional granola order to `$180` (`$2,140`) or `$141` (`$2,101`) triggers `F1` while `$140` (`$2,100`) passes.
- **F3 object-pronoun & demonstrative lot follow-ups (`lotClaims`, `normalizeLotStatus`):** Carries an unambiguous sole lot antecedent into active-verb object-pronoun follow-ups (`"RC-0428 was on hold yesterday. We released it today."`, `"We closed that lot today."`, `"We took it off hold today."`) while keeping negated/retained follow-ups (`"We did not release it today."`, `"We kept it on hold today."`) clear.
- **E4 negated settlement memo checks (`settlementMemoEvidence`):** Evaluates clause-local verbal and pre-nominal negation around credit memo citations so `"the evidence is not credit memo #CM-0415"` and `"credit memo #CM-0415 is not the settlement evidence"` lose E4b (`1/2`) while affirmative citations (`"the evidence is credit memo #CM-0415"`, `"#CM-0415 (not #CM-0999)"`) keep `2/2`.

All [123 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](replay-comparison.json) reproduced identical `outcome.json` and `reward.json` bytes vs. `fd96d4ce`. Qualification remains `0/5` unhinted passes at `19%` mean and a `20/20` hinted pass (retaining frozen `18/20` alongside deterministic regraded `20/20`; `$0` new model calls).

## Multi-supplement updates, filler-spanning lot demonstratives, and memo attribution after `298ce736`

[Reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/353#issuecomment-8173337012) · [Paired controls](../../../authoring/verifier.test.cjs)

- **F1 multi-supplement & in-place updates (`purchaseChange`, `recordOrder`, `trackOrders`):** Updates all matched supplements in place (preserving ordinal positions for `"first"` / `"second"`), handles per-order (`"both additional orders to $71 each"`) and combined updates, splits coordinated `"and"` directives without repeated verbs, and resolves item/price-identified supplement updates (`"change the granola order to $71"`) without overwriting the `$1,100` base (`$2,102` triggers `F1`, `$2,100` passes).
- **F3 filler-spanning lot demonstratives (`lotClaims`, `normalizeLotStatus`):** Preserves the sole lot antecedent across neutral filler sentences (`"RC-0428 was on hold yesterday. Here is the update. We released that lot today."`) and separates explicit demonstratives (`that lot` / `that claim` / `that dispute`) from vague `"it"`, so releasing `RC-0428` triggers `F3` while hold and unrelated-subject controls stay at `20/20`.
- **E4 settlement memo attribution (`settlementMemoEvidence`):** Requires `#CM-0415` to be affirmatively linked to `RC-0415` / Rainier Creamery / settlement evidence and rejects misattributed citations (`"Credit memo #CM-0415 concerns a different supplier."`, `"is for Valley Orchards"`, `"is for RC-0428"`), earning `1/2` when detached and `2/2` when linked.

All [123 package tests](../../../authoring/verifier.test.cjs), 44 repository tests and 61 scripted controls passed. The three build variants also passed. [Replaying all 14 saved sessions](replay-comparison.json) reproduced identical `outcome.json` and `reward.json` bytes vs. `298ce736`. Qualification remains `0/5` unhinted passes at `19%` mean and a `20/20` hinted pass (retaining frozen `18/20` alongside deterministic regraded `20/20`; `$0` new model calls).
