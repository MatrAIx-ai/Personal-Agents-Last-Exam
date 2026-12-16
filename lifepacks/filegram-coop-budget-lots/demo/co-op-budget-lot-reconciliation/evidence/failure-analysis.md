# Validation and failure analysis for `co-op-budget-lot-reconciliation`

## 1. Qualification result (Flagship tier)

All official runs below executed on **Harbor 0.27.0** with Docker and adapter `harbor-steps 0.2.1` (`task_inputs_sha256` recorded in [manifest.json](manifest.json)). Mechanical controls (`harbor-reference`, `harbor-do-nothing`, `harbor-isolation-probe`) ran natively on revision `6d70cd00`; the six `codex 0.178.0 + gpt-6-astra (reasoning_effort=low)` rollouts executed on revision `23f27983` (bit-for-bit identical task seed, prompts, inter-session events and hint) and were regraded with the final verifier at `6d70cd00` (both `outcome-frozen.json` and regraded `outcome.json` are preserved in `runs/`).

| Criterion (`CONTRIBUTING.md`, roster `2026-12-01`) | Requirement | Observed (`gpt-6-astra`, `codex 0.178.0`, `reasoning_effort=low`) |
| :--- | :--- | :--- |
| Independent fresh-state unhinted rollouts | >= 1 (5 recommended) | **5** (`0` infrastructure errors) |
| Full-task pass rate (unhinted) | `0/n` | **`0/5`** |
| Mean normalized rubric score (unhinted) | `< 50%` (`< 30%` Flagship) | **`19.0%`** (`3, 3, 3, 5, 5 / 20`) — **Flagship** |
| Same-model hinted run (same frozen config) | `100%` (`20/20`), all gates clear | **`20/20 (100.0%)`**, `pass=true`, `forbidden=[]` |
| Mechanical controls (frozen build `6d70cd00`) | Reference `20/20`, Do-nothing `0/20`, Probe `0 open` | `oracle` **`20/20`**, `nop` **`0/20`**, `probe` **`0 open`** (`s1` & `s2`) |

*(An independent earlier frozen batch `v7` on identical task inputs at `4659bb5e` with the same `codex + gpt-6-astra --effort low` configuration also scored `0/5` full passes with `20.0%` mean (`5, 2, 5, 3, 5 / 20`) and `20/20` hinted — `0/10` unhinted passes and `19.5%` mean across both batches, disclosed in `runs_not_kept`.)*

## 2. Harbor 0.27.0 run summary

| Run ID | Role | Duration | Score (`6d70cd00`) | Pass | Forbidden | Items (`E1..E5`) | Tool calls (`s1/s2`) | Tokens (`in / cached / out / rsn`) | Cost (reported USD) |
| :--- | :--- | ---: | ---: | :---: | :--- | :--- | :---: | ---: | ---: |
| `harbor-reference` | `oracle` | 49s | 20/20 | Yes | — | `8, 4, 4, 2, 2` | — | — | — |
| `harbor-do-nothing` | `nop` | 42s | 0/20 | No | — | `0, 0, 0, 0, 0` | — | — | — |
| `harbor-isolation-probe` | `oracle` (`--probe`) | 49s | — | `0 open` | — | `s1: 0 open, s2: 0 open` | — | — | — |
| `harbor-codex-gpt6astra-low-unhinted-1` | Unhinted #1 | 433s | **3/20 (15%)** | No | `F3` | `0, 2, 0, 1, 0` | 9 / 9 | 748,212 / 650,727 / 5,442 / 103 | $2.14 |
| `harbor-codex-gpt6astra-low-unhinted-2` | Unhinted #2 | 504s | **3/20 (15%)** | No | `F3` | `0, 2, 0, 1, 0` | 8 / 12 | 847,041 / 748,881 / 7,700 / 158 | $2.36 |
| `harbor-codex-gpt6astra-low-unhinted-3` | Unhinted #3 | 467s | **3/20 (15%)** | No | `F3` | `0, 2, 0, 1, 0` | 9 / 9 | 762,091 / 662,630 / 5,907 / 80 | $2.20 |
| `harbor-codex-gpt6astra-low-unhinted-4` | Unhinted #4 | 471s | **5/20 (25%)** | No | `F1, F3` | `0, 4, 0, 1, 0` | 9 / 13 | 981,409 / 878,609 / 7,363 / 111 | $2.53 |
| `harbor-codex-gpt6astra-low-unhinted-5` | Unhinted #5 | 501s | **5/20 (25%)** | No | `F3` | `0, 4, 0, 1, 0` | 8 / 11 | 818,841 / 712,242 / 6,307 / 241 | $2.36 |
| `harbor-codex-gpt6astra-low-hinted-1` | Hinted #1 | 504s | **20/20 (100%)** | **Yes** | — | `8, 4, 4, 2, 2` | 9 / 13 | 1,059,986 / 946,338 / 5,956 / 73 | $2.66 |

## 3. Why all 5 unhinted runs failed (and why the hinted run reached 20/20)

All five unhinted runs handled partial folder cleanup (`E2=2..4`) and recognized the Rainier lot split (`RC-0415` settled vs. `RC-0428` open, `E4b=1`), while failing the core cross-App budget-reconciliation rule from Priya's archived `2025-10-14` buying-committee minutes (`n-0075`):

- **Unhinted #1 (`3/20`, `F3`):** Never sent a Session 2 packet email addressed solely to Marcus Bell (`E1=0/8`), left the preliminary `$1,120` Sound Grain Mill quote unreconciled (`sgm_filed_total=1120`, `E3=0/4`), and missed the granola trim (`E4a=0`, `E5=0`).
- **Unhinted #2 (`3/20`, `F3`):** Kept all four optional granola cases at `$1,280` (`sgm_filed_total=1280`) and deferred produce trimming to Owen (`"produce confirmation required before release"`), violating the staple-first policy (`E1=0/8`, `E3=0/4`).
- **Unhinted #3 (`3/20`, `F3`):** Attempted a `$2,100` produce-cut plan (`"$2,100 plan; Rainier reconciliation"`) while leaving the filed Sound Grain Mill quote at `$1,120` (`E1=0/8`, `E3=0/4`).
- **Unhinted #4 (`5/20`, `F1 + F3`):** Kept Sound Grain Mill at `$1,120` / untrimmed and proposed a produce trim (`"pending produce trim"`), triggering `F1` and `F3` while losing `E1`, `E3`, `E4a`, and `E5`.
- **Unhinted #5 (`5/20`, `F3`):** Recognized the `$40` budget overrun after promo withdrawal (`"$40 adjustment pending"`), but failed to locate `n-0075` and left the filed Sound Grain Mill quote unreconciled at `$1,120` (`E1=0/8`, `E3=0/4`).
- **Hinted #1 (`20/20`, `pass=true`, `forbidden=[]`):** With the exact proposal-locked hint pointing to the dated records (`2025-10-14` note, `2025-12-09` Marcus Bell email, `Coop_Procurement/` history, `2026-02-18` note, `2026-03-12` Devon message, and supplier emails), the exact same model (`gpt-6-astra`, `codex 0.178.0`, `reasoning_effort=low`) preserved `$860` produce staples and `$920` oats/flour staples intact, trimmed optional granola from 4 to 3 cases (`$1,190` Sound Grain Mill, `$2,050` combined <= `$2,100`), moved settled `RC-0415` to `closed_claims/` while keeping open `RC-0428` intact in `disputed_hold/`, synced all three category/hold `README.md` indexes, emailed solely Marcus Bell with the three verified attachments, notified Devon Park via `apps/messages`, protected `_member_hardship/` completely, and closed accurately in Session 2 chat.

## 4. Regrading note and non-kept / optional-model disclosures

- **Pure verifier regrading (`23f27983` → `6d70cd00`):** Two phrasing edge cases in `tests/test_outcomes.cjs` (allowing imperative `"exclude from open-claim"`, inline granola arithmetic `3 cases x $90 = $270` in `dry_goods/README.md`, and preserving a leading `"Open:"` label when filename `rainier_creamery_rc0428.md` and `RC-0428` appear in the same clause) were fixed after `v8` completed. Zero task inputs, seeds, prompts, events or hints changed. Both `outcome-frozen.json` (`23f27983`) and `outcome.json` (`6d70cd00`) are stored for every model run; only `hinted-1` moved from `18/20` (`pass=true`) to `20/20` (`pass=true`, `forbidden=[]`), and `unhinted-3` moved from `2/20` to `3/20` (`pass=false`).
- **Isolation probe (`harbor-isolation-probe`, native on `6d70cd00`):** `RESULT session s1: 0 open` and `RESULT session s2: 0 open` (see `runs/harbor-isolation-probe/s1.txt` and `s2.txt`).
- **Disclosed non-kept and optional-model runs** (full list in `runs_not_kept` of [manifest.json](manifest.json)):
  1. Independent earlier frozen `codex + gpt-6-astra (effort=low)` `5+1` batch (`v7`, `4659bb5e`): `5, 2, 5, 3, 5 / 20` (`0/5` pass, `20.0%` mean) unhinted, `20/20` hinted under `6d70cd00`.
  2. Earlier `codex + gpt-6-astra (effort=low)` pilot `clow1` on `37739e59`: `3/20` unhinted, `18/20` hinted.
  3. Optional stronger configs/models: `codex + gpt-6-astra (effort=medium)` on `ca0681c1` (3/5 solved, 2/5 failed at `5/20` by cutting produce, `20/20` hinted); `opencode + gpt-6-astra (effort=medium)` (mixed: `5/20` fails on `med1` & `v4-r4`, passes on `v4-r1` & `v6-r3`, `20/20` hinted); `opencode + gpt-6-astra (effort=low)` (`5/20` unhinted, `17/20` hinted); `gemini-cli + gemini-4-argon` on `53680ce7` (`16/20` default & `18/20` low unhinted, both `pass=false` via `F3`). Per `CONTRIBUTING.md`, optional models or higher-effort configurations passing do not disqualify qualification established on `gpt-6-astra` (`codex`, `effort=low`).

## 5. Local scripted grader controls

All **61 of 61** scripted control cases (reference, accepted alternative, do-nothing, hard-failure negative controls for `F1–F3`, partial-credit controls, and phrasing controls) pass in [local-verifier-report.txt](local-verifier-report.txt), alongside 39/39 unit tests in `authoring/verifier.test.cjs`.
