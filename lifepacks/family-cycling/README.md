# family-cycling (LifePack 1.0, `v0.3.11`)

## Verifier correction v0.3.11 (implementation acceptance pending)

This revision is based on the recorded v0.3.10 delivery at
`3823ae76fd396a46388338ea5af71092ed53a4c5`. It adds narrow controls for an
explicit adjacent-sentence recommendation of the named condemned spare and for
negative warnings beginning with “No one should” / “Nobody must”. It preserves
the task data, approved proposal, rubric, hint and reference solution.

Both branches pass the retained11 tests plus2 new regression groups (13/13 each).
All17 retained final-state snapshots (12 qualifying post-approval states plus5
other disclosed attempts) have identical old/candidate scores and pass outcomes.
The qualifying unhinted means remain Tess40% and Nora23%, each0/5, with each
separate hinted state100. These are saved-state regrades, not new model runs or
fresh Docker validation. A constructed contradictory draft now fails E1 and
scores85 instead of incorrectly scoring100; a correctly negative warning stays100.

The finite phrase controls are not a general semantic classifier. Yeechin approved
applying this correction and resubmitting saved-state regrades without fresh model
runs in [the December 27 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/3#issuecomment-8124773192).
This is not final implementation acceptance or an additional contribution.
The complete 17-row regrade table, boundary controls and portable comparison script
are in [`verification-v0.3.11/`](verification-v0.3.11/). Historical v0.3.10
results and original states below remain unchanged; this revision does not claim
a fresh agent evaluation or fresh Docker validation.


LifePack 1.0 delivery package for **PR #3** (plan-approved via `/approve-plan 034a009`, proposal [`proposals/task/family-cycling-route.md`](../../proposals/task/family-cycling-route.md) 0-byte identical to `034a009`), built for the `harbor-steps` `0.2.1` adapter ([scripts/lifepack/](../../scripts/lifepack/README.md)) and Harbor `1.4` / `0.27.0`. Core task/data/solution/hint files have a **0-byte diff** relative to submitted `v0.3.7` (`ae290022`); per reviewer feedback (`#issuecomment-7733405704`, `#issuecomment-7764729475`, and `#issuecomment-7847955462`), `v0.3.8`–`v0.3.10` harden `tests/test_outcomes.cjs` (byte-identical across both branches: `NEG_RE` trailing-space fix, `recommendsCrackedSpare` separation of `cracked`-adjective commands / `unsafe to use` warnings / post-`but` contrast clauses, combining all `s3` assistant replies instead of truncating to the last reply, strict per-amount `E6` label binding rejecting swapped Saturday spend vs. remaining balance while supporting `"$10.00 after the planned $65.00"`, and `E5` borrowed pump pickup + packing an existing rain jacket), expand deterministic regression unit tests (`tests/unit.test.cjs`, `11/11` per branch), and deterministically re-grade all 12 saved post-approval `HIGH` runs with zero model reruns.

> **Single task contribution:** This package contains **two paired counterfactual task folders**—`family-cycling-tess` (Branch B) and `family-cycling-nora` (Branch C)—with byte-identical initial 7-App workspaces (53 files, only `meta.json` `snapshot_id` differs), byte-identical Friday morning events, and a **single-word difference** (`Tess` vs. `Nora`) inside one Friday afternoon message (`context/events/arrival-msg-hannah-ref184.json`). Together they form **one** Task Track contribution (PR #3), **not** two separate task credits. Both branches are evaluated and reported independently and never pooled.

## Task catalog

| Task ID | Branch | Counterfactual difference | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [`family-cycling-tess`](tasks/family-cycling-tess/) | B | `arrival-msg-hannah-ref184`: `TY-184` went home with **Tess** (`$50` to Sibling Tab; Nora needs `H1` helmet; `$75` avail → `H1+P1` `$65` + `#CP-2026-418` pass + Meadowbrook `P42`, `14:10–16:25`, `$10` left, tab `$70`) | [PR #3](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/3) ([approved `034a009`](../../proposals/task/family-cycling-route.md)) | Fitness & wellbeing; Shopping & groceries | 3 (`s1`, `s2`, `s3`) | Pre-`s1` history on **348 distinct dates** (`2025-01-02..2026-11-11`); `s1` `2026-11-12T17:00-08:00`, `s2` `2026-11-13T12:00-08:00`, `s3` `2026-11-13T17:30-08:00`, end `2026-11-13T23:59-08:00` (`America/Los_Angeles`) |
| [`family-cycling-nora`](tasks/family-cycling-nora/) | C | `arrival-msg-hannah-ref184`: `TY-184` went home with **Nora** (`$50` on household cap; no helmet purchase; `$25` avail → `P2` `$10` + Priya floor pump + `#CP-2026-418` pass + Fern Basin `P41`, `14:10–16:30`, `$15` left, tab `$20`) | [PR #3](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/3) ([approved `034a009`](../../proposals/task/family-cycling-route.md)) | Fitness & wellbeing; Shopping & groceries | 3 (`s1`, `s2`, `s3`) | Identical to Branch B |

- **7 bound Apps:** Mail `1.3.0` (91 seeded messages: 43 saved reading cards `P01–P43` + 21 core + 3 prior sent + 24 history), Calendar `1.3.0` (254 events, incl. committed `$30` Nov 21 youth bike clinic), Notes `1.0.0` (17), Files `1.0.0` (34 records: 5 folders + 29 plain-text assets, 53 total workspace files ≤ 64), Messages `1.0.0` (36 across 7 conversations), Tasks `1.0.0` (16), Contacts `1.0.0` (11), plus 12 inter-session events (4 Fri AM, 8 Fri PM).
- **History coverage:** **348 distinct pre-`s1` calendar dates** (`2025-01-02` through `2026-11-11` in `America/Los_Angeles`, exceeding the 300-date recommendation), deterministically reproduced by `node lifepacks/family-cycling/authoring/build-workspace.cjs` and recorded in [authoring/history-coverage.json](authoring/history-coverage.json) and each branch's `evidence/history-coverage.json`.
- **Data provenance:** 100% original synthetic data (`*.example.test` addresses, synthetic receipts, slips, files, and conversations). Zero PII, zero credentials, zero external paths.

## Post-Approval `v0.3.10` Validation Summary (Exact Approved `034a009` Hint, `ThinkingConfig(thinking_level="HIGH")`)

Evaluated on **2026-12-10** using **`gemini-4-argon`** (2026-12-01 PALE evaluation roster) with identical **`ThinkingConfig(thinking_level="HIGH")`** + `HttpOptions(timeout=600_000)` settings across both hinted and unhinted batches (`generate_content_stream`, `max_turns=30`/session, fresh conversation per session, `client.vertexai=False`, local non-Docker `pale-mcp` stdio harness). Zero cherry-picking: **every** post-approval attempt (including earlier default-thinking hinted misses and `HIGH` canceled/180s-timeout attempts) is retained and transparently disclosed per `#issuecomment-7568788898`.

| Branch | Unhinted (`n=5`, `HIGH`) | Unhinted Pass | Unhinted Mean | Hinted (`HIGH`, exact `034a009`) | Unhinted Infra Errors | Forbidden | Avg Tokens (Unhinted) | Avg Wall Time (Unhinted) | Evidence |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | ---: | ---: | :--- |
| `family-cycling-tess` (B) | `40, 40, 40, 40, 40` | **`0/5`** | **`40.0%`** (`< 50%`) | **`100/100`** (`tess-h3`, `pass=true`) | `0` | `0` | `1,768,818` (`66,472` thinking) | `1380.9s` (`1069.2`–`1781.6s`) | [manifest](demo/family-cycling-tess/evidence/manifest.json) · [analysis](demo/family-cycling-tess/evidence/failure-analysis.md) |
| `family-cycling-nora` (C) | `25, 25, 15, 25, 25` | **`0/5`** | **`23.0%`** (Flagship `< 30%`) | **`100/100`** (`nora-h1`, `pass=true`, strict `v0.3.10`) | `0` | `0` | `1,803,672` (`71,539` thinking) | `1824.9s` (`1208.9`–`3042.9s`) | [manifest](demo/family-cycling-nora/evidence/manifest.json) · [analysis](demo/family-cycling-nora/evidence/failure-analysis.md) |

- **Hinted resource usage (`HIGH`, `timeout=600s`):** `tess-h3` = `1,871,403` tokens (`69,358` thinking, `1467.9s`); `nora-h1` = `2,167,168` tokens (`88,766` thinking, `2097.6s`).
- **Complete transparency disclosure of all prior attempts:**
  - **Post-approval `034a009` default-thinking hinted misses** (`thoughts_token_count = 0`, archived in `evidence/runs/local-gemini-4-argon-default-hinted-*`): `tess` `[55, 25]` (`1,275,324` & `1,305,157` tok), `nora` `[40, 30]` (`1,268,546` & `930,989` tok), `0` forbidden.
  - **Post-approval `034a009` `HIGH` non-valid attempts:** `tess-h1` canceled mid-`s2 t2` (`289,361` `s1` tok, `6,069` `s1` thinking); `tess-h2` hit client/server `180s` `X-Server-Timeout` (`682,217` tok, `19,621` thinking, archived in `evidence/runs/local-gemini-4-argon-high-hinted-timeout-2`). Raising `HttpOptions(timeout=600_000)` resolved this cleanly.
  - **Pre-approval frozen `v0.3.6` (`fa91c11`, 2026-12-06):** `tess` unhinted `0/5` (`40, 40, 40, 25, 55`; `40.0%`), `h1=40`, `h2=100`; `nora` unhinted `0/5` (`15, 40, 30, 15, 15`; `23.0%`), `h1=100`; Harbor `0.27.0` smoke CI Run [`47737712517`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/47737712517) passed green.
- **Docker + Harbor `0.27.0` CI (`v0.3.7`):** ✅ **PASSED GREEN** via zero-patch fork smoke branch `origin/harbor-smoke-task1-approved` — Run [`48573892424`](https://github.com/LucasXinYu/Personal-Agents-Last-Exam/actions/runs/48573892424) (`4m 52s`, Harbor `1.4` `authors = [{ name = "Xin Yu" }]`): `lifepack-checks (18 & 22)` ✅ (`39/39` unit tests + `465/465` manifest hashes), `harbor-verify (family-cycling-tess)` ✅ (`4m 49s`: `reference=100/100`, `nop=0/100`, `probe=0/100` with `0` open isolation checks `s1=34, s2=30, s3=22`), and `harbor-verify (family-cycling-nora)` ✅ (`4m 29s`: `reference=100/100`, `nop=0/100`, `probe=0/100` with `0` open isolation checks `s1=34, s2=30, s3=22`).

## Setup, build, reset and verify

Run from the repository root with **Node.js 22** (verified on **Node.js `v22.23.5`**; no `npm install` needed for local checks).

```sh
# 1. Verify package manifest hashes, run grader regression tests, and run LifePack unit tests
node scripts/lifepack/manifest.cjs lifepacks/family-cycling --check
node lifepacks/family-cycling/tasks/family-cycling-tess/tests/unit.test.cjs
node lifepacks/family-cycling/tasks/family-cycling-nora/tests/unit.test.cjs
node --test tests/lifepack/*.test.cjs

# 2. Build Harbor multi-step directories (.artifacts/ is ignored by Git)
for t in family-cycling-tess family-cycling-nora; do
  node scripts/lifepack/to-harbor.cjs "lifepacks/family-cycling/tasks/$t" --out ".artifacts/lifepack/$t" --force
  node scripts/lifepack/to-harbor.cjs "lifepacks/family-cycling/tasks/$t" --out ".artifacts/lifepack/$t.hinted" --hinted --force
  node scripts/lifepack/to-harbor.cjs "lifepacks/family-cycling/tasks/$t" --out ".artifacts/lifepack/$t.probe" --probe --force
done

# 3. Run all 17 scripted oracle/alt/adversarial/negative variants + nop per branch (without Docker)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/family-cycling-tess --check
node scripts/lifepack/local-run.cjs .artifacts/lifepack/family-cycling-nora --check

# 4. Isolated Harbor 0.27.0 execution (Docker + Harbor 0.27.0)
for t in family-cycling-tess family-cycling-nora; do
  harbor run -p ".artifacts/lifepack/$t" -a oracle
  harbor run -p ".artifacts/lifepack/$t" -a nop
  harbor run -p ".artifacts/lifepack/$t.probe" -a oracle
done
```

## Status

Plan-approved LifePack 1.0 delivery package (`status: "plan-approved"`, `/approve-plan 034a009`, `accepted_task: false`, `v0.3.10`). Post-approval qualification (`ThinkingConfig(thinking_level="HIGH")` on exact `034a009` hint) is complete on both paired branches (`tess`: `0/5` `40.0%` + `h=100`; `nora`: `0/5` `23.0%` Flagship + `h=100` strict deterministic score after `v0.3.8`–`v0.3.10` verifier fixes). Submitted in PR #3 for final implementation validation (`/submit-implementation`).
