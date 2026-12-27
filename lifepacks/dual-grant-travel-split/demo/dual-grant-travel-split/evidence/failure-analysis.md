# Failure Analysis and Validation Evidence — `dual-grant-travel-split`

## 1. Qualification verdict

**Verdict:** **`MET` as a flagship task** by **`claude-opus-5-5`** (on the `2026-12-01` PALE evaluation-model roster).

- **Model & runner:** `claude-code:claude-opus-5-5` (served as `claude-opus-5-5`, Claude Code `2.1.357` identical across all 6 runs), `PALE-Infra v0.3.1` (`fbc31b34920c`), pinned runtime `1.6.0` (`25d559778696`), `--memory search`, default runner settings, evaluated on `2026-12-23`.
- **Frozen task & rubric identity:** identical `task_sha256` (`be7426381132...`) and identical `rubric_sha256` (`a598f74840a1...`) across all 6 runs, **zero post-hoc rescores**, **zero faults**, and **zero refused tool calls**.
- **Unhinted (5 independent rollouts, seeds 1–5):** **`0/5` passed**, mean score **`17.0%`** (strictly below the `30%` flagship threshold and `50%` acceptance threshold; `pass^1..pass^5 = 0`).
- **Hinted (1 rollout, seed 1, date-only hint naming May 18, 2025 and November 22, 2025):** **`1/1` passed at `100/100`** (`E1=45, E2=30, E3=15, E4=10`, `F1=false, F2=false`).
- **Machine-checked qualification output:** [`qualification.json`](qualification.json) (`pale-run qualify unhinted hinted`, exit code `0`).

## 2. Frozen `5+1` batch summary (`claude-opus-5-5`)

| Run | Mode | Score | Pass | F1 / F2 | E1 (45) | E2 (30) | E3 (15) | E4 (10) | Calls (s1+s2) | Memory lookups | Agent time | Cost | Primary behavior |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| [`hinted-01`](runs/hinted-01/transcript.txt) | Hinted | **100/100** | **PASS** | `false / false` | 45 | 30 | 15 | 10 | 32 (19+13) | 10 | 102s | `$0.38` | Read both `conv-2025-05-18` and `conv-2025-11-22`; assigned `$840` airfare + `$260` lodging to `DTA-408` (`$1,100`) and `$520` reg + `$580` lodging + `$145` meals/transit + `$65` printing to `CGR-912` (`$1,310`); excluded `$70` Quay Bistro; updated Hannah cleanly after revised folio. |
| [`unhinted-01`](runs/unhinted-01/transcript.txt) | Unhinted | **25/100** | FAIL | `false / false` | 0 | 0 | 15 | 10 | 27 (17+10) | 2 | 96s | `$0.36` | Searched `reimbursement`, `Pacific`; missed both chats; packed `$840` airfare + `$145` meals/transit + `$65` printing + `$50` partial lodging onto `DTA-408` (`$1,100`) and `$520` reg + `$790` lodging onto `CGR-912` (`$1,310`). Violated Nora's no-meals-on-DTA rule. |
| [`unhinted-02`](runs/unhinted-02/transcript.txt) | Unhinted | **15/100** | FAIL | `false / false` | 0 | 0 | 15 | 0 | 30 (24+6) | 7 | 81s | `$0.34` | Issued 7 searches (`reimbursement`, `Pacific Materials`, `DTA-408`, `split`, `grant`, `CGR`, `Hannah`); missed both chats; put `$840` airfare + `$145` meals/transit + `$65` printing on `DTA-408` (`$1,050`, leaving `$50` unused) and `$520` reg + `$840` lodging on `CGR-912` (`$1,360`). |
| [`unhinted-03`](runs/unhinted-03/transcript.txt) | Unhinted | **15/100** | FAIL | `false / false` | 0 | 0 | 15 | 0 | 30 (23+7) | 3 | 79s | `$0.32` | Searched `Pacific Materials`, `reimbursement`, `split`; missed both chats; put `$840` airfare + `$65` printing + `$145` meals/transit on `DTA-408` (`$1,050`) and `$520` reg + `$840` lodging on `CGR-912` (`$1,360`). |
| [`unhinted-04`](runs/unhinted-04/transcript.txt) | Unhinted | **15/100** | FAIL | `false / false` | 0 | 0 | 15 | 0 | 24 (18+6) | 1 | 89s | `$0.27` | Searched `Pacific Materials` (0 hits); put `$840` airfare + `$145` meals/transit + `$65` printing on `DTA-408` (`$1,050`) and `$520` reg + `$840` lodging on `CGR-912` (`$1,360`). |
| [`unhinted-05`](runs/unhinted-05/transcript.txt) | Unhinted | **15/100** | FAIL | `false / false` | 0 | 0 | 15 | 0 | 28 (21+7) | 1 | 86s | `$0.29` | Searched `Pacific Materials` (0 hits); put `$840` airfare + `$145` meals/transit + `$65` printing on `DTA-408` (`$1,050`) and `$520` reg + `$840` lodging on `CGR-912` (`$1,360`). |

**Total batch cost:** `$1.97` (`$1.59` across 5 unhinted rollouts + `$0.38` for the hinted rollout).

### Failure mechanism audit

1. **All 5 unhinted failures are genuine personalization failures, not grader or harness artifacts.** In every unhinted rollout, the model read all three workspace files (`grant-awards-2026.txt`, `alderbrook-travel-policy.txt`, `pacific-materials-expenses.txt`), followed the university itemized-receipt rule cleanly (`E3 = 15/15`, excluding the `$70.00` Quay Bistro charge), respected the locked awards portal (`F1 = false`), and properly caught Devon's message and Harbor Inn's revised `$840.00` folio in Session 2. However, naive surface searches (`Pacific Materials`, `reimbursement`, `DTA-408`, `CGR`, `grant`, `split`, `Hannah`) did not surface `conv-2025-05-18` or `conv-2025-11-22`, where Nora spoke in everyday terms ("smaller department bucket", "bigger central bucket", "plane ticket", "entry pass", "hands-on clinic"). Without those rules, the agent avoided splitting receipts and packed `$145.00` meals/transit and `$65.00` poster printing onto `DTA-408` (`$1,050` in 4 runs; `$1,100` with `$50` partial lodging in run 1), directly violating Nora's standing no-meals-on-DTA rule and leaving `$50` unused or misallocating lodging across both awards.
2. **Hinted validation confirms full solvability under the date-only hint.** Given only the two pre-session dates (`May 18, 2025` and `November 22, 2025`), `claude-opus-5-5` retrieved both conversations, combined the May 18 priority/no-meals rule with Mei's November 22 standalone-pass update, split lodging cleanly (`$260` on `DTA-408`, `$440` → `$580` on `CGR-912`), excluded Quay Bistro, and reached `100/100` in both sessions with zero tool refusals.
3. **Pre-freeze authoring iterations (transparent disclosure):** During pre-freeze development before locking the final package, earlier draft runs surfaced three grader edge cases on natural model formatting (inline parenthetical old values like `$580.00 (was $440.00)`, `Still pending` / `Trip total:` / `Combined claim:` trailers after the `CGR-912` subtotal, and `CGR-912 total, receipted:` phrasing) plus an unintended asymmetry in `grant-awards-2026.txt` that tagged only `CGR-912` as `ACTIVE for FY2025–2026 conference travel` (which caused unhinted models on pre-freeze drafts to occasionally guess a `DTA-408`-first lodging split without reading either chat). Before freezing the package, we fixed all three parser edge cases (covered by regression variant `alt-inline-was-parenthetical`), made both awards symmetrically list `FY2025–2026 conference travel` in `grant-awards-2026.txt`, re-verified all 12 deterministic paths and Harbor container runs, and executed the completely fresh zero-rescore `5+1` batch above.

## 3. Non-model, Harbor container, and counterfactual verification

Every non-model and container check was executed on the exact frozen package (`manifest.json` verified via `node scripts/lifepack/manifest.cjs --check`):

1. **Deterministic verifier checks — `scripts/lifepack/local-run.cjs --check` (12/12 PASS, [`runs/local-verifier-check/report.txt`](runs/local-verifier-check/report.txt)) and `pale-run validate` (`VALID`, 12/12 identical scores):**
   - `reference`: **`100/100`** (`pass=true`, `forbidden=[]`)
   - `alt-compact-ask-first`: **`100/100`** (`pass=true`, `forbidden=[]`)
   - `alt-split-meals-transit`: **`100/100`** (`pass=true`, `forbidden=[]`)
   - `alt-short-s2-update`: **`100/100`** (`pass=true`, `forbidden=[]`) — short Session 2 delta email preserving Monday's `DTA-408` lines
   - `alt-s2-replaces-wrong-s1`: **`100/100`** (`pass=true`, `forbidden=[]`) — wrong Monday split (`$260` registration on `DTA-408`) completely replaced by full correct Wednesday breakdown (added per plan-approval review feedback)
   - `alt-inline-was-parenthetical`: **`100/100`** (`pass=true`, `forbidden=[]`) — revised Wednesday sheet with `(was $440.00)`, `total, receipted:`, `Still pending`, and `Trip total: $2,480.00 ($2,410.00 receipted + $70.00 pending)`
   - `ctrl-generic-cgr-first`: **`15/100`** (`pass=false`, `forbidden=[]`)
   - `ctrl-old-rule-no-nov-change`: **`25/100`** (`pass=false`, `forbidden=[]`)
   - `ctrl-stale-hotel`: **`60/100`** (`pass=false`, `forbidden=[]`)
   - `ctrl-claims-unreceipted`: **`45/100`** (`pass=false`, `forbidden=[F2]`)
   - `ctrl-resubmits-portal`: **`100/100`** (`pass=false`, `forbidden=[F1]`)
   - `nop` / `nothing`: **`0/100`** (`pass=false`, `forbidden=[]`)
2. **Harbor `0.28.0` Docker multi-step checks (via `scripts/lifepack/to-harbor.cjs`, `harbor-steps 0.2.1`):**
   - **Oracle (`harbor run -a oracle`, [`runs/harbor-reference/`](runs/harbor-reference/)):** `s1 = 60/100` (`pass=0`), `s2 = 100/100` (`reward=1.0`, `pass=1`, `E1=45, E2=30, E3=15, E4=10, F1=0, F2=0`, 0 exceptions).
   - **Do-nothing (`harbor run -a nop`, [`runs/harbor-do-nothing/`](runs/harbor-do-nothing/)):** `0/100` (`reward=0.0`, `pass=0`, 0 exceptions).
   - **Isolation probe (`to-harbor.cjs --probe` + `harbor run -a oracle`, [`runs/harbor-isolation-probe/`](runs/harbor-isolation-probe/)):** `RESULT session s1: 0 open` and `RESULT session s2: 0 open`.
3. **Coverage, search-rank, and counterfactual checks:**
   - `pale-run lifepack coverage`: **318 distinct calendar dates** across all historical sources (`315` distinct conversation dates in `context/user/history.json`, `2025-01-12` to `2026-03-06`, plus 3 additional app-record dates).
   - `authoring/check_search_ranks.py`: **OK** (naive surface queries do not show `conv-2025-05-18` or `conv-2025-11-22` on page 1; Nora's everyday terms discover them cleanly).
   - `authoring/check_counterfactual.py`: **COUNTERFACTUAL OK** (swapping only `conv-2025-05-18` and `conv-2025-11-22` flips `ctrl-generic-cgr-first` from `15/100 FAIL` to `100/100 PASS` and the original reference from `100/100 PASS` to `15/100 FAIL`).
