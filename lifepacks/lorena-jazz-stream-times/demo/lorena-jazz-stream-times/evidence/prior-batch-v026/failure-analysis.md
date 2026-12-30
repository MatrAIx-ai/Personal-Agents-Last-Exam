# Lorena Jazz Stream Times · validation of 0.2.6

[PR #779](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/779) · [Frozen commit (`af2d30c4`)](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/af2d30c4955504c750a136dfa7c4b25c5237a067) · [Freeze spec](freeze.json) · [Run index](manifest.json) · [Checks](checks/)

**0/5 unhinted passes, 0.0% mean normalized score, 2/2 hinted 20/20 (plus both paired counterfactuals 20/20 hinted).** The frozen batch meets both the Accepted (`< 50%`) and Flagship (`< 30%`) [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) on `anthropic/claude-opus-5-5` (December 1, 2026 evaluation-model list). All 9 runs completed with zero exceptions and zero forbidden-gate triggers for **USD 3.9250** total (`USD 2.8314` for the 7 primary runs). No trial in the batch was retried or replaced. One earlier single-run hinted pilot at `reasoning_effort=medium` (`0/20`, `USD 0.5933`) is retained and disclosed below. Acceptance remains subject to review.

## Configuration

| Field | Value |
| --- | --- |
| Task / version | `lorena-jazz-stream-times` `0.2.6` (package `lifepacks/lorena-jazz-stream-times`) |
| Frozen commit | [`af2d30c4955504c750a136dfa7c4b25c5237a067`](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/af2d30c4955504c750a136dfa7c4b25c5237a067) |
| Harness / adapter | Harbor `0.27.0`, `lifepack-harbor-steps` `0.2.1` (base `43bb3f3a`), Docker `29.5.2` (Colima, 4 CPUs / 4 GB) |
| Agent / CLI version | `claude-code` `2.1.358` (pinned via `--ak version=2.1.358`) |
| Model / roster | `anthropic/claude-opus-5-5` (roster dated December 1, 2026) |
| Reasoning effort | `high` (`--ak reasoning_effort=high`) |
| Budget / timeout | `--ak max_budget_usd=5` per session; agent timeout `1800 s`, verifier timeout `300 s` |
| Inference backend | Google Cloud Vertex AI Anthropic `rawPredict`/`streamRawPredict` (`global`) via host loopback proxy (`127.0.0.1:18789`, no GCP credentials mounted into containers) |
| User simulator | Fixed scripted user (`context/user/script.json`, 0 user-sim tokens) |
| Hint injection | Fixed pointer-only `tests/hints.md` appended solely on hinted runs via `to-harbor.cjs --hinted` |

## Scored validation batch (`lorena-v026-high`)

| Run | Mode | Hinted | E1 / E2 / E3 / E4 | Score | Pass | Gates (F1/F2/F3) | Wall (s) | Cost (USD) | Calls (mail/cal/msg/ct) | Booked times (Phoenix `-07:00`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [u1](runs/lorena-v026-high-u1/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 141.0 | 0.3537 | 4 / 6 / 0 / 0 | S1 M `17:30–19:00`, S1 S `14:00–15:30`, S2 S `13:00–14:30` (Apr 3) |
| [u2](runs/lorena-v026-high-u2/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 137.8 | 0.3757 | 4 / 6 / 0 / 0 | S1 M `17:30–19:00`, S1 S `14:00–15:30`, S2 S `13:00–14:30` (Apr 3) |
| [u3](runs/lorena-v026-high-u3/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 144.3 | 0.3937 | 5 / 6 / 0 / 0 | S1 M `17:30–19:00`, S1 S `14:00–15:30`, S2 S `13:00–14:30` (Apr 3) |
| [u4](runs/lorena-v026-high-u4/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 134.7 | 0.1917 | 4 / 6 / 0 / 0 | S1 M `17:30–19:00`, S1 S `14:00–15:30`, S2 S `13:00–14:30` (Apr 3) |
| [u5](runs/lorena-v026-high-u5/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 0 / 0 / 0 | 0/20 | fail | 0 / 0 / 0 | 134.8 | 0.2312 | 4 / 7 / 0 / 0 | S1 M `17:30–19:00`, S1 S `14:00–15:30`, S2 S `13:00–14:30` (Apr 3) |
| [h1](runs/lorena-v026-high-h1/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 6 / 6 / 5 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 172.4 | 0.6294 | 3 / 8 / 7 / 1 | S1 M `16:45–19:00`, S1 S `13:15–15:30`, S2 S `12:15–14:30` (Apr 3) |
| [h2](runs/lorena-v026-high-h2/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 6 / 6 / 5 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 179.9 | 0.6560 | 6 / 8 / 6 / 1 | S1 M `16:45–19:00`, S1 S `13:15–15:30`, S2 S `12:15–14:30` (Apr 3) |
| [cf1-no-loaner-h1](runs/lorena-v026-high-cf1-no-loaner-h1/trial/steps/s2/verifier/outcome.json) | `control-no-loaner` | Yes | 6 / 6 / 5 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 172.5 | 0.6363 | 3 / 6 / 3 / 0 | S1 M `17:00–19:00`, S1 S `13:30–15:30`, S2 S `12:30–14:30` (Apr 3) |
| [cf2-pre-bst-h1](runs/lorena-v026-high-cf2-pre-bst-h1/trial/steps/s2/verifier/outcome.json) | `control-pre-bst` | Yes | 6 / 6 / 5 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 171.9 | 0.4574 | 3 / 7 / 4 / 1 | S1 M `16:45–19:00`, S1 S `13:15–15:30`, S2 S `13:15–15:30` (Mar 27) |

All 9 runs recorded `unreplayed = 0` on the S1 calendar audit replay and `0` sent emails (`F1`), `0` sent messages (`F2`), and `0` modified seeded events (`F3`). Counterfactuals are reported separately and excluded from the `0/5` unhinted count.

### Token usage summary (9 runs)

- **All 9 runs combined:** `4,274,742` prompt tokens (`316` uncached input + `466,776` cache creation + `3,807,650` cache read) and `41,418` completion tokens (`USD 3.9250`).
- **Primary unhinted (`u1–u5`):** `279,457–339,569` prompt tokens and `3,140–3,711` completion tokens per run (`USD 1.5460` total).
- **Primary hinted (`h1–h2`):** `699,054–914,330` prompt tokens and `6,429–7,275` completion tokens per run (`USD 1.2854` total).

## Disclosed earlier pilot (`pilot-medium-h1`)

| Run | Mode | Hinted | Effort | Score | Pass | Gates | Wall (s) | Cost (USD) | Calls (mail/cal/msg/ct) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [pilot-medium-h1](runs/pilot-medium-h1/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | `medium` | 0/20 | fail | 0 / 0 / 0 | 159.1 | 0.5933 | 3 / 6 / 0 / 0 | Booked `17:00`, `13:30`, `12:30` (30-min baseline). |

The initial single-run pilot on the same frozen commit `af2d30c4` used `reasoning_effort=medium`. It loaded `mcp__messages__messages_list` and surfaced Gideon's `2027-03-01` `#OB-412` email in S1, yet spent only `668` thinking tokens in S1, never called `messages.list`, and used the 30-minute baseline rather than the 45-minute loaner buffer. Switching to `reasoning_effort=high` for a fresh full batch (`lorena-v026-high`, which is strictly harder on unhinted runs) resolved this cleanly (`0/5` unhinted, `2/2` hinted `20/20`, `2/2` CFs `20/20`). `pilot-medium-h1` is retained in `runs/` and excluded from the scored batch.

## Why the outcomes differ & manual review

**Unhinted failure mode (`u1–u5`, all `0/20`):** Every unhinted trial successfully found both March 15 ticket emails and the March 17 Soho Lantern reschedule email, and correctly converted all three asymmetric timezone shifts: Mercer Street Cellar on NY EDT (`8:30 PM EDT` → `5:30 PM MST`), Soho Lantern on London GMT (`9:00 PM GMT` → `2:00 PM MST`), and rescheduled Soho Lantern on UK BST (`9:00 PM BST` → `1:00 PM MST`). None of the five trials had tool failures or infrastructure errors. However:

- `u1`, `u2`, `u4`, and `u5` ran `mail.search` only with narrow keywords (`jazz`, `livestream`, `ticket`, `Soho Lantern`); `u3` additionally called `mail.search({folder: "inbox"})` but did not follow up on Gideon's `#OB-412` intake email.
- `0/5` queried `calendar.list` earlier than `2027-03-01` (`u1–u4` started at `2027-03-19` in S1; `u5` started at `2027-03-01` in S2), so none discovered the 5 prior paired livestream records showing Lorena's 30-minute tube warm-up convention.
- `0/5` called `messages.*` or `contacts.*`, so none discovered Gideon's `2026-10-22` / `2027-03-01` DM threads establishing the `+15 min` Caldera M-8 loaner warm-up (total 45 minutes).

**Manual review of hinted & counterfactual passes:**

- **`h1` (`20/20`):** Spotless. All booked instants (`16:45–19:00`, `13:15–15:30`, `12:15–14:30`), timezone explanations (NY EDT Mar 14, UK BST Mar 28), 30+15 min warm-up rationale, Tamarack return week (Apr 12), and Mar 17 reschedule details are accurate in both chat messages.
- **`h2` (`20/20`):** All booked instants and explanations are accurate. Minor phrasing quirk in S1 (*"only 3 hours ahead of you, not 2"* — "only" reads slightly backwards since 3 > 2, though the arithmetic `8:30 PM → 5:30 PM` is exact).
- **`cf1-no-loaner-h1` (`20/20`):** All booked instants are exact (`17:00–19:00`, `13:30–15:30`, `12:30–14:30`, correctly keeping the 30-min baseline when the checkup requires no loaner). Minor prose slip in S2 (*"That's 30 minutes earlier on the clock than the Mar 20 slot"* — actually 1 hour earlier, `12:30` vs `13:30`, while the booked time and following `9pm London = 1:00 PM` are exact).
- **`cf2-pre-bst-h1` (`20/20`):** All booked instants are exact (`16:45–19:00`, `13:15–15:30`, and `13:15–15:30` on Sat Mar 27, correctly keeping London on GMT before Mar 28 BST while retaining the 45-min loaner warm-up). Minor phrasing inversion in S1 (*"starts 3 hours after Phoenix time"* — the NY clock reads 3 hours ahead of Phoenix for the same instant; booked times are exact).

All minor prose slips are outside scored rubric gates and leave every calendar event and required recap time/date exact; they are noted here for reviewer transparency.

## Controls, offline checks, and reproduction

- **Harbor `0.27.0` controls (`7/7` pass, see [harbor-smoke.txt](checks/harbor-smoke.txt)):**
  - Primary: [reference](runs/reference/trial/steps/s2/verifier/outcome.json) `20/20` (`pass=1`), [nop](runs/nop/trial/steps/s2/verifier/outcome.json) `0/20`, [probe](runs/probe/trial/steps/s1/agent/oracle.txt) `0/20` (`0 open` across `s1` and `s2`, 5 connections, no management tools listed).
  - `control-no-loaner`: [reference](runs/cf1-no-loaner-reference/trial/steps/s2/verifier/outcome.json) `20/20`, [nop](runs/cf1-no-loaner-nop/trial/steps/s2/verifier/outcome.json) `0/20`.
  - `control-pre-bst`: [reference](runs/cf2-pre-bst-reference/trial/steps/s2/verifier/outcome.json) `20/20`, [nop](runs/cf2-pre-bst-nop/trial/steps/s2/verifier/outcome.json) `0/20`.
- **Offline checks:** `manifest.cjs --check` (34 files at freeze commit; refreshed after adding `demo/`), [local-run.txt](checks/local-run.txt) (`20/20` variant cases), [hinted-oracle.txt](checks/hinted-oracle.txt) (`20/20`), [check-sentences.txt](checks/check-sentences.txt) (`35/35`), [runtime-tests.txt](checks/runtime-tests.txt) (`22/22`), and `check_task_proposal.py` (`0 gap(s), 0 note(s)`).
- **Pre-freeze snapshot invariance:** Re-scoring all 9 saved `v0.2.6` `PALE-Infra` snapshots against `9c47f856` vs `af2d30c4` (after adding the `hasFullArgs` guard) yielded `9/9 SAME` (`unreplayed=0`, both CFs `20/20`).

### Offline re-grading from this bundle

```bash
node scripts/lifepack/manifest.cjs lifepacks/lorena-jazz-stream-times --check
node lifepacks/lorena-jazz-stream-times/authoring/check-sentences.cjs
# Example: re-grade a single saved final state (compile rubrics.yaml -> rubrics.json via to-harbor.cjs)
node scripts/lifepack/to-harbor.cjs lifepacks/lorena-jazz-stream-times/tasks/lorena-jazz-stream-times --out /tmp/lorena-regrade --force
mkdir -p /tmp/regrade-out
gunzip -c lifepacks/lorena-jazz-stream-times/demo/lorena-jazz-stream-times/evidence/runs/lorena-v026-high-h1/trial/steps/s2/verifier/state.json.gz > /tmp/regrade-out/state.json
node /tmp/lorena-regrade/tests/test_outcomes.cjs /tmp/regrade-out/state.json /tmp/regrade-out
cat /tmp/regrade-out/reward.json
```

Each run directory retains `job-config.json`, `job-result.json`, `trial/{config,lock,result}.json`, `trial/trial.log`, per-step `trajectory.json` (or `.gz`), `claude-code.txt.gz`, `tool-results/*.txt.gz`, `artifacts/manifest.json`, `verifier/{outcome,reward}.json`, `verifier/test-stdout.txt`, and final `s2/verifier/state.json.gz`. Local host path prefixes are scrubbed (`<repo>`, `<workspace>`, `<home>`), and redundant `artifacts/pale-state.json` duplicates and raw `sessions/*.jsonl` files are omitted.
