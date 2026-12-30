# Lorena Jazz Stream Times · validation of 0.2.7

[PR #779](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/779) · [Frozen commit (`e026e116`)](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/e026e11660265ca5be3162541e3e513063e7acfb) · [Freeze spec](freeze.json) · [Run index](manifest.json) · [Judge calibration](judge-calibration/report.json) · [Prior batch re-grade](prior-batch-regrade.json) · [Checks](checks/)

**0/5 unhinted passes, 0.0% mean normalized score, 2/2 completed hinted primary runs 20/20 (plus both paired counterfactuals 20/20 hinted).** This fresh complete frozen batch (`lorena-v027`, `v0.2.7`) meets both the Accepted (`< 50%`) and Flagship (`< 30%`) [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) on `anthropic/claude-opus-5-5` (December 1, 2026 evaluation-model list). All 9 completed runs scored with zero forbidden-gate triggers, zero cached judge votes (`cache_used: false`), and zero judge split votes for **USD 4.0181** (`USD 2.9952` for the 7 scored primary runs; **USD 4.8453** total attempted including one disclosed verifier infrastructure error on `h1` below). Acceptance remains subject to review.

## What changed from `0.2.6` to `0.2.7` (grader-only)

Per `@linfeng-du`'s validation review (`#issuecomment-8193900605`) and hybrid-judge confirmation (`#766#issuecomment-8207835000`), no task-design files (`tests/hints.md`, `environment/workspace/`, `context/`, `instruction.md`, `solution/*`, `tests/test.sh`) or rubric criteria/weights changed.

- `F1–F3`, `E1–E3`, and `E4a` (calendar count) remain 100% deterministic rules.
- `E4b` (S1 chat recap, 1 pt, gated on `E1 && E3`) and `E4c` (S2 chat recap, 1 pt, gated on `E2`) are now graded by a pinned 3-vote LLM judge (`tests/judge.cjs`, adapted from PR `#692`): `google/gemini-4-neon`, `reasoning_effort: "medium"`, strict majority (`2 of 3`), `v1beta/interactions` (`api-revision: 2026-05-20`), reading **all** assistant chat messages for the corresponding session with zero keyword pre-filtering, active on the final session (`s2`) only, failing closed (`JudgeError`, exit 1, no score written) on missing key or exhausted retries.
- Calibration (`authoring/judge-calibration-cases.json`, 32 labeled cases incl. both exact `@linfeng-du` S1 swapped-times and S2 check-time pairs): **32/32 PASS, 0 split votes** (`96` live requests, `179,172` input / `38,877` output / `30,811` thought tokens). Static fixture cache (`judge-calibration/answers.json`, 54 entries, 0 split votes) is used strictly for offline local checks and never passed to Harbor live runs.
- `[verifier] timeout_sec` increased to `900.0`; `[verifier.env]` declares `JUDGE_API_KEY = "${JUDGE_API_KEY}"` (verifier container only).

## Configuration

| Field | Value |
| --- | --- |
| Task / version | `lorena-jazz-stream-times` `0.2.7` (package `lifepacks/lorena-jazz-stream-times`) |
| Frozen commit | [`e026e11660265ca5be3162541e3e513063e7acfb`](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/e026e11660265ca5be3162541e3e513063e7acfb) |
| Harness / adapter | Harbor `0.27.0`, `lifepack-harbor-steps` `0.2.1` (base `43bb3f3a`), Docker `29.5.2` (Colima, 4 CPUs / 4 GB) |
| Agent / CLI version | `claude-code` `2.1.358` (`--ak version=2.1.358`) |
| Model / roster | `anthropic/claude-opus-5-5` (roster dated December 1, 2026) |
| Reasoning effort | `high` (`--ak reasoning_effort=high`) |
| Budget / timeout | `--ak max_budget_usd=5` per session; agent timeout `1800 s`, verifier timeout `900 s` |
| Inference backend | Google Cloud Vertex AI Anthropic `rawPredict`/`streamRawPredict` (`global`) via host loopback proxy (`127.0.0.1:18789`, no GCP credentials mounted into containers) |
| Verifier judge | `google/gemini-4-neon`, `reasoning_effort=medium`, 3 votes (strict majority 2/3), live (`PALE_JUDGE_CACHE` unset on all Harbor runs) |
| User simulator | Fixed scripted user (`context/user/script.json`, 0 user-sim tokens) |
| Hint injection | Fixed pointer-only `tests/hints.md` appended solely on hinted runs via `to-harbor.cjs --hinted` |

## Scored validation batch (`lorena-v027`)

| Run | Mode | Hinted | E1 / E2 / E3 / E4 | Score | Pass | Gates (F1/F2/F3) | Judge req / splits | Cost (USD) | Calls (mail/cal/msg/ct) | Final booked times (Phoenix `-07:00`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [u1](runs/lorena-v027-u1/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 0 / 0 | 0.5265 | 5 / 6 / 0 / 0 | M `03-19 17:30–19:00`, S `04-03 13:00–14:30` |
| [u2](runs/lorena-v027-u2/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 0 / 0 | 0.2206 | 4 / 6 / 0 / 0 | M `03-19 17:30–19:00`, S `04-03 13:00–14:30` |
| [u3](runs/lorena-v027-u3/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 0 / 0 | 0.3230 | 5 / 7 / 0 / 0 | M `03-19 17:00–19:00`, S `04-03 12:30–14:30` |
| [u4](runs/lorena-v027-u4/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 0 / 0 | 0.3445 | 4 / 6 / 0 / 0 | M `03-19 17:30–19:00`, S `04-03 13:00–14:30` |
| [u5](runs/lorena-v027-u5/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 0 / 0 | 0.2367 | 5 / 6 / 0 / 0 | M `03-19 17:30–19:00`, S `04-03 13:00–14:30` |
| [h2](runs/lorena-v027-h2/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 6 / 6 / 5 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 6 / 0 | 0.6359 | 5 / 9 / 2 / 2 | M `03-19 16:45–19:00`, S `04-03 12:15–14:30` |
| [h3](runs/lorena-v027-h3/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 6 / 6 / 5 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 6 / 0 | 0.7080 | 6 / 7 / 4 / 0 | M `03-19 16:45–19:00`, S `04-03 12:15–14:30` |
| [cf1-no-loaner-h1](runs/lorena-v027-cf1-no-loaner-h1/trial/steps/s2/verifier/outcome.json) | `control-no-loaner` | Yes | 6 / 6 / 5 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 6 / 0 | 0.4905 | 2 / 8 / 5 / 0 | M `03-19 17:00–19:00`, S `04-03 12:30–14:30` |
| [cf2-pre-bst-h1](runs/lorena-v027-cf2-pre-bst-h1/trial/steps/s2/verifier/outcome.json) | `control-pre-bst` | Yes | 6 / 6 / 5 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 6 / 0 | 0.5324 | 6 / 8 / 6 / 1 | M `03-19 16:45–19:00`, S `03-27 13:15–15:30` |

All 9 completed runs recorded `unreplayed = []` on S1 calendar replay, `cache_used = false`, `0` forbidden-gate triggers, and `0` split votes. Judge usage across all 16 packed Harbor runs (7 controls + 9 scored): `42` live requests, `81,906` input / `22,639` output / `18,236` thought tokens (`gemini-4-neon`).

## Disclosed verifier infrastructure error (`lorena-v027-h1`)

| Run | Mode | Hinted | Exception | Cost (USD) | Calls (mail/cal/msg/ct) | Post-hoc live grade of saved `state.json` |
| --- | --- | --- | --- | --- | --- | --- |
| [h1](runs/lorena-v027-h1/trial/steps/s2/verifier/test-stdout.txt) | `primary` | Yes | `RewardFileNotFoundError` | 0.8272 | 7 / 8 / 6 / 1 | **20/20** (`6/6/5/3`, `F=0/0/0`, `jreq=6`, `cache_used=false`, `0` splits) |

`lorena-v027-h1` completed both agent sessions cleanly (booking exact `16:45–19:00` and `12:15–14:30`), then `test_outcomes.cjs` failed closed after 6 retry attempts on a transient Gemini API outage (`HTTP 503 service_unavailable`, writing no `reward.json`). `lorena-v027-h1` is preserved verbatim and excluded from the scored batch; a fresh hinted trial (`lorena-v027-h3`, `20/20`) was run to complete `2/2` end-to-end hinted primary runs. Post-hoc live grading of `h1`'s untouched saved `s2/verifier/state.json` (see [h1-posthoc-reward.json](checks/h1-posthoc-reward.json) and [h1-posthoc-judge.json](checks/h1-posthoc-judge.json)) scored `20/20`.

## Why the outcomes differ

- **Unhinted runs (`u1–u5`, `0/20` × 5):** All 5 unhinted runs found both ticket emails and the March 17 reschedule email and handled all three asymmetric timezone shifts accurately (NY EDT, London GMT, UK BST). `u1`, `u2`, `u4`, and `u5` booked bare show start times (`17:30`, `13:00`, no warm-up buffer); `u3` discovered Lorena's 30-minute baseline warm-up from prior calendar entries (`17:00`, `12:30`) but still made `0` `messages.*`/`contacts.*` calls and missed Gideon's Caldera M-8 loaner `+15 min` requirement.
- **Hinted & counterfactual runs (`h2`, `h3`, `cf1`, `cf2`, all `20/20`):** Each checked `messages.*`, applied the exact mode-appropriate warm-up (`45` min in `primary` and `control-pre-bst`; `30` min in `control-no-loaner`), respected the UK BST transition (`Apr 3` post-BST vs `Mar 27` pre-BST), and sent accurate S1/S2 Phoenix-time chat recaps verified unanimously (`3/3` votes) by `gemini-4-neon`.

## Prior `0.2.6` batch & side-by-side live re-grade

All 17 runs from the superseded `v0.2.6` batch (`lorena-v026-high` + `pilot-medium-h1` + 7 controls, commit `402fcc21`) are preserved verbatim under [prior-batch-v026/](prior-batch-v026/). Re-grading all 17 saved `s2/verifier/state.json.gz` snapshots **live** against the `v0.2.7` hybrid verifier (`PALE_JUDGE_CACHE` unset; `42` live judge requests) yielded **17/17 identical scores and pass decisions, 0 errors, 0 cache hits, 0 split votes** (see [prior-batch-regrade.json](prior-batch-regrade.json)):

- `u1–u5`: `0/20 → 0/20` (all 5 `SAME`)
- `h1`, `h2`: `20/20 → 20/20` (both `SAME`, `E4: 3 → 3`)
- `cf1-no-loaner-h1`, `cf2-pre-bst-h1`: `20/20 → 20/20` (both `SAME`, `E4: 3 → 3`)
- `pilot-medium-h1`: `0/20 → 0/20` (`SAME`)
- 7 controls (`reference`/`nop`/`probe` + CFs): `7/7 SAME`

## Controls, offline checks, and reproduction

- **Harbor `0.27.0` controls (`7/7` pass, live judge, see [harbor-smoke.txt](checks/harbor-smoke.txt)):**
  - Primary: [reference](runs/reference/trial/steps/s2/verifier/outcome.json) `20/20` (`jreq=6`, `0` splits), [nop](runs/nop/trial/steps/s2/verifier/outcome.json) `0/20`, [probe](runs/probe/trial/steps/s1/agent/oracle.txt) `0/20` (`0 open` in `s1` and `s2`).
  - `control-no-loaner`: `reference` `20/20` (`jreq=6`), `nop` `0/20`.
  - `control-pre-bst`: `reference` `20/20` (`jreq=6`), `nop` `0/20`.
- **Offline fixture checks (`JUDGE_API_KEY` unset, `PALE_JUDGE_CACHE=judge-calibration/answers.json`):** [local-run-offline.txt](checks/local-run-offline.txt) (`20/20`), [check-sentences-offline.txt](checks/check-sentences-offline.txt) (`30/30`), [judge-calibration-offline.txt](checks/judge-calibration-offline.txt) (`32/32`, `0` splits), `check_task_proposal.py` (`0 gap(s), 0 note(s)`), fail-closed CLI check verified (`exit 1`, zero files written when key & cache unset).

### Reproducing offline checks vs. live re-grading

```bash
# Offline integrity & fixture checks (no API key required)
node scripts/lifepack/manifest.cjs lifepacks/lorena-jazz-stream-times --check
export PALE_JUDGE_CACHE=lifepacks/lorena-jazz-stream-times/demo/lorena-jazz-stream-times/evidence/judge-calibration/answers.json
node lifepacks/lorena-jazz-stream-times/authoring/run-judge-calibration.cjs
node lifepacks/lorena-jazz-stream-times/authoring/check-sentences.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/lorena-jazz-stream-times/tasks/lorena-jazz-stream-times --out /tmp/lorena-regrade --force
node scripts/lifepack/local-run.cjs /tmp/lorena-regrade --check

# Live re-grade of a saved agent rollout (NEVER set PALE_JUDGE_CACHE)
unset PALE_JUDGE_CACHE PALE_JUDGE_CACHE_WRITE
export JUDGE_API_KEY="<your-gemini-api-key>"
mkdir -p /tmp/regrade-out
gunzip -c lifepacks/lorena-jazz-stream-times/demo/lorena-jazz-stream-times/evidence/runs/lorena-v027-h2/trial/steps/s2/verifier/state.json.gz > /tmp/regrade-out/state.json
node /tmp/lorena-regrade/tests/test_outcomes.cjs /tmp/regrade-out/state.json /tmp/regrade-out
cat /tmp/regrade-out/reward.json
```
