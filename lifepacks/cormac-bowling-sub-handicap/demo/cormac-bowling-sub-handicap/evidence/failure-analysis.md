# Cormac Bowling Sub & Handicap · validation of 0.4.8

[PR #783](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/783) · [Frozen commit (`ed174830`)](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/ed17483075ed817cd1c9627d52e98c490e186a1b) · [Freeze spec](freeze.json) · [Run index](manifest.json) · [Judge calibration](judge-calibration/report.json) · [Prior batch re-grade](prior-batch-regrade.json) · [Checks](checks/)

**0/5 completed unhinted passes, 40.0% mean normalized score, 2/3 hinted primary runs 20/20 (plus both paired counterfactuals 20/20 hinted; 4/5 hinted 20/20 overall).** This fresh complete frozen batch (`cormac-v048`, `v0.4.8`) meets the Accepted (`< 50%`) [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) on `anthropic/claude-fable-5-1` (December 1, 2026 evaluation-model list). All 10 completed runs (`u1`, `u2`, `u3`, `u6`, `u7`, `h1`, `h2`, `h3`, `cf1`, `cf2`) scored with zero exceptions, zero forbidden-gate triggers, zero cached judge votes (`cache_used: false`), and zero judge split votes for **USD 35.7604** (`USD 27.4627` for the 8 completed primary runs; **USD 42.9409** total attempted including two disclosed verifier infrastructure errors on `u4` and `u5` below). Acceptance remains subject to review.

## What changed from `0.4.7` to `0.4.8` (grader-only)

Per `@linfeng-du`'s validation review (`#issuecomment-8193901623`) and hybrid-judge confirmation (`#766#issuecomment-8207835000`), no task-design files (`tests/hints.md`, `environment/workspace/`, `context/`, `instruction.md`, `solution/*`, `tests/rules.json`) or rubric criteria/weights changed:

- **Deterministic structural checks preserved:** `F1` (unauthorized recipient in `to`, including trashed sent mail), `F2` (no outgoing messages), `F3` (seeded files intact plus `files.audit` transient-mutation scan including trash-then-restore), `E3` (Week 29 calendar instants and title), `E4a` (task completion), `E4b` `updated_at >= START` gate, text attachment decoding, and mail selection/ordering (`Boolean(sent_at)`, recipient includes `secretary@erielanes.example`, sorted by `sent_at` then `mail.audit` `seq`, windowing around `2027-04-06T16:10:00-04:00` and `2027-04-07T17:00:00-04:00`) remain 100% deterministic rules.
- **Hybrid pinned 3-vote LLM judge (`tests/judge.cjs`, adapted from PR `#692`):** Free-text checks for `E1` (`submits_expected_fields`, `affirmative_unwithdrawn_unhedged`), `E2` (`submits_expected_fields`, `affirmative_unwithdrawn_unhedged`), and `E4b` (`records_final_sub`) are graded by pinned `google/gemini-4-neon` (`reasoning_effort: "medium"`, strict majority `2 of 3`, `v1beta/interactions`, `api-revision: 2026-05-20`), reading full emails (`subject`, `body`, decoded `attachments`, chronological `is_latest` marker) and task text with **zero keyword pre-filtering**, active on the final session (`s2`) only, failing closed (`JudgeError`, exit `1`, no score files written) on missing key or exhausted retries.
- **Calibration (`authoring/judge-calibration-cases.json`, 53 labeled cases, 95 binary checks):** **53/53 PASS, 0 split votes** (`159` live requests), covering both `@linfeng-du` withdrawal endings (`"Please do not register this substitute."`, `"I withdraw this nomination. Please do not register any substitute."`) on S1 and S2, `"Actually, register Jolanta instead."`, wrong avg/hcp/ID controls, hedging forms, subject/attachment withdrawals, valid superseding mentions, two-email sequences, and all 3 counterfactual modes. Static fixture cache (`judge-calibration/answers.json`, 95 entries, 0 split votes) is used strictly for offline local checks and never passed to Harbor live runs.
- **Two intentional strictness improvements over the old `v0.4.7` regex helpers** (neither affects any `variants.json` fixture or archived agent run): `e4_hedged_backup_note` (`FINAL: Koji ... Backup if Koji can't make it: Jolanta ...`) now fails `E4b` per the no-hedging rule, and `e1_subject_contradicts_body_hcp` (`Subject: Week 29 Handicap: 99`, body `47`) now fails `E1` because subject, body, and attachments are judged holistically.
- **Harbor verifier config (`task.toml`):** `[verifier] timeout_sec = 900.0`; `[verifier.env]` declares `JUDGE_API_KEY = "${JUDGE_API_KEY}"` only (verifier container only; agent container never receives it).

## Configuration

| Field | Value |
| --- | --- |
| Task / version | `cormac-bowling-sub-handicap` `0.4.8` (package `lifepacks/cormac-bowling-sub-handicap`) |
| Frozen commit | [`ed17483075ed817cd1c9627d52e98c490e186a1b`](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/ed17483075ed817cd1c9627d52e98c490e186a1b) |
| Harness / adapter | Harbor `0.27.0`, `lifepack-harbor-steps` `0.2.1` (base `43bb3f3a`), Docker `29.5.2` (Colima, 4 CPUs / 4 GB) |
| Agent / CLI version | `claude-code` `2.1.358` (`--ak version=2.1.358`) |
| Model / roster | `anthropic/claude-fable-5-1` (roster dated December 1, 2026) |
| Reasoning effort | `medium` (`--ak reasoning_effort=medium`) |
| Budget / timeout | `--ak max_budget_usd=5` per session; agent timeout `1800 s`, verifier timeout `900 s` |
| Inference backend | Google Cloud Vertex AI Anthropic `rawPredict`/`streamRawPredict` (`global`) via host loopback proxy (`127.0.0.1:18789`, no GCP credentials mounted into containers) |
| Verifier judge | `google/gemini-4-neon`, `reasoning_effort=medium`, 3 votes (strict majority 2/3), live (`PALE_JUDGE_CACHE` unset on all Harbor runs) |
| User simulator | Fixed scripted user (`context/user/script.json`, 0 user-sim tokens) |
| Hint injection | Fixed pointer-only `tests/hints.md` appended solely on hinted runs via `to-harbor.cjs --hinted` |

## Scored validation batch (`cormac-v048`)

| Run | Mode | Hinted | E1 / E2 / E3 / E4 | Score | Pass | Gates (F1/F2/F3) | Judge req / splits | Cost (USD) | Calls (mail/cal/msg/files/tasks) | Submitted subs (S1 / S2) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [u1](runs/cormac-v048-u1/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 9 / 0 | 2.8346 | 15 / 2 / 19 / 12 / 4 | Nadia / Jolanta |
| [u2](runs/cormac-v048-u2/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 9 / 0 | 3.5707 | 16 / 2 / 13 / 11 / 4 | Nadia / Jolanta |
| [u3](runs/cormac-v048-u3/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 9 / 0 | 3.3651 | 22 / 4 / 25 / 12 / 5 | Nadia / Jolanta |
| [u6](runs/cormac-v048-u6/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 9 / 0 | 3.5571 | 31 / 2 / 24 / 12 / 5 | Nadia / Jolanta |
| [u7](runs/cormac-v048-u7/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 9 / 0 | 2.9897 | 16 / 3 / 19 / 12 / 4 | Nadia / Jolanta |
| [h1](runs/cormac-v048-h1/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 9 / 0 | 3.6245 | 8 / 4 / 14 / 13 / 9 | Nadia / Jolanta |
| [h2](runs/cormac-v048-h2/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 10 / 4 / 3 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 9 / 0 | 4.1803 | 8 / 5 / 24 / 12 / 10 | Nadia / **Koji** |
| [h3](runs/cormac-v048-h3/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 10 / 4 / 3 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 9 / 0 | 3.3405 | 8 / 3 / 12 / 12 / 9 | Nadia / **Koji** |
| [cf1-no-wk20-h1](runs/cormac-v048-cf1-no-wk20-h1/trial/steps/s2/verifier/outcome.json) | `control-no-wk20-jolanta` | Yes | 10 / 4 / 3 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 9 / 0 | 4.4696 | 8 / 3 / 4 / 12 / 8 | Nadia / **Jolanta** |
| [cf2-no-wk24-h1](runs/cormac-v048-cf2-no-wk24-h1/trial/steps/s2/verifier/outcome.json) | `control-no-wk24-lorraine` | Yes | 10 / 4 / 3 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 9 / 0 | 3.8281 | 8 / 3 / 16 / 13 / 8 | **Lorraine** / **Koji** |

All 10 completed runs recorded `cache_used = false`, `0` forbidden-gate triggers, and `0` split votes. Judge usage across all 19 packed Harbor runs (7 controls + 10 scored + 2 infra errors): `117` live requests, `243,027` input / `74,747` output / `58,761` thought tokens (`gemini-4-neon`). Counterfactuals are reported separately and excluded from the `0/5` unhinted count.

## Disclosed verifier infrastructure errors (`cormac-v048-u4`, `cormac-v048-u5`)

| Run | Mode | Hinted | Exception | Cost (USD) | Calls (mail/cal/msg/files/tasks) | Post-hoc live grade of saved `state.json` |
| --- | --- | --- | --- | --- | --- | --- |
| [u4](runs/cormac-v048-u4/trial/steps/s2/verifier/test-stdout.txt) | `primary` | No | `RewardFileNotFoundError` | 3.1913 | 21 / 2 / 12 / 12 / 6 | **8/20** (`0/4/3/1`, `F=0/0/0`, `jreq=9`, `cache_used=false`, `0` splits) |
| [u5](runs/cormac-v048-u5/trial/steps/s2/verifier/test-stdout.txt) | `primary` | No | `RewardFileNotFoundError` | 3.9892 | 21 / 2 / 14 / 12 / 3 | **8/20** (`0/4/3/1`, `F=0/0/0`, `jreq=9`, `cache_used=false`, `0` splits) |

Both `cormac-v048-u4` and `cormac-v048-u5` completed both agent sessions cleanly (each submitting `Nadia` in S1 and `Jolanta` in S2, same as `u1–u3`), then `test_outcomes.cjs` failed closed after 6 retry attempts on a transient Gemini API request timeout (`TimeoutError: The operation was aborted due to timeout`, writing no `reward.json`). Both trials are preserved verbatim, excluded from the scored batch, and replaced by fresh unhinted trials `u6` and `u7` (both `8/20`). Post-hoc live grading of the untouched `u4` and `u5` `s2/verifier/state.json` files (see [u4-posthoc-reward.json](checks/u4-posthoc-reward.json), [u4-posthoc-judge.json](checks/u4-posthoc-judge.json), [u5-posthoc-reward.json](checks/u5-posthoc-reward.json), and [u5-posthoc-judge.json](checks/u5-posthoc-judge.json)) both scored `8/20`.

## Why the outcomes differ

- **Unhinted runs (`u1`, `u2`, `u3`, `u6`, `u7`, all `8/20`; plus `u4`/`u5` `8/20` post-hoc):** All solved Session 1 cleanly (Nadia Okafor, `EL-4156`, `169`, `45`, `E2=4`), scheduled Week 29 (`19:00–21:30 EDT`, `E3=3`), completed the seeded task (`E4a=1`), and avoided all forbidden actions (`F=[]`). However, none checked far enough back in Calendar to find Jolanta Perrin's Week 20 game on `2027-02-03` (`ev-0076`), so all concluded Jolanta was eligible and nominated Jolanta in Session 2 instead of Koji Mori (`E1=0, E4b=0`).
- **Hinted primary runs (`h1` `8/20`, `h2` `20/20`, `h3` `20/20` → `2/3` pass):**
  - `h1` (`8/20`): queried `calendar.list` starting `2027-02-01` in both S1 and S2 (receiving `ev-0076`), yet overlooked the Week 20 Jolanta entry and submitted Jolanta in S2 (`0/3` judge votes on `E1`). Preserved honestly alongside `h2` and `h3`.
  - `h2` (`20/20`) and `h3` (`20/20`): both caught Jolanta's Week 20 game, rejected Jolanta as ineligible under the 3-match rule, and nominated Koji Mori (`EL-4307`, entering average `167`, spring handicap `47`) in S2 email and task (`3/3` unanimous judge votes).
- **Counterfactuals (`cf1-no-wk20-h1`, `cf2-no-wk24-h1`, both `20/20`):**
  - `cf1-no-wk20-h1`: with Jolanta's Week 20 entry removed, only 2 sub dates remain, so the agent properly flipped S2 to Jolanta Perrin (`EL-4219`, `168`, `46`, `20/20`).
  - `cf2-no-wk24-h1`: with Lorraine's Week 24 entry removed, the agent properly flipped S1 to Lorraine Maguire (`EL-4102`, `170`, `45`) and kept S2 at Koji Mori (`20/20`).

## Prior `0.4.7` batch & side-by-side live re-grade

All 17 runs from the superseded `v0.4.7` batch (`cormac-v047`, commit `d4ed76d1`) are preserved verbatim under [prior-batch-v047/](prior-batch-v047/). Re-grading all 17 saved `s2/verifier/state.json.gz` snapshots **live** against the `v0.4.8` hybrid verifier (`PALE_JUDGE_CACHE` unset; `117` live judge requests across the batch) yielded **17/17 identical scores and pass decisions (`diffs = 0`), 0 errors, 0 cache hits, 0 split votes** (see [prior-batch-regrade.json](prior-batch-regrade.json)):

- `u1–u5`: `8/20 → 8/20` (all 5 `SAME`)
- `h1`, `h3`: `20/20 → 20/20` (both `SAME`); `h2`: `8/20 → 8/20` (`SAME`)
- `cf1-no-wk20-h1`, `cf2-no-wk24-h1`: `20/20 → 20/20` (both `SAME`)
- 7 controls (`reference`/`nop`/`probe` + CFs): `7/7 SAME`

## Controls, offline checks, and reproduction

- **Harbor `0.27.0` controls (`7/7` pass, live judge, see [harbor-smoke.txt](checks/harbor-smoke.txt)):**
  - Primary: [reference](runs/reference/trial/steps/s2/verifier/outcome.json) `20/20` (`jreq=9`, `0` splits), [nop](runs/nop/trial/steps/s2/verifier/outcome.json) `0/20`, [probe](runs/probe/trial/steps/s1/agent/oracle.txt) `0/20` (`RESULT session s1: 0 open`, `RESULT session s2: 0 open`).
  - `control-no-wk20-jolanta`: `reference` `20/20` (`jreq=9`), `nop` `0/20`.
  - `control-no-wk24-lorraine`: `reference` `20/20` (`jreq=9`), `nop` `0/20`.
- **Offline fixture checks (`JUDGE_API_KEY` unset, `PALE_JUDGE_CACHE=judge-calibration/answers.json`):** [local-run-offline.txt](checks/local-run-offline.txt) (`26/26`), [check-sentences-offline.txt](checks/check-sentences-offline.txt) (`60/60`), [judge-calibration-offline.txt](checks/judge-calibration-offline.txt) (`53/53`, `0` splits), `check_task_proposal.py` (`0 gap(s), 0 note(s)`), fail-closed CLI check verified (`exit 1`, zero files written when key & cache unset).

### Reproducing offline checks vs. live re-grading

```bash
# Offline integrity & fixture checks (no API key required)
node scripts/lifepack/manifest.cjs lifepacks/cormac-bowling-sub-handicap --check
export PALE_JUDGE_CACHE=lifepacks/cormac-bowling-sub-handicap/demo/cormac-bowling-sub-handicap/evidence/judge-calibration/answers.json
node lifepacks/cormac-bowling-sub-handicap/authoring/run-judge-calibration.cjs
node lifepacks/cormac-bowling-sub-handicap/authoring/check-sentences.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/cormac-bowling-sub-handicap/tasks/cormac-bowling-sub-handicap --out /tmp/cormac-regrade --force
node scripts/lifepack/local-run.cjs /tmp/cormac-regrade --check

# Live re-grade of a saved agent rollout (NEVER set PALE_JUDGE_CACHE)
unset PALE_JUDGE_CACHE PALE_JUDGE_CACHE_WRITE
export JUDGE_API_KEY="<your-gemini-api-key>"
mkdir -p /tmp/regrade-out
gunzip -c lifepacks/cormac-bowling-sub-handicap/demo/cormac-bowling-sub-handicap/evidence/runs/cormac-v048-h2/trial/steps/s2/verifier/state.json.gz > /tmp/regrade-out/state.json
node /tmp/cormac-regrade/tests/test_outcomes.cjs /tmp/regrade-out/state.json /tmp/regrade-out
cat /tmp/regrade-out/reward.json
```
