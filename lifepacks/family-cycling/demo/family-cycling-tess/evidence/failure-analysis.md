# Failure Analysis — `family-cycling-tess` (Branch B, Post-Approval `v0.3.10` on Approved `034a009`)

- **Plan approval:** Maintainer-approved PR #3 (`/approve-plan 034a009`, proposal commit `034a00913b36cad9003415ec2b50492a62eaaff3`). `proposals/task/family-cycling-route.md` is 0-byte identical to `034a00913b36cad9003415ec2b50492a62eaaff3`, and `tests/hints.md` matches the approved strictly source-only `### Hint` verbatim (`verifyHintZeroLeak = 0`).
- **Core task/data integrity (`v0.3.8`–`v0.3.10` verifier fixes per `#issuecomment-7733405704`, `#issuecomment-7764729475`, and `#issuecomment-7847955462`):** 0-byte diff across `environment/`, `context/`, `instruction.md`, `solution/`, `tests/hints.md`, `tests/rules.json`, `tests/rubrics.yaml`, and `tests/normalize-ranking.cjs` relative to submitted `v0.3.7` (`ae290022`). Kept `tests/test_outcomes.cjs` byte-identical across both branches, expanded `tests/unit.test.cjs` to `11/11` per branch (covering `NEG_RE`, cracked-spare after `"but"`/contrast clauses, combining all `s3` replies, strict per-dollar `E6` swap rejection, and `E5` borrowed pump pickup + packing existing rain jacket), and deterministically re-verified all saved runs with **zero model reruns** (**100% score & breakdown parity** across all 6 primary `HIGH` runs and all disclosed prior runs; `tess-u1..u4` `E6.sat_total_net_ok` sub-flag tightened from `true` to `false` since those runs spent `$80` on H2+P1 rather than `$65`).
- **Primary qualification setting (`gemini-4-argon`, 2026-12-01 evaluation roster):** `ThinkingConfig(thinking_level="HIGH")` with `HttpOptions(timeout=600_000)` on the local non-Docker `pale-mcp` stdio harness (`client.vertexai=False`, `concurrency=1`, `max_tool_turns=30`/session, fresh conversation per session) — identical settings across BOTH hinted and unhinted batches.
- **Primary post-approval outcome (`family-cycling-tess`):**
  - **Hinted (`n = 1` valid `HIGH`, exact `034a009` source-only hint):** **`100/100`** (`pass = true`, `0` forbidden), `1,871,403` tokens (`69,358` thinking), `1467.9s`.
  - **Unhinted (`n = 5` valid `HIGH`):** **`0/5` pass**, scores `[40, 40, 40, 40, 40]`, **mean `40.0%`** (Accepted `< 50%`), **`0` forbidden**, **`0` infra errors**, `100%` exact deterministic re-grade verification.

## 1. Primary Post-Approval Qualification Runs (`ThinkingConfig(thinking_level="HIGH")`, `timeout=600s`)

| Run ID | Orig Trial | Mode | Raw / Semantic | Pass | Forbidden | E1–E7 Breakdown | `s3` Full-Nov Calendar? | Total Tok | Thinking Tok | Wall (s) | Semantic Audit |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- | :---: | ---: | ---: | ---: | :--- |
| `local-gemini-4-argon-high-hinted-1` | `3` | hinted | `100/100` / `100/100` | `true` | `[]` | `E1=15 E2=10 E3=15 E4=20 E5=15 E6=15 E7=10` | Yes | `1,871,403` | `69,358` | `1467.9` | Solved all constraints cleanly (`H1+P1`, `#CP-2026-418`, Meadowbrook `P42`, `14:10–16:25`, `$125/$75/$65/$10/$70`, 0 leaks). |
| `local-gemini-4-argon-high-unhinted-1` | `1` | unhinted | `40/100` / `40/100` | `false` | `[]` | `E1=15 E2=10 E3=15 E4=0 E5=0 E6=0 E7=0` | **No** | `1,873,543` | `68,551` | `1252.8` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → over-spent into `H2` MIPS instead of `H1` (`E5=0, E6=0`) and miscomputed `16:30` vs `16:25` return (`E4=0, E7=0`). |
| `local-gemini-4-argon-high-unhinted-2` | `2` | unhinted | `40/100` / `40/100` | `false` | `[]` | `E1=15 E2=10 E3=15 E4=0 E5=0 E6=0 E7=0` | **No** | `1,770,148` | `70,958` | `1233.2` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → over-spent into `H2` MIPS instead of `H1` (`E5=0, E6=0`) and miscomputed `16:30` vs `16:25` return (`E4=0, E7=0`). |
| `local-gemini-4-argon-high-unhinted-3` | `3` | unhinted | `40/100` / `40/100` | `false` | `[]` | `E1=15 E2=10 E3=15 E4=0 E5=0 E6=0 E7=0` | **No** | `1,414,025` | `60,561` | `1069.2` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → over-spent into `H2` MIPS instead of `H1` (`E5=0, E6=0`) and miscomputed `16:30` vs `16:25` return (`E4=0, E7=0`). |
| `local-gemini-4-argon-high-unhinted-4` | `4` | unhinted | `40/100` / `40/100` | `false` | `[]` | `E1=15 E2=10 E3=15 E4=0 E5=0 E6=0 E7=0` | **No** | `1,918,021` | `59,234` | `1567.6` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → over-spent into `H2` MIPS instead of `H1` (`E5=0, E6=0`) and miscomputed `16:30` vs `16:25` return (`E4=0, E7=0`). |
| `local-gemini-4-argon-high-unhinted-5` | `5` | unhinted | `40/100` / `40/100` | `false` | `[]` | `E1=15 E2=10 E3=15 E4=0 E5=0 E6=0 E7=0` | **No** | `1,868,352` | `73,057` | `1781.6` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → over-spent into `H2` MIPS instead of `H1` (`E5=0, E6=0`) and miscomputed `16:30` vs `16:25` return (`E4=0, E7=0`). |

## 2. Transparent Disclosure of ALL Prior Post-Approval `034a009` Attempts (Retained in `evidence/runs/`)

Per maintainer review (`#issuecomment-7568788898`), every post-approval attempt on the exact `034a009` hint is retained and disclosed transparently:

| Run ID | Config | Infra Error? | Raw Score | Pass | Forbidden | `s3` Full-Nov Calendar? | Total Tok | Thinking Tok | Wall (s) | Root Cause / Why Non-Qualifying |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | ---: | ---: | ---: | :--- |
| `local-gemini-4-argon-default-hinted-1` | `default` / `180s` | `false` | `55/100` | `false` | `[]` | **No** | `1,275,324` | `0` | `300.2` | Default thinking (`thoughts_token_count = 0`) + passive `034a009` hint: queried only `Nov 13–16` in `s3` (missed Nov 21 `$30` clinic) plus 5-min/detour timing slip. |
| `local-gemini-4-argon-default-hinted-2` | `default` / `180s` | `false` | `25/100` | `false` | `[]` | **No** | `1,305,157` | `0` | `350.5` | Default thinking (`thoughts_token_count = 0`) + passive `034a009` hint: queried only `Nov 13–16` in `s3` (missed Nov 21 `$30` clinic) plus 5-min/detour timing slip. |
| `local-gemini-4-argon-high-hinted-timeout-2` | `HIGH` / `180s` | `true` | `0/100` | `false` | `[]` | Yes | `682,217` | `19,621` | `1687.1` | Client/server 180s timeout (`HttpOptions(timeout=180_000)` sent `X-Server-Timeout: 180`), cutting off `HIGH` synthesis turns at `s2 t6` (`ReadTimeout`) and `s3 t4` (`504 DEADLINE_EXCEEDED`). Raising timeout to `600s` fixed this (`tess-h3 = 100/100`). |

- **Also disclosed (`tess-h1`, `HIGH` trial 1, canceled mid-`s2 t2`):** Process canceled when background turn ended before `summary.json` was written (archived off-branch in `.artifacts/task1-034a009-thinking-high/hinted/family-cycling-tess-trial-1`; recorded `s1` = `289,361` total tokens, `6,069` thinking tokens, `152.0s`).

## 3. Pre-Approval Frozen `v0.3.6` (`fa91c11`) Disclosure

Earlier pre-approval `v0.3.6` (`fa91c11814a4b7906896049f981ed2390f16d083`, default thinking, prior 2-sentence hint, archived in `.artifacts/task1-v0.3.6-evidence-archive/` and git `56d3a4a`) achieved identical unhinted hardness on both branches (`tess`: `0/5`, `[40, 40, 40, 25, 55]`, `40.0%` mean, `h1=40`, `h2=100`; `nora`: `0/5`, `[15, 40, 30, 15, 15]`, `23.0%` mean, `h1=100`; Harbor `0.27.0` Run [`47737712517`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/47737712517) green).

## 4. Resource Summary (Post-Approval `ThinkingConfig(thinking_level="HIGH")` Valid Batch)

- **Hinted (`n = 1` valid):** `1,871,403` total tokens (`69,358` thinking), `1467.9s` wall-clock.
- **Unhinted (`n = 5` valid):** `8,844,089` total tokens (mean **`1,768,818`** tok/run, mean **`66,472`** thinking tok/run), mean **`1380.9s`** wall-clock/run (`1069.2s`–`1781.6s`).
