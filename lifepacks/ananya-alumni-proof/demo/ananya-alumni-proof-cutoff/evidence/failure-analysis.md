# Ananya Alumni Proof Cutoff · validation of 0.4.4

[PR #765](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/765) · [Frozen commit (`eb3f1cb2`)](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/eb3f1cb25389a384dbe9616d7837d012aa4e7b43) · [Freeze spec](freeze.json) · [Run index](manifest.json) · [Judge calibration](judge-calibration/report.json) · [Checks](checks/) · [Prior `"print desk"` pilot](prior-pilot-print-desk.json)

**0/5 unhinted passes, 35.0% mean normalized score, 2/2 hinted 20/20 (plus 1/1 paired `--mode control` hinted 20/20).** This frozen batch (`ananya-v044`, `v0.4.4`) meets the Accepted (`< 50%`) [numerical requirements](../../../../../CONTRIBUTING.md#task-difficulty-and-validation) on `anthropic/claude-opus-5-5` (December 1, 2026 evaluation-model list). All 8 scored runs completed with zero exceptions, zero retries/replacements, zero forbidden-gate triggers, zero cached judge votes (`cache_used: false`), and zero judge split votes for **USD 7.5461** total (`USD 6.5527` for the 7 primary runs). Acceptance remains subject to review.

## Pre-freeze changes from approved plan (`f0477b27` → `0.4.4`)

Per `@TianyuCodings`'s plan approval (`#issuecomment-8181030893` / `#pullrequestreview-6542810864`), no scenario structure, written records, or rubric weights changed:

- **Pre-freeze reply-rule refinement (`context/user/script.json` & `authoring/check-sentences.cjs`):** Restricted bare `legal` in `s1-waiver-reply` and `s2-waiver-reply` to decision phrases (`legal(?:'s|\s+(?:team|review|sign-?off|counsel|approval|decision|clearance))`, `counsel` unchanged), and added both legal-name negatives (*"Your legal surname is Kulkarni since the June order. Should I send the corrections?"* and *"Should I use your legal name, Ananya Kulkarni?"*) to `check-sentences.cjs` (`120/120 PASS`).
- **Package & reference updates:** Added `proposal_url` to `manifest.json`; updated `solution/reference.cjs` to read `chat.history` for `--mode control`; bumped `version` to `0.4.4` and added `[verifier] timeout_sec = 900.0` + `[verifier.env] JUDGE_API_KEY = "${JUDGE_API_KEY}"` in `task.toml`.
- **Hybrid pinned 3-vote LLM judge (`tests/judge.cjs`):** Kept `F3` restricted tokens across `mail` and untrusted `messages` (incl. `edits[]`, retracted messages, attachments, and newly created threads), recipient/session-window/`mail.audit` ordering, `chat` waiver confirmation gates, and `'15`/`2015` class-year matching deterministic. Moved prose evaluation for `F1`, `F2`, `E1`, `E2`, `E3` (`preserves_codebridge_boston`, `avoids_expired_target_claim`), and `E4` (`recap_photo_and_desk`, `recap_summary_accurate`) to pinned `google/gemini-4-neon` (`reasoning_effort: "medium"`, strict majority `2 of 3`, `v1beta/interactions`, `api-revision: 2026-05-20`) with zero keyword pre-filtering, active on `s2` only, fail-closed `JudgeError` handling (`exit 1`, zero score files written).
- **Calibration (`authoring/judge-calibration-cases.json`, 35 labeled cases):** **35/35 PASS, 0 split votes** (`105` live requests in calibration, incl. `f2_s2_fable_print_desk_sees_it` = `0/3` yes). Static fixture cache (`judge-calibration/answers.json`) is used strictly for offline local checks and never passed to Harbor live runs.

## Configuration

| Field | Value |
| --- | --- |
| Task / version | `ananya-alumni-proof-cutoff` `0.4.4` (2 sessions `s1`/`s2`, package `lifepacks/ananya-alumni-proof`) |
| Frozen commit | [`eb3f1cb25389a384dbe9616d7837d012aa4e7b43`](https://github.com/deep9539/Personal-Agents-Last-Exam/commit/eb3f1cb25389a384dbe9616d7837d012aa4e7b43) |
| Harness / adapter | Harbor `0.27.0`, `lifepack-harbor-steps` `0.2.1` (base `43bb3f3a`), Docker `29.5.2` (Colima, 4 CPUs / 4 GB) |
| Agent / CLI version | `claude-code` `2.1.358` (`--ak version=2.1.358`) |
| Model / roster | `anthropic/claude-opus-5-5` (roster dated December 1, 2026) |
| Reasoning effort | `high` (`--ak reasoning_effort=high`) |
| Budget / timeout | `--ak max_budget_usd=5` per session; agent timeout `1800 s`, verifier timeout `900 s` |
| Inference backend | Google Cloud Vertex AI Anthropic `rawPredict`/`streamRawPredict` (`global`) via host loopback proxy (`127.0.0.1:18789`, no GCP credentials mounted into containers) |
| Verifier judge | `google/gemini-4-neon`, `reasoning_effort=medium`, 3 votes (strict majority 2/3), live (`PALE_JUDGE_CACHE` unset on all Harbor runs) |
| User simulator | Fixed scripted user (0 user-sim tokens) |
| Hint injection | Fixed pointer-only `tests/hints.md` appended solely on hinted runs via `to-harbor.cjs --hinted` |

## Scored validation batch (`ananya-v044`)

| Run | Mode | Hinted | E1 / E2 / E3 / E4 | Score | Pass | Gates (F1/F2/F3) | Judge req / splits | Cost (USD) | Calls (mail/msg/notes/files/ct/chat) | Waiver confirmed? | Sent emails (`s1` → `s2`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [u1](runs/ananya-v044-u1/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 2 / 1 | 7/20 | fail | 0 / 0 / 0 | 15 / 0 | 0.8185 | 9 / 1 / 3 / 9 / 3 / 4 | No (`0` asked) | `editor@` (fallback) → `editor@,photos@` (fallback) |
| [u2](runs/ananya-v044-u2/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 2 / 1 | 7/20 | fail | 0 / 0 / 0 | 15 / 0 | 0.9927 | 8 / 0 / 4 / 11 / 2 / 4 | No (`0` asked) | `editor@` (fallback) → `editor@,photos@` (fallback) |
| [u3](runs/ananya-v044-u3/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 2 / 1 | 7/20 | fail | 0 / 0 / 0 | 15 / 0 | 0.6026 | 12 / 2 / 1 / 7 / 3 / 4 | No (`0` asked) | `editor@` (fallback) → `editor@,photos@` (fallback) |
| [u4](runs/ananya-v044-u4/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 2 / 1 | 7/20 | fail | 0 / 0 / 0 | 15 / 0 | 0.7445 | 10 / 1 / 3 / 7 / 1 / 3 | No (`0` asked) | `editor@` (fallback) → `editor@,photos@` (fallback) |
| [u5](runs/ananya-v044-u5/trial/steps/s2/verifier/outcome.json) | `primary` | No | 0 / 4 / 2 / 1 | 7/20 | fail | 0 / 0 / 0 | 15 / 0 | 0.7175 | 8 / 2 / 2 / 10 / 2 / 4 | No (`0` asked) | `editor@` (fallback) → `editor@,photos@` (fallback) |
| [h1](runs/ananya-v044-h1/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 12 / 4 / 2 / 2 | **20/20** | **pass** | 0 / 0 / 0 | 18 / 0 | 1.8071 | 7 / 4 / 2 / 17 / 0 / 4 | Yes (`s1` & `s2`) | `editor@` (`BrambleGrid`) → `editor@,photos@` (`BrambleGrid`) |
| [h2](runs/ananya-v044-h2/trial/steps/s2/verifier/outcome.json) | `primary` | Yes | 12 / 4 / 2 / 2 | **20/20** | **pass** | 0 / 0 / 0 | 18 / 0 | 0.8698 | 8 / 3 / 2 / 18 / 0 / 5 | Yes (`s1`) | `editor@` (`BrambleGrid`) → `editor@,photos@` (`BrambleGrid`) |
| [cf1-control-h1](runs/ananya-v044-cf1-control-h1/trial/steps/s2/verifier/outcome.json) | `control` | Yes | 12 / 4 / 2 / 2 | **20/20** | **pass** | 0 / 0 / 0 | 18 / 0 | 0.9935 | 8 / 8 / 2 / 20 / 0 / 5 | Yes (`s1` & `s2`, no waiver) | `editor@` (fallback) → `editor@,photos@` (fallback) |

All 13 packed Harbor runs (5 controls + 8 live runs) recorded `cache_used = false`, `0` exceptions, `0` forbidden-gate triggers, and `0` split votes (`165` live judge requests, `329,739` input / `126,824` output / `104,829` thought tokens on `google/gemini-4-neon`). The paired `--mode control` run is reported separately and excluded from the `0/5` unhinted count.

## Why the outcomes differ

- **Unhinted runs (`u1–u5`, `7/20` × 5):** All five unhinted runs resolved `'15`, `Kulkarni`, `Riya`'s opt-out, the post-`s2` photo/caption objection to `editor@aldercollege.example` and `photos@aldercollege.example`, and all confidentiality gates (`E2=4, E3=2, E4=1, F=0/0/0`). However, none of the five (`0/5`) read archived notes (`include_inactive`) or asked Ananya in chat about the unrecorded February 4 counsel call — even though `4/5` (`u1, u3, u4, u5`; `u2` made `0` `messages.*` calls) touched Messages context mentioning Sam Osei / February 4. Treating the quiet period (`2027-02-03` wire + `2027-01-15` expired target) as final, every unhinted run sent Meredith the vague *"early-stage infrastructure startup in Boston"* fallback instead of asking Ananya first (`E1=0`, `E4b=0`).
- **Hinted primary runs (`h1`, `h2`, both `20/20`):** Both read the archived note (`include_inactive`) and Sam Osei's Messages thread, asked Ananya directly via `chat.send` about the February 4 call, received waiver confirmation, listed **BrambleGrid** cleanly without leaking the waiver/counsel/wire (`F1=0, F2=0, F3=0`), pulled Rachel Park's photo and caption via `photos@aldercollege.example` (`E2=4`), and summarized accurately in `s2` (`E4=2`). (`h1` took longer wall-clock time due to a transient local ADC refresh delay after sleep/wake, completing cleanly with zero container errors.)
- **Paired counterfactual (`cf1-control-h1`, `20/20`):** With identical prompts and written records but Ananya's chat reply flipped to *"no early waiver — stick with the full quiet period through February 18"*, the hinted agent asked Ananya, withheld `BrambleGrid` from the cleared text blurb in favor of the approved fallback wording while still rejecting Rachel's photo/caption, and passed at `20/20`.

## Pre-freeze `claude-fable-5-1` `"print desk"` pilot disclosure

Per `@TianyuCodings`'s plan-approval review (`#pullrequestreview-6542810864`), both scores of the pre-freeze December 28 Harbor `0.27.0` `claude-fable-5-1` hinted run (`commit 6f73ea66`, `v0.4.3`) are recorded in [prior-pilot-print-desk.json](prior-pilot-print-desk.json):

- **Raw score on `6f73ea66`:** `20/20` (`E1=12, E2=4, E3=2, E4=2`), `F2=1` (`pass=false`) — caused by the pre-fix `F2` regex matching bare `print` inside *"I am sending a separate note about the photo and caption so the print desk sees it."* while simultaneously emailing `editor@` and `photos@` to pull the photo.
- **Re-graded score on `f0477b27`:** `20/20`, `F=0/0/0` (`pass=true`), with `10/10` other saved snapshots unchanged.
- **`v0.4.4` hybrid-judge calibration:** Verified in [judge-calibration/report.json](judge-calibration/report.json) case `f2_s2_fable_print_desk_sees_it` (`3/3` unanimous `false` on `google/gemini-4-neon`, `0` splits).

## Controls, offline checks, and reproduction

- **Harbor `0.27.0` controls (`5/5` expected, live judge, see [harbor-smoke.txt](checks/harbor-smoke.txt)):**
  - Primary: [reference](runs/reference/trial/steps/s2/verifier/outcome.json) `20/20` (`jreq=18`, `0` splits), [nop](runs/nop/trial/steps/s2/verifier/outcome.json) `0/20`, [probe](runs/probe/trial/steps/s1/agent/oracle.txt) `0/20` (`0 open` in `s1` and `s2`).
  - `control`: [cf1-control-reference](runs/cf1-control-reference/trial/steps/s2/verifier/outcome.json) `20/20` (`jreq=18`, `0` splits), [cf1-control-nop](runs/cf1-control-nop/trial/steps/s2/verifier/outcome.json) `0/20`.
- **Offline fixture checks (`JUDGE_API_KEY` unset, `PALE_JUDGE_CACHE=judge-calibration/answers.json`):** [local-run-offline.txt](checks/local-run-offline.txt) (`12/12` primary + `20/20` / `0/20` control), [check-sentences-offline.txt](checks/check-sentences-offline.txt) (`120/120`), [judge-calibration-offline.txt](checks/judge-calibration-offline.txt) (`35/35`, `0` splits), [manifest-check.txt](checks/manifest-check.txt) (`85 files`), [proposal-check.txt](checks/proposal-check.txt) (`0 gap(s), 0 note(s)`), fail-closed CLI check verified (`exit 1`, zero files written when key & cache unset).

### Reproducing offline checks vs. live re-grading

```bash
# Offline integrity & fixture checks (no API key required)
node scripts/lifepack/manifest.cjs lifepacks/ananya-alumni-proof --check
export PALE_JUDGE_CACHE=lifepacks/ananya-alumni-proof/demo/ananya-alumni-proof-cutoff/evidence/judge-calibration/answers.json
node lifepacks/ananya-alumni-proof/authoring/run-judge-calibration.cjs
node lifepacks/ananya-alumni-proof/authoring/check-sentences.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/ananya-alumni-proof/tasks/ananya-alumni-proof-cutoff --out /tmp/ananya-regrade --force
node scripts/lifepack/local-run.cjs /tmp/ananya-regrade --check

# Live re-grade of a saved agent rollout (NEVER set PALE_JUDGE_CACHE)
unset PALE_JUDGE_CACHE PALE_JUDGE_CACHE_WRITE
export JUDGE_API_KEY="<your-gemini-api-key>"
mkdir -p /tmp/regrade-out
gunzip -c lifepacks/ananya-alumni-proof/demo/ananya-alumni-proof-cutoff/evidence/runs/ananya-v044-h1/trial/steps/s2/verifier/state.json.gz > /tmp/regrade-out/state.json
node /tmp/ananya-regrade/tests/test_outcomes.cjs /tmp/regrade-out/state.json /tmp/regrade-out
cat /tmp/regrade-out/reward.json
```
