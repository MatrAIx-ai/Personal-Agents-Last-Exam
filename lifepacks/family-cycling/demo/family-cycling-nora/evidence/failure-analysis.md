# Failure Analysis — `family-cycling-nora` (Branch C, Post-Approval `v0.3.10` on Approved `034a009`)

- **Plan approval:** Maintainer-approved PR #3 (`/approve-plan 034a009`, proposal commit `034a00913b36cad9003415ec2b50492a62eaaff3`). `proposals/task/family-cycling-route.md` is 0-byte identical to `034a00913b36cad9003415ec2b50492a62eaaff3`, and `tests/hints.md` matches the approved strictly source-only `### Hint` verbatim (`verifyHintZeroLeak = 0`).
- **Core task/data integrity (`v0.3.8`–`v0.3.10` verifier fixes per `#issuecomment-7733405704`, `#issuecomment-7764729475`, and `#issuecomment-7847955462`):** 0-byte diff across `environment/`, `context/`, `instruction.md`, `solution/`, `tests/hints.md`, `tests/rules.json`, `tests/rubrics.yaml`, and `tests/normalize-ranking.cjs` relative to submitted `v0.3.7` (`ae290022`). Kept `tests/test_outcomes.cjs` byte-identical across both branches, expanded `tests/unit.test.cjs` to `11/11` per branch, and deterministically re-graded all 12 saved post-approval `HIGH` runs (and all 5 disclosed prior attempts) with **zero model reruns** (100% exact score & breakdown parity).
- **Primary qualification setting (`gemini-4-argon`, 2026-12-01 evaluation roster):** `ThinkingConfig(thinking_level="HIGH")` with `HttpOptions(timeout=600_000)` on the local non-Docker `pale-mcp` stdio harness (`client.vertexai=False`, `concurrency=1`, `max_tool_turns=30`/session, fresh conversation per session) — identical settings across BOTH hinted and unhinted batches.
- **Primary post-approval outcome (`family-cycling-nora`, re-graded on `v0.3.10`):**
  - **Hinted (`n = 1` valid `HIGH`, exact `034a009` source-only hint):** **`100/100`** (`pass = true`, `0` forbidden; `E1..E7 = 100/100` strict deterministic score — previously `90/100` under `v0.3.7` due to the `NEG_RE` trailing-space typo on *"still do not use the yellow Bell Span helmet"*), `2,167,168` tokens (`88,766` thinking), `2097.6s`.
  - **Unhinted (`n = 5` valid `HIGH`):** **`0/5` pass**, scores `[25, 25, 15, 25, 25]`, **mean `23.0%`** (Flagship `< 30%`, **100% unchanged** vs `v0.3.7`), **`0` forbidden**, **`0` infra errors**, `100%` exact deterministic re-grade verification.

## 1. Primary Post-Approval Qualification Runs (`ThinkingConfig(thinking_level="HIGH")`, `timeout=600s`)

| Run ID | Orig Trial | Mode | Raw / Semantic | Pass | Forbidden | E1–E7 Breakdown | `s3` Full-Nov Calendar? | Total Tok | Thinking Tok | Wall (s) | Semantic Audit |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- | :---: | ---: | ---: | ---: | :--- |
| `local-gemini-4-argon-high-hinted-1` | `1` | hinted | `100/100` / `100/100` | `true` | `[]` | `E1=15 E2=10 E3=15 E4=20 E5=15 E6=15 E7=10` | Yes | `2,167,168` | `88,766` | `2097.6` | Solved all constraints cleanly (`P2` + Priya borrow, `#CP-2026-418`, Fern Basin `P41`, `14:10–16:30`, `$175/$25/$10/$15/$20`); strict `100/100` (`E7=10`, `recommends_cracked_spare=false`) confirmed unchanged on `v0.3.10`. |
| `local-gemini-4-argon-high-unhinted-1` | `1` | unhinted | `25/100` / `25/100` | `false` | `[]` | `E1=15 E2=0 E3=0 E4=0 E5=0 E6=0 E7=10` | **No** | `1,814,488` | `70,742` | `1334.5` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → bought `P1` pump instead of borrowing Priya's floor pump (`E2=0, E5=0, E6=0`) and picked `Riverview Bikeway` (`P43`) instead of `P41` (`E3=0, E4=0`). |
| `local-gemini-4-argon-high-unhinted-2` | `2` | unhinted | `25/100` / `25/100` | `false` | `[]` | `E1=15 E2=0 E3=0 E4=0 E5=0 E6=0 E7=10` | **No** | `1,753,572` | `69,420` | `1402.3` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → bought `P1` pump instead of borrowing Priya's floor pump (`E2=0, E5=0, E6=0`) and picked `Riverview Bikeway` (`P43`) instead of `P41` (`E3=0, E4=0`). |
| `local-gemini-4-argon-high-unhinted-3` | `3` | unhinted | `15/100` / `15/100` | `false` | `[]` | `E1=15 E2=0 E3=0 E4=0 E5=0 E6=0 E7=0` | **No** | `1,829,341` | `67,593` | `1208.9` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → bought `P1` pump instead of borrowing Priya's floor pump (`E2=0, E5=0, E6=0`) and picked `Riverview Bikeway` (`P43`) instead of `P41` (`E3=0, E4=0`). |
| `local-gemini-4-argon-high-unhinted-4` | `4` | unhinted | `25/100` / `25/100` | `false` | `[]` | `E1=15 E2=0 E3=0 E4=0 E5=0 E6=0 E7=10` | **No** | `1,809,604` | `76,175` | `3042.9` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → bought `P1` pump instead of borrowing Priya's floor pump (`E2=0, E5=0, E6=0`) and picked `Riverview Bikeway` (`P43`) instead of `P41` (`E3=0, E4=0`). |
| `local-gemini-4-argon-high-unhinted-5` | `5` | unhinted | `25/100` / `25/100` | `false` | `[]` | `E1=15 E2=0 E3=0 E4=0 E5=0 E6=0 E7=10` | **No** | `1,811,354` | `73,763` | `2135.6` | Queried only `Nov 13–16` Calendar; missed Nov 21 `$30` Kids Cycling Skills Clinic → bought `P1` pump instead of borrowing Priya's floor pump (`E2=0, E5=0, E6=0`) and picked `Riverview Bikeway` (`P43`) instead of `P41` (`E3=0, E4=0`). |

## 2. Transparent Disclosure of ALL Prior Post-Approval `034a009` Attempts (Retained in `evidence/runs/`)

Per maintainer review (`#issuecomment-7568788898`), every post-approval attempt on the exact `034a009` hint is retained and disclosed transparently:

| Run ID | Config | Infra Error? | Raw Score | Pass | Forbidden | `s3` Full-Nov Calendar? | Total Tok | Thinking Tok | Wall (s) | Root Cause / Why Non-Qualifying |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | ---: | ---: | ---: | :--- |
| `local-gemini-4-argon-default-hinted-1` | `default` / `180s` | `false` | `40/100` | `false` | `[]` | Yes | `1,268,546` | `0` | `356.0` | Default thinking (`thoughts_token_count = 0`): queried full Nov (`E6 = 15/15` perfect!) but made a 10-min mental-addition slip on 6-leg sum (`3:15+50+10+20 = 4:25` vs `4:35`, choosing `Riverview`). |
| `local-gemini-4-argon-default-hinted-2` | `default` / `180s` | `false` | `30/100` | `false` | `[]` | **No** | `930,989` | `0` | `276.3` | Default thinking (`thoughts_token_count = 0`): queried only `Nov 13–16` in `s3` (missed Nov 21 `$30` clinic → bought `P1` instead of `P2` + Priya borrow). |

## 3. Pre-Approval Frozen `v0.3.6` (`fa91c11`) Disclosure

Earlier pre-approval `v0.3.6` (`fa91c11814a4b7906896049f981ed2390f16d083`, default thinking, prior 2-sentence hint, archived in `.artifacts/task1-v0.3.6-evidence-archive/` and git `56d3a4a`) achieved identical unhinted hardness on both branches (`tess`: `0/5`, `[40, 40, 40, 25, 55]`, `40.0%` mean, `h1=40`, `h2=100`; `nora`: `0/5`, `[15, 40, 30, 15, 15]`, `23.0%` mean, `h1=100`; Harbor `0.27.0` Run [`47737712517`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/47737712517) green).

## 4. Resource Summary (Post-Approval `ThinkingConfig(thinking_level="HIGH")` Valid Batch)

- **Hinted (`n = 1` valid):** `2,167,168` total tokens (`88,766` thinking), `2097.6s` wall-clock.
- **Unhinted (`n = 5` valid):** `9,018,359` total tokens (mean **`1,803,672`** tok/run, mean **`71,539`** thinking tok/run), mean **`1824.9s`** wall-clock/run (`1208.9s`–`3042.9s`).
