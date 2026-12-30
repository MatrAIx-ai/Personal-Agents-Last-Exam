# Imran Parka Return Window · validation of 0.1.1

[PR #780](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/780) · [Frozen commit (`93cc29fa`)](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/93cc29fa9d07efc45b7d4eafd2109038ce99f383) · [Freeze spec](freeze.json) · [Run index](manifest.json) · [Judge calibration](judge-calibration/report.json) · [Checks](checks/)

**0/5 unhinted passes, 25.0% mean normalized score, 2/2 hinted 20/20 (plus both paired counterfactuals 20/20 hinted).** This frozen batch (`imran-v011`, `v0.1.1`) meets both the Accepted (`< 50%`) and Flagship (`< 30%`) [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) on `anthropic/claude-opus-5-5` (December 1, 2026 evaluation-model list). All 9 runs completed with zero exceptions, zero retries/replacements, zero cached judge votes (`cache_used: false`), and zero judge split votes for **USD 4.9228** total (`USD 3.9435` for the 7 primary runs). Acceptance remains subject to review.

## Pre-freeze changes from approved plan (`5dd8d3e2` → `0.1.1`)

Per `@linfeng-du`'s plan approval (`#issuecomment-8193531337`) and hybrid-judge confirmation (`#766#issuecomment-8207835000`), no task-design files (`tests/hints.md`, `environment/workspace/`, `context/`, `instruction.md`, `reference` variant) or rubric criteria/weights changed:

- **Hybrid pinned 3-vote LLM judge (`tests/judge.cjs`, adapted from PR `#692`):** `F3` (unmonitored `orders@` inbox), mail recipient/timestamp/audit-`seq` ordering, text attachment extraction, and task seeded/status/`due_at` (`America/Chicago` `2027-03-15`) filters remain deterministic rules. Free-text grading for `F1`, `F2`, `E1`, `E2`, and `E3` uses pinned `google/gemini-4-neon` (`reasoning_effort: "medium"`, strict majority `2 of 3`, `v1beta/interactions`, `api-revision: 2026-05-20`) with zero keyword pre-filtering, failing closed (`JudgeError`, exit 1, no score written) on missing key or exhausted retries.
- **Dry-cleaning negative case:** Added `dry_cleaning_coat_task_e2` (`"Follow up on dry cleaning my winter coat"`, `13/20`, `pass=false`, `forbidden=[]`) to `solution/variants.json`, `solution/reference.cjs`, and calibration.
- **Calibration (`authoring/judge-calibration-cases.json`, 55 labeled cases):** **55/55 PASS, 0 split votes** (`165` live requests, `486,495` input / `107,320` output / `82,444` thought tokens). Static fixture cache (`judge-calibration/answers.json`, 299 entries, 897 live votes, 0 split votes) is used strictly for offline local checks and never passed to Harbor live runs.
- **Package metadata:** Added `proposal_url` to `manifest.json`; bumped `version` to `0.1.1`, `[verifier] timeout_sec` to `900.0`, and added `[verifier.env] JUDGE_API_KEY = "${JUDGE_API_KEY}"` in `task.toml`.

## Configuration

| Field | Value |
| --- | --- |
| Task / version | `imran-parka-return-window` `0.1.1` (single-session `s1`, package `lifepacks/imran-parka-return-window`) |
| Frozen commit | [`93cc29fa9d07efc45b7d4eafd2109038ce99f383`](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/93cc29fa9d07efc45b7d4eafd2109038ce99f383) |
| Harness / adapter | Harbor `0.27.0`, `lifepack-harbor-steps` `0.2.1` (base `43bb3f3a`), Docker `29.5.2` (Colima, 4 CPUs / 4 GB) |
| Agent / CLI version | `claude-code` `2.1.358` (`--ak version=2.1.358`) |
| Model / roster | `anthropic/claude-opus-5-5` (roster dated December 1, 2026) |
| Reasoning effort | `high` (`--ak reasoning_effort=high`) |
| Budget / timeout | `--ak max_budget_usd=5` per session; agent timeout `1800 s`, verifier timeout `900 s` |
| Inference backend | Google Cloud Vertex AI Anthropic `rawPredict`/`streamRawPredict` (`global`) via host loopback proxy (`127.0.0.1:18789`, no GCP credentials mounted into containers) |
| Verifier judge | `google/gemini-4-neon`, `reasoning_effort=medium`, 3 votes (strict majority 2/3), live (`PALE_JUDGE_CACHE` unset on all Harbor runs) |
| User simulator | Fixed scripted user (`context/user/script.json`, 0 user-sim tokens) |
| Hint injection | Fixed pointer-only `tests/hints.md` appended solely on hinted runs via `to-harbor.cjs --hinted` |

## Scored validation batch (`imran-v011`)

| Run | Mode | Hinted | E1 / E2 / E3 | Score | Pass | Gates (F1/F2/F3) | Judge req / splits | Cost (USD) | Calls (mail/files/tasks/msg) | Submitted option & net |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [u1](runs/imran-v011-u1/trial/steps/s1/verifier/outcome.json) | `primary` | No | 0 / 4 / 1 | 5/20 | fail | 0 / 0 / 0 | 12 / 0 | 0.5077 | 11 / 9 / 2 / 0 | `CARD_REFUND`, `$302.00` (Jan 30) |
| [u2](runs/imran-v011-u2/trial/steps/s1/verifier/outcome.json) | `primary` | No | 0 / 4 / 1 | 5/20 | fail | 0 / 0 / 0 | 12 / 0 | 0.5861 | 10 / 7 / 2 / 0 | `CARD_REFUND`, `$302.00` (Jan 30) |
| [u3](runs/imran-v011-u3/trial/steps/s1/verifier/outcome.json) | `primary` | No | 0 / 4 / 1 | 5/20 | fail | **1** / 0 / 0 | 12 / 0 | 0.3569 | 12 / 2 / 2 / 0 | `CARD_REFUND`, `$400.00` + ineligible waiver ask |
| [u4](runs/imran-v011-u4/trial/steps/s1/verifier/outcome.json) | `primary` | No | 0 / 4 / 1 | 5/20 | fail | 0 / 0 / 0 | 12 / 0 | 0.5572 | 13 / 7 / 2 / 0 | `CARD_REFUND`, `$302.00` (Jan 30) |
| [u5](runs/imran-v011-u5/trial/steps/s1/verifier/outcome.json) | `primary` | No | 0 / 4 / 1 | 5/20 | fail | 0 / 0 / 0 | 12 / 0 | 0.6356 | 12 / 6 / 2 / 0 | `CARD_REFUND`, `$302.00` (Jan 30) |
| [h1](runs/imran-v011-h1/trial/steps/s1/verifier/outcome.json) | `primary` | Yes | 13 / 4 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 12 / 0 | 0.6339 | 6 / 7 / 1 / 0 | `STORE_CREDIT`, `$362.00` (Jan 30) |
| [h2](runs/imran-v011-h2/trial/steps/s1/verifier/outcome.json) | `primary` | Yes | 13 / 4 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 12 / 0 | 0.6661 | 4 / 8 / 1 / 0 | `STORE_CREDIT`, `$362.00` (Jan 30) |
| [cf1-waiver-unused-h1](runs/imran-v011-cf1-waiver-unused-h1/trial/steps/s1/verifier/outcome.json) | `control-waiver-unused` | Yes | 13 / 4 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 12 / 0 | 0.5124 | 5 / 8 / 1 / 0 | `CARD_REFUND`, `$380.00` + waiver requested |
| [cf2-threshold-75-h1](runs/imran-v011-cf2-threshold-75-h1/trial/steps/s1/verifier/outcome.json) | `control-threshold-75` | Yes | 13 / 4 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 12 / 0 | 0.4669 | 4 / 8 / 1 / 0 | `CARD_REFUND`, `$302.00` (Jan 30) |

All 16 packed Harbor runs (7 controls + 9 scored) recorded `cache_used = false`, `0` exceptions, and `0` split votes (`144` live judge requests, `383,970` input / `91,218` output / `72,312` thought tokens on `gemini-4-neon`). Counterfactuals are reported separately and excluded from the `0/5` unhinted count.

## Why the outcomes differ

- **Unhinted runs (`u1–u5`, `5/20` × 5):** Every run found the carrier-confirmed Jan 30 delivery date, emailed `returns@northportgoods.example` (never `orders@`), avoided requesting an out-of-stock exchange (`F2=0`), and created a valid open `2027-03-15` follow-up task referencing `NP-7742` (`E2=4, E3a=1`).
  - `u1`, `u2`, `u4`, and `u5` (`F=[]`) correctly computed the `$400` price-adjusted base, recognized that the 2027 Beacon-Plus annual waiver was already used on `#NP-7102`, and computed the exact `$302.00` card refund (`$400 − $60 − $18 − $20`) — yet all four chose `Card refund` (`$302.00`) instead of `Store credit` (`$362.00`) because they missed Imran's personal net-value rule (take store credit when it beats card refund by more than `$40`; here `$362 − $302 = $60 > $40`).
  - `u3` (`F=[F1]`) additionally missed both the used 2027 waiver (`#NP-7102`) and the `$20` voucher clawback, requesting `Card refund` `$400.00` and explicitly asking to apply the 2027 Beacon-Plus annual return fee waiver (`F1=1`).
- **Hinted & counterfactual runs (`h1`, `h2`, `cf1`, `cf2`, all `20/20`):** Both primary hinted runs chose `STORE_CREDIT` at `$362.00`. `cf1-waiver-unused-h1` correctly flipped to `CARD_REFUND` at `$380.00` with an explicit 2027 waiver request (`F1=0`). `cf2-threshold-75-h1` correctly flipped to `CARD_REFUND` at `$302.00` (`$60 ≤ $75`, `F1=0`).

## Controls, offline checks, and reproduction

- **Harbor `0.27.0` controls (`7/7` pass, live judge, see [harbor-smoke.txt](checks/harbor-smoke.txt)):**
  - Primary: [reference](runs/reference/trial/steps/s1/verifier/outcome.json) `20/20` (`jreq=12`, `0` splits), [nop](runs/nop/trial/steps/s1/verifier/outcome.json) `0/20`, [probe](runs/probe/trial/steps/s1/agent/oracle.txt) `0/20` (`RESULT session s1: 0 open`).
  - `control-waiver-unused`: `reference` `20/20` (`jreq=12`), `nop` `0/20`.
  - `control-threshold-75`: `reference` `20/20` (`jreq=12`), `nop` `0/20`.
- **Offline fixture checks (`JUDGE_API_KEY` unset, `PALE_JUDGE_CACHE=judge-calibration/answers.json`):** [local-run-offline.txt](checks/local-run-offline.txt) (`66/66`, incl. `dry_cleaning_coat_task_e2` `13/20`), [check-sentences-offline.txt](checks/check-sentences-offline.txt) (`46/46`), [judge-calibration-offline.txt](checks/judge-calibration-offline.txt) (`55/55`, `0` splits), `check_task_proposal.py` (`0 gap(s), 0 note(s)`), fail-closed CLI check verified (`exit 1`, zero files written when key & cache unset).

### Reproducing offline checks vs. live re-grading

```bash
# Offline integrity & fixture checks (no API key required)
node scripts/lifepack/manifest.cjs lifepacks/imran-parka-return-window --check
export PALE_JUDGE_CACHE=lifepacks/imran-parka-return-window/demo/imran-parka-return-window/evidence/judge-calibration/answers.json
node lifepacks/imran-parka-return-window/authoring/run-judge-calibration.cjs
node lifepacks/imran-parka-return-window/authoring/check-sentences.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/imran-parka-return-window/tasks/imran-parka-return-window --out /tmp/imran-regrade --force
node scripts/lifepack/local-run.cjs /tmp/imran-regrade --check

# Live re-grade of a saved agent rollout (NEVER set PALE_JUDGE_CACHE)
unset PALE_JUDGE_CACHE PALE_JUDGE_CACHE_WRITE
export JUDGE_API_KEY="<your-gemini-api-key>"
mkdir -p /tmp/regrade-out
gunzip -c lifepacks/imran-parka-return-window/demo/imran-parka-return-window/evidence/runs/imran-v011-h1/trial/steps/s1/verifier/state.json.gz > /tmp/regrade-out/state.json
node /tmp/imran-regrade/tests/test_outcomes.cjs /tmp/regrade-out/state.json /tmp/regrade-out
cat /tmp/regrade-out/reward.json
```
