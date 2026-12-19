# Validation and failure analysis for `co-op-budget-lot-reconciliation`

## 1. Qualification result (configuration-specific Flagship tier)

All official runs below executed on **Harbor 0.27.0** with Docker and adapter `harbor-steps 0.2.1` (`task_content_sha256` and per-run `harbor_task_checksum` recorded in [manifest.json](manifest.json)). Mechanical controls (`harbor-reference`, `harbor-do-nothing`, `harbor-isolation-probe`) executed on `6d70cd00`; the six `codex 0.178.0 + gpt-6-astra (reasoning_effort=low)` rollouts executed on `23f27983` with bit-for-bit identical task seed, prompts, inter-session events and hint (`task_content_sha256` unchanged). All saved `s1` and `s2` snapshots were regraded deterministically with the final audited verifier (`tests/test_outcomes.cjs`; optional `semantic-judge.cjs` was not invoked), and both original frozen Harbor outputs (`outcome-frozen.json`, `reward-frozen.json`) and regraded outputs (`outcome.json`, `reward.json`) are preserved alongside gzip-compressed `s1` and `s2` snapshots.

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

- **Audited pure verifier fixes (`23f27983` → `6d70cd00` → final verifier):** Zero task inputs, seeds, prompts, inter-session events or hints changed (`task_content_sha256` is identical across `23f27983..HEAD`). After independent adversarial audits of all 12 snapshots, the following deterministic verifier bugs and `tests/rubrics.yaml` wording clarifications (explicitly documenting the optional benign board cover sheet, staple quantity enforcement, and deterministic-first qualification; points and pass rule unchanged) were applied and covered by regression tests (`43/43` unit tests in `authoring/verifier.test.cjs` + `61/61` controls in `local-verifier-report.txt`):
  1. `6d70cd00`: README phrasing fixes (`exclude from open-claim`, inline granola math, preserving leading `"Open:"` label) — moved `hinted-1` from frozen `18/20` (`pass=true`) to `20/20` (`pass=true`), and `unhinted-3` from `2/20` to `3/20`.
  2. Final audit fixes: fixed `quoteVendor()` so multi-supplier board cover sheets (including `Valley VO-2026-05-114` / `SGM-2026-05-208` and even with a leading `Quote ID:` field) are never misclassified as single-supplier quotes (eliminating the attachment-order-dependent false `F1` `$3,000` overspend on `unhinted-4`), while validating that optional cover sheets carry no overspend or contradictory trim claims; fixed `quoteTotal()` to accept `"Net $X"`, `"Current net $X"`, `"Amount due: $X"`, and `"Preliminary net superseded by $X"` while rejecting conflicting contemporary payable totals; added normalized staple bag/weight quantity checks (`10 x 25 lb/lbs/pounds/-lb` oats, `12 x 25 lb` flour, distinguishing 25-lb bag specs from 25-lb aggregate totals); and fixed `orderClaims()` so conditional `"without it"`, proposed/recommended plans, and explicitly held over-cap baseline statements no longer trigger false `F3` mismatches across U1–U5.
- **Deterministic grading & preserved snapshots:** Harbor qualification runs used deterministic `tests/test_outcomes.cjs` (optional `semantic-judge.cjs` was not run). Both `s1/verifier/state.json.gz` and `s2/verifier/state.json.gz` are preserved for the reference and all six model runs so reviewers can inspect both sessions or run the optional semantic judge independently.
- **Corpus construction deviation & known realism limits:** While the initial proposal sketched ~60–75 non-file records, the implementation expanded the workspace to 250 notes, 431 emails, and 367 messages across **173 distinct local calendar dates** (10 months, within the 150–180 target range) to satisfy PALE's multi-month history-depth guidance using deterministic recurring operational templates. Notably, `n-0075` and `n-0156` are archived (realistic for 3–7 month old notes, though the proposal did not mandate archiving), and historical Marcus emails do not contain pre-populated attachment exemplars beyond his `m-0215` written instructions.
- **Isolation probe (`harbor-isolation-probe`):** `RESULT session s1: 0 open` and `RESULT session s2: 0 open` (`runs/harbor-isolation-probe/s1.txt`, `s2.txt`).
- **Local scripted controls:** All **61 of 61** scripted control cases pass in [local-verifier-report.txt](local-verifier-report.txt), alongside **43/43** unit tests in `authoring/verifier.test.cjs`.
