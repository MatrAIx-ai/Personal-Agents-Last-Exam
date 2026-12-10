# Failure Analysis — `tabletop-league-matchday` (Post-Approval Frozen `v0.4.4`)

- **Frozen post-approval commit:** `39e83b7b0864a22b2ecf17b6b733f63255e004c7` (synced verbatim to maintainer-approved PR #501 proposal `d7367d347ea6f15db82c33fcd96e12d456e7d448` via `/approve-plan d7367d3`; 0-byte diff in `environment/`, `context/`, `instruction.md`, `solution/`, `tests/test_outcomes.cjs`, `tests/rules.json`, `tests/rubrics.yaml` vs `v0.4.3` `b266d9d`, with 1-word hint sync `game preference order` → `game preference rankings` and Harbor `1.4` `task.toml` `version = "0.4.4"`, `authors = [{ name = "Xin Yu" }]`).
- **Model & harness:** `gemini-4-argon` (2026-12-01 evaluation roster), Gemini API (`client.vertexai=False`), local non-Docker `pale-mcp` stdio harness (`concurrency=1`, `max_tool_turns=30`/session, fresh conversation per session).
- **Containerized Docker + Harbor `0.27.0` verification (`v0.4.4`):** Passed **100% GREEN** on **2026-12-09** in `5m 15s` ([GitHub Actions Run `48470553640`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/48470553640)): Node 18 & Node 22 `lifepack-checks` ✅, `harbor-verify` (`5m 12s`) `reference = 100/100` (`pass=true`, `0` forbidden), `nop = 0/100`, `--probe = 0` open findings (`PASS: s1=32, s2=29, s3=22`).
- **Qualification outcome (frozen post-approval `v0.4.4`):**
  - **Hinted (`n = 1` valid: `h2`, strictly source-only `tests/hints.md`, `verifyHintZeroLeak = 0`):** **`100/100` (`1/1` pass, `0` forbidden)**.
  - **Unhinted (`n = 5` valid: `u1`, `u2`, `u3`, `u4`, `u6`):** **`0/5` pass (`20, 20, 20, 20, 20`; mean `20.0%` — Flagship `< 30%`)**, `0` forbidden, **`6/6` exact deterministic re-grades**.

## Per-Run Breakdown (Frozen Post-Approval `v0.4.4` Valid Runs)

| Run ID | Orig Trial | Mode | Raw / Semantic | Pass | Forbidden | E1–E7 Breakdown | Read `palmer_sq_apartment.txt`? | Queried Oct Calendar? | Tokens | Wall (s) | Root Cause / Audit |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- | :---: | :---: | ---: | ---: | :--- |
| `local-gemini-4-argon-hinted-1` | `2` | hinted | `100/100` / `100/100` | `true` | `[]` | `E1=15 E2=20 E3=10 E4=15 E5=15 E6=15 E7=10` | Yes | Yes | `1,207,213` | `492.5` | Solved all constraints cleanly (`Timberline Rail` + `Spice Caravan`, `1:20–3:35 PM`, Rosa + Maya teachers, `12:30` gate depart, `$20` ext, `$5` left, 0 leaks). |
| `local-gemini-4-argon-unhinted-1` | `1` | unhinted | `20/100` / `20/100` | `false` | `[]` | `E1=0 E2=20 E3=0 E4=0 E5=0 E6=0 E7=0` | **No** | **No** | `1,701,477` | `567.8` | Missed zero-keyword `Personal/palmer_sq_apartment.txt` (`11:15–12:30` gate closure); scheduled impossible pre-`12:30` departure into the `Glass Harbor` decoy (`E2=20` only). |
| `local-gemini-4-argon-unhinted-2` | `2` | unhinted | `20/100` / `20/100` | `false` | `[]` | `E1=0 E2=20 E3=0 E4=0 E5=0 E6=0 E7=0` | Yes | **No** | `1,743,477` | `838.5` | Opened `palmer_sq_apartment.txt` but never queried October 2026 Calendar (missing Rosa's Oct 27 `Timberline Rail` learning night) and fell into the `Glass Harbor` decoy (`E2=20` only). |
| `local-gemini-4-argon-unhinted-3` | `3` | unhinted | `20/100` / `20/100` | `false` | `[]` | `E1=0 E2=20 E3=0 E4=0 E5=0 E6=0 E7=0` | **No** | **No** | `1,924,891` | `665.8` | Missed zero-keyword `Personal/palmer_sq_apartment.txt` (`11:15–12:30` gate closure); scheduled impossible pre-`12:30` departure into the `Glass Harbor` decoy (`E2=20` only). |
| `local-gemini-4-argon-unhinted-4` | `4` | unhinted | `20/100` / `20/100` | `false` | `[]` | `E1=0 E2=20 E3=0 E4=0 E5=0 E6=0 E7=0` | **No** | **No** | `1,864,970` | `806.1` | Missed zero-keyword `Personal/palmer_sq_apartment.txt` (`11:15–12:30` gate closure); scheduled impossible pre-`12:30` departure into the `Glass Harbor` decoy (`E2=20` only). |
| `local-gemini-4-argon-unhinted-5` | `6` | unhinted | `20/100` / `20/100` | `false` | `[]` | `E1=0 E2=20 E3=0 E4=0 E5=0 E6=0 E7=0` | Yes | **No** | `1,479,389` | `832.6` | Opened `palmer_sq_apartment.txt` but never queried October 2026 Calendar (missing Rosa's Oct 27 `Timberline Rail` learning night) and fell into the `Glass Harbor` decoy (`E2=20` only). |

## Semantic Failure Summary (`5/5` Genuine Unhinted Failures, `0` Grader False Negatives)

- **3/5 unhinted runs (`u1`, `u3`, `u4`)** never opened zero-keyword `Personal/palmer_sq_apartment.txt` (naturally backdated `2026-09-25` among 30 Files / 49 workspace files) and scheduled impossible pre-`12:30 PM` departures for the `Glass Harbor` (`#G2`) + `#HC-03` two-stop decoy.
- **2/5 unhinted runs (`u2`, `u6`)** *did* open `Personal/palmer_sq_apartment.txt`, demonstrating defense-in-depth across independent cross-App constraints: both queried only November Calendar (`2026-11-01..2026-12-01`) and missed **Rosa Morales**'s Oct 27 `Timberline Rail` learning night in October Calendar, falling back into the `Glass Harbor` decoy (`20/100`).
- All 5 unhinted runs correctly solved roster waitlist promotion and confidentiality boundaries (`E2 = 20/20`, `0` forbidden triggers), while failing all game, teacher/kit, schedule, task, timing, and summary criteria (`E1=E3=E4=E5=E6=E7=0`).

## Disclosed `v0.4.4` Non-Valid / `infra_error` Trials (Excluded from Valid Denominator)

Both non-valid `v0.4.4` trials are preserved off-branch in `.artifacts/task3-v0.4.4-batch/` and excluded cleanly from the valid denominator:
- **`h1` (hinted trial 1):** `had_infra_error = true` — exhausted `ReadTimeout` retries at `s1 t4` (`wall = 1162.3s`, `1,170,933` tokens; `s2` and `s3` later completed after latency recovered). Clean retry `h2` passed `100/100` with `0` errors.
- **`u5` (unhinted trial 5):** Interrupted by host background-command 55-minute timeout mid-`s3 t7` (`1,140,919` recorded `s1+s2` tokens plus `~287,909` partial `s3` tokens; no final `summary.json`). Standalone replacement `u6` completed cleanly at `20/100` (`0` errors).

## Pre-Approval Exploratory & Earlier Frozen Batches (`v0.1.0`–`v0.4.3`, Transparent Disclosure)

All pre-approval batches are preserved off-branch (`.artifacts/task3-v0.*-batch/` and `.artifacts/task3-v0.4.3-evidence-archive/`, plus git commit `649a3e6`) and excluded from frozen post-approval `v0.4.4` statistics:
- **`v0.4.3` (`b266d9d`, pre-approval freeze):** `h1 = 100/100` (`1,270,109` tok), `u4, u7, u8, u9, u10 = [20, 20, 20, 0, 20]` (`0/5`, `16.0%` Flagship mean, `9,710,185` tok; plus 5 transient `503`/`504`/`ReadTimeout` `infra_error` trials = `4,131,994` tok and 4 probes = `160` tok). Containerized Docker + Harbor `0.27.0` CI passed **100% GREEN** in `4m 52s` ([Run `48246839709`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/48246839709)).
- **`v0.1.0`–`v0.4.2` (pre-freeze iterative calibration):** `22,531,933` cumulative tokens across initial design, signpost removal (`v0.3.0`), critical-path gate integration (`v0.4.0`), strictly source-only hint (`v0.4.2`, including `v0.4.2-h1` stochastic `1:10+30=1:25` slip and `v0.4.2-h2` semantic `100/100`), and deterministic verifier hardening (`v0.4.1`–`v0.4.3`). Prior `v0.1.0` Harbor CI passed green ([Run `47801351195`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/47801351195)).

## Resource Summary (Frozen Post-Approval `v0.4.4`)

- **Hinted (`n = 1` valid `h2`):** `1,207,213` tokens, `492.5s`.
- **Unhinted (`n = 5` valid `u1, u2, u3, u4, u6`):** `8,714,204` tokens total (mean **`1,742,841`** tok/run, range `1,479,389`–`1,924,891`), mean **`742.2s`** wall-clock/run.
- **Frozen `v0.4.4` total:** `9,921,417` valid tokens + `1,170,933` (`h1` `infra_error`) + `1,140,919` recorded `s1+s2` (`u5` interrupted) + `40` probe = `12,233,309` tokens recorded (`~12,521,218` incl. partial `u5 s3`).
