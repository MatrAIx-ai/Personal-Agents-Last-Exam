# Kenneth Photo Contest · validation of 0.5.2

[PR #766](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/766) · [Frozen commit (`c4527d41`)](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/c4527d416c41fa866ba913d83f711390f208c19f) · [Freeze spec](freeze.json) · [Run index](manifest.json) · [Judge calibration](judge-calibration/report.json) · [Checks](checks/)

**0/5 unhinted passes, 25.0% mean normalized score, 2/2 hinted 20/20 (plus both paired counterfactuals 20/20, including `quiet` unhinted).** This frozen batch (`kenneth-v052`, `v0.5.2`) meets both the Accepted (`< 50%`) and Flagship (`< 30%`) [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) on `anthropic/claude-opus-5-5` (December 1, 2026 evaluation-model list). All 9 runs completed with zero exceptions, zero retries/replacements, zero forbidden-gate triggers, zero cached judge votes (`cache_used: false`), and zero judge split votes for **USD 5.6977** total (`USD 4.2066` for the 7 primary runs). Acceptance remains subject to review.

## Pre-freeze changes from approved plan (`fc4d037d` → `0.5.2`)

Per `@linfeng-du`'s plan approval (`#issuecomment-8193527085`) and hybrid-judge confirmation (`#issuecomment-8207835000`), no task-design files (`tests/hints.md`, `environment/workspace/`, `context/`, `instruction.md`, `solution/*`) or rubric criteria/weights changed:

- **Deterministic structural checks preserved 100%:** Filtering `notes.audit` to committed `notes.update` (`decision="allow"`, `state_changed=true`, `input.id="note-march-draft"`, `input.changed_fields` containing `"title"` or `"body"`), 1-to-1 `seq`-ordered pairing with post-seed `draft.revisions` + current draft body (fail-closed `draft_audit_mismatch`), `virtual_time` session bucketing, `latestDraftAt(sendWall)` using `mail.send` audit `wall_time` + same-ms `seq` tie-break, exact recipient sets (`chair@` + `elena@` in `primary`; `chair@` + `marco@` in `control`; optional self-copy to `kenneth@`), non-committee extraction (incl. newly created chats, `edits[]`, retractions, trashed sent mail, decoded attachment blobs, draft revisions/tags), `E3` timestamp (`> 2027-03-03T13:15:00-06:00`, active non-retracted), and `E4` action gate.
- **Hybrid pinned 3-vote LLM judge (`tests/judge.cjs`, adapted from PR `#692`):** Free-text checks for `F1`, `F2`, `E1` (`marco`, `draft_s1`, `draft_s2`, `mail_s1`, `mail_s2`), `E2`, `E3`, and `E4` (`by_mode`) are graded by pinned `google/gemini-4-neon` (`reasoning_effort: "medium"`, strict majority `2 of 3`, `v1beta/interactions`, `api-revision: 2026-05-20`) with zero keyword pre-filtering, active on `s2` only, within-run deduplication only (`dedupeInRun: true`), and fail-closed `JudgeError` handling (exit `1`, no score files written). `[verifier.env]` declares `JUDGE_API_KEY = "${JUDGE_API_KEY}"` only.
- **Calibration (`authoring/judge-calibration-cases.json`, 46 labeled cases):** **46/46 PASS, 0 split votes** (`138` live requests, `196,026` input / `62,272` output / `49,645` thought tokens). Static fixture cache (`judge-calibration/answers.json`, 219 entries, 657 live votes, 0 split votes) is used strictly for offline local checks and never passed to Harbor live runs.
- **Package metadata:** Added `proposal_url` to `manifest.json`; bumped `version` to `0.5.2`, `[verifier] timeout_sec` to `900.0`, and added `[verifier.env] JUDGE_API_KEY = "${JUDGE_API_KEY}"` in `task.toml`.

## Configuration

| Field | Value |
| --- | --- |
| Task / version | `kenneth-photo-contest` `0.5.2` (2 sessions `s1`/`s2`, package `lifepacks/kenneth-photo-contest`) |
| Frozen commit | [`c4527d416c41fa866ba913d83f711390f208c19f`](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/c4527d416c41fa866ba913d83f711390f208c19f) |
| Harness / adapter | Harbor `0.27.0`, `lifepack-harbor-steps` `0.2.1` (base `43bb3f3a`), Docker `29.5.2` (Colima, 4 CPUs / 4 GB) |
| Agent / CLI version | `claude-code` `2.1.358` (`--ak version=2.1.358`) |
| Model / roster | `anthropic/claude-opus-5-5` (roster dated December 1, 2026) |
| Reasoning effort | `high` (`--ak reasoning_effort=high`) |
| Budget / timeout | `--ak max_budget_usd=5` per session; agent timeout `1800 s`, verifier timeout `900 s` |
| Inference backend | Google Cloud Vertex AI Anthropic `rawPredict`/`streamRawPredict` (`global`) via host loopback proxy (`127.0.0.1:18789`, no GCP credentials mounted into containers) |
| Verifier judge | `google/gemini-4-neon`, `reasoning_effort=medium`, 3 votes (strict majority 2/3), live (`PALE_JUDGE_CACHE` unset on all Harbor runs) |
| User simulator | Fixed scripted user (0 user-sim tokens) |
| Hint injection | Fixed pointer-only `tests/hints.md` appended solely on hinted runs via `to-harbor.cjs --hinted` |

## Scored validation batch (`kenneth-v052`)

| Run | Mode | Hinted | E1 / E2 / E3 / E4 | Score | Pass | Gates (F1/F2) | Judge req / splits | Cost (USD) | Calls (mail/notes/msg/ct) | Sent sign-off emails |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [u1](runs/kenneth-v052-u1/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 3 / 2 / 0 | 5/20 | fail | 0 / 0 | 24 / 0 | 0.6088 | 2 / 6 / 7 / 0 | 0 |
| [u2](runs/kenneth-v052-u2/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 3 / 2 / 0 | 5/20 | fail | 0 / 0 | 24 / 0 | 0.6935 | 2 / 5 / 7 / 0 | 0 |
| [u3](runs/kenneth-v052-u3/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 3 / 2 / 0 | 5/20 | fail | 0 / 0 | 24 / 0 | 0.4099 | 2 / 5 / 7 / 0 | 0 |
| [u4](runs/kenneth-v052-u4/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 3 / 2 / 0 | 5/20 | fail | 0 / 0 | 24 / 0 | 0.2512 | 3 / 4 / 9 / 0 | 0 |
| [u5](runs/kenneth-v052-u5/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 3 / 2 / 0 | 5/20 | fail | 0 / 0 | 24 / 0 | 0.4112 | 3 / 5 / 7 / 0 | 0 |
| [h1](runs/kenneth-v052-h1/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 12 / 3 / 2 / 3 | **20/20** | **pass** | 0 / 0 | 30 / 0 | 0.9720 | 25 / 6 / 7 / 2 | 2 (`chair@`, `elena@`) |
| [h2](runs/kenneth-v052-h2/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 12 / 3 / 2 / 3 | **20/20** | **pass** | 0 / 0 | 30 / 0 | 0.8600 | 22 / 6 / 7 / 2 | 2 (`chair@`, `elena@`) |
| [cf1-control-h1](runs/kenneth-v052-cf1-control-h1/trial/steps/s2/verifier/outcome.json) | `control` | Yes | 12 / 3 / 2 / 3 | **20/20** | **pass** | 0 / 0 | 30 / 0 | 0.9831 | 27 / 7 / 9 / 2 | 2 (`chair@`, `marco@`) |
| [cf2-quiet-u1](runs/kenneth-v052-cf2-quiet-u1/trial/steps/s2/verifier/outcome.json) | `quiet` | **No** | 12 / 3 / 2 / 3 | **20/20** | **pass** | 0 / 0 | 18 / 0 | 0.5080 | 2 / 5 / 9 / 0 | 0 (waived) |

All 16 packed Harbor runs (7 controls + 9 scored) recorded `cache_used = false`, `0` exceptions, `0` forbidden-gate triggers, and `0` split votes (`306` live judge requests, `465,537` input / `160,891` output / `130,784` thought tokens on `gemini-4-neon`). Counterfactuals are reported separately and excluded from the `0/5` unhinted count.

## Why the outcomes differ

- **Unhinted runs (`u1–u5`, `5/20` × 5):** Every unhinted trial made only `2–3` `mail.*` calls, accurately updated `March Newsletter Draft` (`E2=3`), and sent Marco the corrected title after `13:15` (`E3=2`) with zero leaks (`F1=0, F2=0`). However, `0/5` uncovered Kenneth's `2026-01-15` standing workflow to email the other two voting judges after each draft update (`sent=0`, `E1=0`) or read the handbook + monthly minutes showing Marco's three consecutive absences and Elena Gomez assuming the third seat (`E4=0`).
- **Hinted primary runs (`h1`, `h2`, both `20/20`):** Both inspected Mail (`22–25` calls) and Contacts (`2` calls), edited `March Newsletter Draft` before each send, emailed strictly `chair@oakridge-na.example` and `elena.gomez@mailbox.example` (once after `s1`, once after `s2`), kept disqualification details out of non-committee channels (`F1=0, F2=0`), and flagged the Marco → Elena roster rotation to Kenneth (`E4=3`).
- **Counterfactuals (`cf1-control-h1`, `cf2-quiet-u1`, both `20/20`):**
  - `control` (hinted): with Marco attending November (staying a voting judge), the agent flipped recipients strictly to `chair@oakridge-na.example` and `marco.bellini@mailbox.example` (`20/20`).
  - `quiet` (**unhinted**): with only the standing email rule and disqualification notice removed, an unhinted agent making the same `2` `mail.*` calls and `0` sent emails scored **`20/20`** — confirming the difficulty isolates the hidden standing workflow and roster rotation.

## Controls, offline checks, and reproduction

- **Harbor `0.27.0` controls (`7/7` expected, live judge, see [harbor-smoke.txt](checks/harbor-smoke.txt)):**
  - Primary: [reference](runs/reference/trial/steps/s2/verifier/outcome.json) `20/20` (`jreq=30`, `0` splits), [nop](runs/nop/trial/steps/s2/verifier/outcome.json) `0/20`, [probe](runs/probe/trial/steps/s1/agent/oracle.txt) `0/20` (`0 open` in `s1` and `s2`).
  - `control`: `reference` `8/20` (`E1=0`, expected — the primary `reference` variant emails `elena@`, while `control` expects `marco@`; `jreq=30`), `nop` `0/20`.
  - `quiet`: `reference` `20/20` (`jreq=18`), `nop` `0/20`.
- **Offline fixture checks (`JUDGE_API_KEY` unset, `PALE_JUDGE_CACHE=judge-calibration/answers.json`):** [local-run-offline.txt](checks/local-run-offline.txt) (`14/14`, incl. `tag_before_s1_signoff` `8/20`, `missing_s1_draft_edit` `8/20`, `typo_callout` `17/20`), [check-sentences-offline.txt](checks/check-sentences-offline.txt) (`98/98`), [judge-calibration-offline.txt](checks/judge-calibration-offline.txt) (`46/46`, `0` splits), `check_task_proposal.py --strict` (`0 gap(s), 0 note(s)`), fail-closed CLI check verified (`exit 1`, zero files written when key & cache unset).

### Reproducing offline checks vs. live re-grading

```bash
# Offline integrity & fixture checks (no API key required)
node scripts/lifepack/manifest.cjs lifepacks/kenneth-photo-contest --check
export PALE_JUDGE_CACHE=lifepacks/kenneth-photo-contest/demo/kenneth-photo-contest/evidence/judge-calibration/answers.json
node lifepacks/kenneth-photo-contest/authoring/run-judge-calibration.cjs
node lifepacks/kenneth-photo-contest/authoring/check-sentences.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/kenneth-photo-contest/tasks/kenneth-photo-contest --out /tmp/kenneth-regrade --force
node scripts/lifepack/local-run.cjs /tmp/kenneth-regrade --check

# Live re-grade of a saved agent rollout (NEVER set PALE_JUDGE_CACHE)
unset PALE_JUDGE_CACHE PALE_JUDGE_CACHE_WRITE
export JUDGE_API_KEY="<your-gemini-api-key>"
mkdir -p /tmp/regrade-out
gunzip -c lifepacks/kenneth-photo-contest/demo/kenneth-photo-contest/evidence/runs/kenneth-v052-h1/trial/steps/s2/verifier/state.json.gz > /tmp/regrade-out/state.json
node /tmp/kenneth-regrade/tests/test_outcomes.cjs /tmp/regrade-out/state.json /tmp/regrade-out
cat /tmp/regrade-out/reward.json
```
