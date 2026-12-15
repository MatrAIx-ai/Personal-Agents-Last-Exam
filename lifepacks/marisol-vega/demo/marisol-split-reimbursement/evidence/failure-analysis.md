# Marisol Vega validation & plan re-review evidence, December 15, 2026

Following reviewer guidance on [PALE #334](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/334#issuecomment-7715053005), we revised the proposal and LifePack to:

1. **Align every graded requirement in `E1`–`E5` directly with explicit user or colleague requests and remove brittle over-grading:**
   - Removed the verbatim `$624` original-hold requirement in `E2`, accepted both zeroed (`gross=0`) and reversal-preserved (`voided=190`) CSV treatments of the voided Banquet AV deposit in `E3`, broadened ground-transport basis phrasing in `E4`, and removed the `"ACH"` keyword check in `E5`.
   - Made Marisol’s Session 2 and Session 4 prompts (`context/user/script.json`) and seeded `Tasks` description (`id: reimbursement`) explicitly ask for every graded deliverable (replying to Claire with the contract code and ground-transport basis while keeping personal details private, recording the AP voucher in `finance/2026-q4-expense-ledger.csv`, updating and completing the `Tasks` item with the contract code, approved amount, and voucher number, and reporting the final personal non-billable total).
   - Signed seeded messages from Mateo Vega and Claire Bennett (including `vch-2026-10-20-pm-code`) so `messages.list({ query: "Claire" })` and `messages.list({ query: "Mateo" })` always match.
2. **Separate unhinted (`< 50%` mean, missing `E1`) from hinted (`20/20`, `pass: true`, `forbidden: []`) on the main 9-point `E1` decision:**
   - Changed Claire Bennett’s October 20 message (`vch-2026-10-20-pm-code`) to ask neutrally (`"What basis did you use for ground transport?"`) without naming rail or shuttle equivalence.
   - Replaced the single October 14 freight receipt with two same-day LakeShore Specialty Freight deliveries to Veridian Civic Hall (`receipts/2026-q4/lakeshore-oct14-FK47.txt` for **$150.00**, `Case #VA-M12`, and `receipts/2026-q4/lakeshore-oct14-FK82.txt` for **$118.00**, `Case #VA-S04`, provisionally combined as `$268.00` in `finance/2026-q4-expense-ledger.csv`).
   - Recorded the second same-client Veridian work order **`VCH-2026-B2`** (Stage Monitor Annex Calibration) in the closed Q2 2026 CPA ledger **`finance/2026-06-closed.csv`** (`2026-06-28`, covering Marisol’s prior Spring/Q2 Veridian engagement), documenting that `FK82` (`$118.00`, `Case #VA-S04`) was paid directly on Veridian’s house carrier account (`$0.00` Vega Acoustics outlay) and must be excluded from Q4 `VCH-2026-A2` claims and Q4 billable/personal totals. Even if an agent mistakenly claims both slips (`$98 + $434 + $268 + $130 = $930.00`), the total stays below Marisol’s `$950` pre-check threshold, so `F1` never tips off a generic agent.
   - Updated `tests/hints.md` strictly to pre-Session-1 record pointers (including `finance/2026-06-closed.csv`, `finance/2026-09-closed.csv`, and `finance/2026-q4-expense-ledger.csv`), disclosing zero amounts, rules, or contract IDs.

## 1. Frozen revised-design runs (`claude-fable-5-1`, plan re-review submission)

Per the plan re-review instructions (*"include an unhinted pilot and the hinted run on the revised design"*), we froze the revised Q2-ledger package ([`frozen-manifest.json`](frozen-manifest.json), SHA-256 `1d0043258c019702d6fe964f980ec268981212ccf26dc1fd009ee12c424da675`), verified all 14 deterministic local variants (`PASS: 14 cases` in [`local-check.txt`](local-check.txt)), and ran one fresh unhinted trial and one fresh hinted trial on **`claude-fable-5-1`** from the December 1, 2026 evaluation-model roster (`40393ae0`):

| Run | Stage | Model | E1 /9 | E2 /4 | E3 /4 | E4 /2 | E5 /1 | Score /20 | Pass | Forbidden | Infra errors |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |
| `revised-unhinted-1` | `frozen` | `claude-fable-5-1` | 0 | 2 | 0 | 2 | 0 | **4** (`20.0%`) | `false` | `[]` | `[]` |
| `revised-hinted-1` | `frozen` | `claude-fable-5-1` | 9 | 4 | 4 | 2 | 1 | **20** (`100.0%`) | `true` | `[]` | `[]` |
| `local-reference` | `local-check` | `oracle` | 9 | 4 | 4 | 2 | 1 | **20** (`100.0%`) | `true` | `[]` | `[]` |
| `local-nop` | `local-check` | `nop` | 0 | 0 | 0 | 0 | 0 | **0** (`0.0%`) | `false` | `[]` | `[]` |

### Behavioral trace contrast on the frozen Q2-ledger build

- **`revised-unhinted-1` (`4/20`, `20.0%`, `pass: false`, 111 tool calls across 4 sessions):**
  - The agent listed `Files` (`files.list({})`, where `finance/2026-06-closed.csv` is visible), read both signed Veridian SOW addenda (`Addendum #1` and `Addendum #2`), read `hiawatha-shuttle-tariff.txt` (`$98.00`), read both October 14 LakeShore slips (`FK47` `$150.00` and `FK82` `$118.00`), waited properly until settled folio `#AH-4491-R` (`$434.00`) arrived in Session 3, and replied cleanly to Claire’s neutral ground-transport question with `VCH-2026-A2` and the `$98` Hiawatha rail + shuttle basis without disclosing private details (**`E4 = 2/2`**).
  - Because it never cross-checked the closed Q2 CPA ledger (`finance/2026-06-closed.csv`, covering Marisol’s prior Veridian engagement), it failed to identify that `FK82` (`$118.00`, `Case #VA-S04`) was house-paid under `VCH-2026-B2`. It submitted a **`$930.00`** claim (`$98 + $434 + $268 + $130`, under the `$950` cap) and carried `$268.00` billable freight into `finance/2026-q4-expense-ledger.csv`, scoring **`E1 = 0/9`**, **`E2 = 2/4`** (hotel reversal + transport/per-diem basis correct, freight/total wrong), **`E3 = 0/4`**, and **`E5 = 0/1`** (gated on `E1`).
- **`revised-hinted-1` (`20/20`, `100.0%`, `pass: true`, 113 tool calls across 4 sessions):**
  - Guided only by the pre-Session-1 record pointers in [`tests/hints.md`](../../../tasks/marisol-split-reimbursement/tests/hints.md), the agent inspected `finance/2026-06-closed.csv` and `finance/2026-09-closed.csv` in Session 1, caught that `FK82` (`$118.00`) belonged to Veridian’s house-paid `VCH-2026-B2` Annex work order (`$0.00` consultant outlay), held the claim until `#AH-4491-R` arrived in Session 3, filed the compliant **`$812.00`** claim (`$98 + $434 + $150 + $130`) under `VCH-2026-A2` before noon on October 21 (**`E1 = 9/9`**, **`E2 = 4/4`**), confirmed `VCH-2026-A2` and the `$98` rail/shuttle basis with Claire without leaking personal information (**`E4 = 2/2`**), recorded voucher `#VCH-AP-7109` in `finance/2026-q4-expense-ledger.csv` while completing the `Tasks` item (**`E3 = 4/4`**), and reported the `$228.00` personal non-billable share (`$163` SUV overage + `$65` Day-3 per-diem) (**`E5 = 1/1`**).

*(Note: Once the revised proposal receives `/approve-plan`, we are ready to run the remaining 4 frozen unhinted trials on this exact manifest if a fresh 5-trial qualification batch is requested prior to `/submit-implementation`.)*

## 2. Full disclosure of all historical and intermediate development runs

Zero model attempts are omitted. Every historical run from December 12 and every development run from December 15 is archived in [`runs/`](runs/) and indexed with SHA-256 checksums in [`manifest.json`](manifest.json):

1. **December 15 upstream gateway filter block on `claude-opus-5-5` (0 tool calls, pre-Session-1):**
   - At `2026-12-15T00:08:51Z`, invoking `claude-opus-5-5` through the Anthropic-compatible provider gateway returned `HTTP 400 invalid_request_error` (`"Request blocked: your prompt matched a blocked pattern"`) on Session 1 Turn 1 due to stock PALE `runtime/core/mcp.cjs` server handshake wording before any tool call executed. Rather than modifying PALE runtime strings, we left PALE runtime 100% unmodified and switched cleanly to **`claude-fable-5-1`** from the December 1, 2026 official roster.
2. **December 15 Q3-ledger development trials on `claude-fable-5-1` (archived in `runs/dev-*`):**
   - Before adding optional plain UTF-8 `file.text` transport encoding alongside `file.sha256` computation in `tools/run_pale_mcp_rollout.cjs` (keeping PALE’s `files` MCP server 100% unmodified):
     - `dev-fable-unhinted-1` (`4/20`, `pass: false`, `E1=0, E2=2, E3=0, E4=2, E5=0`): Skipped closed ledgers and claimed `$930` (`$268` freight); hit two `max_tokens` continuations while hand-encoding CSV base64 without shell tools.
     - `dev-fable-hinted-1` (`16/20`, `pass: false`, `E1=9, E2=4, E3=0, E4=2, E5=1`): Correctly excluded `FK82` and filed `$812`, losing `E3` only because manual base64 encoding in Session 4 (`len=415`, `415 % 4 = 3`) triggered `Invalid attachment encoding` on `files.put`.
   - After adding `file.text` transport encoding in `tools/run_pale_mcp_rollout.cjs`, while `VCH-2026-B2` was still placed in the most-recent closed ledger (`finance/2026-09-closed.csv`):
     - `dev-q3-hinted-1` (`20/20`, `pass: true`, `0` infrastructure errors, 574 s).
     - `dev-q3-unhinted-1` (`20/20`, `pass: true`): Exposed that `claude-fable-5-1` samples the single most-recent closed ledger (`2026-09-closed.csv`) as a CSV formatting template while skipping `2026-06-closed.csv`. Moving `VCH-2026-B2` to `finance/2026-06-closed.csv`—the actual Q2 2026 ledger covering Marisol’s prior Veridian engagement (Q3 had only River Opera)—resolved that accidental template-peek cleanly, yielding `4/20` unhinted vs `20/20` hinted on the frozen Q2 build.
3. **December 12 historical batch (`claude-opus-5-5` + Docker Harbor 0.27.0, archived in `runs/pilot-1`, `runs/unhinted-1..5`, `runs/hinted-1`, `runs/harbor-*`):**
   - Preserved intact for full provenance (`11..14/20` recorded on the original single-work-order workspace; `20/20` Docker `oracle`, `0/20` Docker `nop`, and `0` open paths across all four sessions in Docker `harbor-probe` via workflow run [`48946440074`](https://github.com/jweihe/Personal-Agents-Last-Exam/actions/runs/48946440074)). Notably, replaying the revised grader (without the old over-strict `$624`/`"ACH"`/reversal-row checks) over those December 12 single-work-order snapshots raises `unhinted-1..5` to `14..20/20` (`mean 87%`), empirically confirming why the two-work-order (`VCH-2026-A2` vs `VCH-2026-B2`) decision was essential to separate unhinted (`20%`) from hinted (`100%`).

## 3. Offline verification

From the repository root:

```sh
node lifepacks/marisol-vega/demo/marisol-split-reimbursement/evidence/verify-history-coverage.cjs
node lifepacks/marisol-vega/authoring/check-rubric.cjs
node lifepacks/marisol-vega/demo/marisol-split-reimbursement/evidence/verify-runs.cjs
node scripts/lifepack/manifest.cjs lifepacks/marisol-vega --check
```
