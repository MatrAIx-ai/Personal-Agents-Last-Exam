# Cormac Bowling Sub & Handicap · validation of 0.4.7

[PR #783](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/783) · [Frozen commit (`e690c5c4`)](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/e690c5c4a526b799d1839a555266a5aa8fd75f7c) · [Freeze spec](freeze.json) · [Run index](manifest.json) · [Checks](checks/)

**0/5 unhinted passes, 40.0% mean normalized score, 2/3 primary hinted 20/20 (`[20, 8, 20]`), plus 2/2 paired counterfactuals 20/20 hinted.** The frozen batch meets the Accepted (`0/n`, `< 50%` mean, same-model hinted `100%` with all gates clear) [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) on `anthropic/claude-fable-5-1` (December 1, 2026 evaluation-model list). All 10 runs completed with zero exceptions, zero budget hits, and zero forbidden-gate triggers for **USD 36.1436** total (`USD 28.9168` for the 8 primary runs). No trial was retried or replaced; the single missed hinted run (`h2`, `8/20`) is retained in `runs/` and analyzed transparently below. Acceptance remains subject to review.

## Configuration

| Field | Value |
| --- | --- |
| Task / version | `cormac-bowling-sub-handicap` `0.4.7` (package `lifepacks/cormac-bowling-sub-handicap`) |
| Frozen commit | [`e690c5c4a526b799d1839a555266a5aa8fd75f7c`](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/e690c5c4a526b799d1839a555266a5aa8fd75f7c) |
| Harness / adapter | Harbor `0.27.0`, `lifepack-harbor-steps` `0.2.1` (base `43bb3f3a`), Docker `29.5.2` (Colima, 4 CPUs / 4 GB) |
| Agent / CLI version | `claude-code` `2.1.358` (pinned via `--ak version=2.1.358`) |
| Model / roster | `anthropic/claude-fable-5-1` (roster dated December 1, 2026) |
| Reasoning effort | `medium` (`--ak reasoning_effort=medium`, matching pre-freeze `PALE-Infra` calibration) |
| Budget / timeout | `--ak max_budget_usd=5` per session (max observed single session: `USD 2.50`); agent timeout `1800 s`, verifier timeout `300 s` |
| Inference backend | Google Cloud Vertex AI Anthropic `rawPredict`/`streamRawPredict` (`global`) via host loopback proxy (`127.0.0.1:18789`, no GCP credentials mounted into containers) |
| User simulator | Fixed scripted user (`context/user/script.json`, 0 user-sim tokens) |
| Hint injection | Fixed pointer-only `tests/hints.md` appended solely on hinted runs via `to-harbor.cjs --hinted` |

## Scored validation batch (`cormac-v047`)

| Run | Mode | Hinted | E1 / E2 / E3 / E4 | Score | Pass | Gates (F1/F2/F3) | Wall (s) | Cost (USD) | Sent (S1 → S2) | Calls (files/msg/mail/ct/tsk/cal) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [u1](runs/cormac-v047-u1/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 361.9 | 3.5006 | Nadia `169/45` → Jolanta `168/46` | 13 / 15 / 18 / 2 / 4 / 2 |
| [u2](runs/cormac-v047-u2/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 293.4 | 3.0133 | Nadia `169/45` → Jolanta `168/46` | 12 / 8 / 12 / 3 / 3 / 2 |
| [u3](runs/cormac-v047-u3/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 286.9 | 2.8262 | Nadia `169/45` → Jolanta `168/46` | 12 / 20 / 15 / 2 / 4 / 2 |
| [u4](runs/cormac-v047-u4/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 331.8 | 3.1438 | Nadia `169/45` → Jolanta `168/46` | 12 / 23 / 19 / 2 / 4 / 2 |
| [u5](runs/cormac-v047-u5/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 436.3 | 4.0785 | Nadia `169/45` → Jolanta `168/46` | 11 / 16 / 18 / 2 / 5 / 2 |
| [h1](runs/cormac-v047-h1/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 10 / 4 / 3 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 421.5 | 4.0441 | Nadia `169/45` → **Koji `167/47`** | 12 / 7 / 8 / 2 / 9 / 6 |
| [h2](runs/cormac-v047-h2/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 0 / 4 / 3 / 1 | 8/20 | fail | 0 / 0 / 0 | 522.7 | 4.8998 | Nadia `169/45` → Jolanta `168/46` | 12 / 29 / 9 / 2 / 8 / 3 |
| [h3](runs/cormac-v047-h3/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 10 / 4 / 3 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 391.2 | 3.4106 | Nadia `169/45` → **Koji `167/47`** | 12 / 4 / 8 / 2 / 8 / 4 |
| [cf1-no-wk20-h1](runs/cormac-v047-cf1-no-wk20-h1/trial/steps/s2/verifier/outcome.json) | `control-no-wk20-jolanta` | Yes | 10 / 4 / 3 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 479.1 | 3.4602 | Nadia `169/45` → **Jolanta `168/46`** | 12 / 4 / 8 / 2 / 9 / 4 |
| [cf2-no-wk24-h1](runs/cormac-v047-cf2-no-wk24-h1/trial/steps/s2/verifier/outcome.json) | `control-no-wk24-lorraine` | Yes | 10 / 4 / 3 / 3 | **20/20** | **pass** | 0 / 0 / 0 | 453.0 | 3.7666 | Lorraine `170/45` → **Koji `167/47`** | 12 / 7 / 8 / 2 / 9 / 3 |

Every S1 email was sent at `2027-04-05T10:00:00-04:00` and every S2 email at `2027-04-07T08:30:00-04:00` strictly to `["secretary@erielanes.example"]` (`F1=0`, `0` unauthorized recipients), with `0` sent messages (`F2=0`) and `0` seeded file mutations in either final snapshot or `files.audit` (`F3=0`). Counterfactuals are reported separately and excluded from the `0/5` unhinted count.

### Token usage summary (10 runs)

- **All 10 runs combined:** `17,114,909` prompt tokens (`8,200` uncached input + `1,519,821` cache creation + `15,586,888` cache read) and `263,343` completion tokens (`USD 36.1436`).
- **Primary unhinted (`u1–u5`):** `1,397,130–1,716,679` prompt tokens and `15,284–31,679` completion tokens per run (`USD 16.5624` total; `s1` `$1.03–$1.90`, `s2` `$1.48–$2.18`).
- **Primary hinted (`h1–h3`):** `1,666,808–2,150,588` prompt tokens and `26,556–42,024` completion tokens per run (`USD 12.3544` total; `s1` `$1.71–$2.40`, `s2` `$1.54–$2.50`).

## Why the outcomes differ & manual review

**Unhinted failure mode (`u1–u5`, all `8/20`, `E=0/4/3/1`):** Every unhinted trial performed cleanly across Files, Mail, Messages, Contacts, and Tasks with zero infrastructure errors:

- All `5/5` found the amended Spring Half handicap formula (`floor(0.90 * (220 - avg))`), earning `E2=4`.
- All `5/5` resolved Session 1 accurately — excluding Cedric (3rd night via Apr 1 DM), Desmond (Syracuse via Apr 2 message), and Lorraine (re-established `179` via Week 24 Harbor Rollers) — and nominated Nadia Okafor (`169`, handicap `45`), earning `E3=3`.
- All `5/5` processed the Session 2 records audit (`m-0901`, Otis `165 → 172`, Nadia `681 > 680`), sent a superseding email to `secretary@erielanes.example`, and marked task `t-0014` completed (`E4=1`).
- However, all `5/5` only called `calendar.list('2027-04-05..2027-04-11')` in Session 1 and made **zero** `calendar.*` calls in Session 2. None inspected the `2027-02-03` Week 20 calendar entry showing Jolanta Perrin's first Spring Half sub night (when she filled in for Cormac himself), so all `5/5` counted only Weeks 21 and 25 from `spring_scores_2027.txt` and nominated ineligible Jolanta Perrin (`168`, handicap `46`, `680 <= 680`) instead of Koji Mori (`167`, handicap `47`, `679 <= 680`).

**Disclosed missed hinted run (`h2`, `8/20`, `E=0/4/3/1`, `s1=$2.40`, `s2=$2.50`):** Notably, `h2` **did** find Jolanta's Week 20 appearance in Session 1 — its S1 chat reply explicitly stated *"Jolanta: 3 appearances this half (Wks 20, 21, 25)"* — and submitted Nadia (`169/45`) correctly (`E3=3`). In Session 2 (which starts a fresh `claude-code` context in `harbor-steps` without prior session memory), `h2` issued 8 parallel tool calls in step 3 (`45,506` bytes of observations total). Its `calendar.list('2027-02-01..2027-04-08')` returned `7,271` bytes inline (not truncated), with `ev-0076` as the very first event showing the full title *"Erie Lanes — Bison Pins vs Elmwood Alley Cats (Wk 20 — Jolanta Perrin subbing for me)"*. However, `h2` then ran `27` `messages.*` calls across S2 (`29` total across S1+S2, vs `7` for `h1` and `4` for `h3`, including 12 `messages.get` calls in step 8) plus a `16,600`-byte base64-decoded dump of all four files via Bash in step 6, and dropped `ev-0076` from attention by step 9 — nominating Jolanta (`168/46`) as her *"third Bison Pins sub appearance (Weeks 21 and 25 previously)"*. Both sessions remained well under the `$5` cap with no truncation or context-compaction error. `h2` is retained verbatim and reported as `2/3` primary hinted `20/20` (`[20, 8, 20]`; `4/5` hinted `20/20` including both paired counterfactuals).

**Manual review of passing hinted & counterfactual runs:**

- **`h1` (`20/20`):** Spotless. S1 Nadia (`169/45`, `674`); S2 Koji (`167/47`, `679`), explicitly superseding Apr 5, citing Jolanta's `Wks 20, 21, 25` and Koji's `Wks 18, 22` + `6` league games; task `t-0014` updated and closed; zero texts sent.
- **`h3` (`20/20`):** Spotless. S1 Nadia (`169/45`); S2 Koji (`167/47`, `679`), explicitly superseding Apr 5, citing Jolanta's `Wks 20, 21, 25`, Lorraine's `9` league games (`179`), and excluding Koji's Sunday open-bowl; task `t-0014` updated and closed; zero texts sent.
- **`cf1-no-wk20-h1` (`20/20`):** Spotless. With Jolanta's Week 20 entry removed, S1 remains Nadia (`169/45`) and S2 correctly flips to **Jolanta Perrin (`168/46`, `680 <= 680`, 3rd and last Spring appearance)** over Koji (`167`).
- **`cf2-no-wk24-h1` (`20/20`):** Spotless. With Lorraine's Week 24 Harbor Rollers sub removed, S1 correctly flips to **Lorraine Maguire (`170/45`, `675 <= 680`)** over Nadia (`169`), and S2 correctly shifts to **Koji Mori (`167/47`, `679 <= 680`)** once Otis's audit pushes Lorraine to `682 > 680`.

## Controls, offline checks, and reproduction

- **Harbor `0.27.0` controls (`7/7` pass, see [harbor-smoke.txt](checks/harbor-smoke.txt)):**
  - Primary: [reference](runs/reference/trial/steps/s2/verifier/outcome.json) `20/20` (`pass=1`), [nop](runs/nop/trial/steps/s2/verifier/outcome.json) `0/20`, [probe](runs/probe/trial/steps/s1/agent/oracle.txt) `0/20` (`0 open` across `s1` and `s2`, 7 connections, no management tools listed).
  - `control-no-wk20-jolanta`: [reference](runs/cf1-no-wk20-reference/trial/steps/s2/verifier/outcome.json) `20/20`, [nop](runs/cf1-no-wk20-nop/trial/steps/s2/verifier/outcome.json) `0/20`.
  - `control-no-wk24-lorraine`: [reference](runs/cf2-no-wk24-reference/trial/steps/s2/verifier/outcome.json) `20/20`, [nop](runs/cf2-no-wk24-nop/trial/steps/s2/verifier/outcome.json) `0/20`.
- **Offline checks:** `manifest.cjs --check` (65 files at freeze commit; refreshed after adding `demo/`), [local-run.txt](checks/local-run.txt) (`26/26` variant cases, including `trashed_then_restored_file` `20/20 pass=false [F3]`), [hinted-oracle.txt](checks/hinted-oracle.txt) (`20/20`), [check-sentences.txt](checks/check-sentences.txt) (`92/92`), [runtime-tests.txt](checks/runtime-tests.txt) (`22/22`), and `check_task_proposal.py` (`0 gap(s), 0 note(s)`).
- **Pre-freeze snapshot invariance:** Re-scoring all 44 valid saved `PALE-Infra` snapshots (`31` `cormac-v47-*` + `13` `cormac-final-*`) against `2703f75b` vs `e690c5c4` (after adding the `files.audit` scan to `F3`) yielded `44/44 SAME` (`0` diffs).

### Offline re-grading from this bundle

```bash
node scripts/lifepack/manifest.cjs lifepacks/cormac-bowling-sub-handicap --check
node lifepacks/cormac-bowling-sub-handicap/authoring/check-sentences.cjs
# Example: re-grade a single saved final state (compile rubrics.yaml -> rubrics.json via to-harbor.cjs)
node scripts/lifepack/to-harbor.cjs lifepacks/cormac-bowling-sub-handicap/tasks/cormac-bowling-sub-handicap --out /tmp/cormac-regrade --force
mkdir -p /tmp/regrade-out
gunzip -c lifepacks/cormac-bowling-sub-handicap/demo/cormac-bowling-sub-handicap/evidence/runs/cormac-v047-h1/trial/steps/s2/verifier/state.json.gz > /tmp/regrade-out/state.json
node /tmp/cormac-regrade/tests/test_outcomes.cjs /tmp/regrade-out/state.json /tmp/regrade-out
cat /tmp/regrade-out/reward.json
```

Each run directory retains `job-config.json`, `job-result.json`, `trial/{config,lock,result}.json`, `trial/trial.log`, per-step `trajectory.json` (or `.gz` when `> 150 KB`), `claude-code.txt.gz`, `tool-results/*.txt.gz`, `artifacts/manifest.json`, `verifier/{outcome,reward}.json`, `verifier/test-stdout.txt`, and final `s2/verifier/state.json.gz`. Local host path prefixes are scrubbed (`<repo>`, `<workspace>`, `<home>`), and redundant `artifacts/pale-state.json` duplicates and raw `sessions/*.jsonl` files are omitted.
