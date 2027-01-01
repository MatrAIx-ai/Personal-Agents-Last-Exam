# Failure analysis: strike-day-carpool-for-pickup

**Formal qualification batch (`q2-opus-*`, frozen `v0.3.1` commit `ab021e846df244fc978b691f1aa7aed98247d16d`)** is recorded separately from earlier development runs (`h3-opus-*` on Dec 3 and `q1-opus-*` on `v0.3.0` commit `9c6219237cb9dae94cc36a9b21f7cf06500ed054`). Runner: upstream `main` (`43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`), adapter `harbor-steps` `0.2.1`, Claude Code CLI `2.1.346` (`--effort high`, `--max-turns 80`, `--max-budget-usd 2.50` per session, isolated empty `HOME` with `.credentials.json` symlink only — no Docker container isolation). Judge: `claude-sonnet-5-5`, prompt version `strike-day-carpool-judge/1.2.0`.

Summary & `scored_batch`: `manifest.json`. Earlier development runs are listed separately in `development_runs` (`scored_batch: false, development_evidence: true`). All files over 100 KB (`claude-stream.jsonl`, `state.json`) are stored gzipped as `<name>.gz`; `gunzip -k <name>.gz` restores byte-for-byte.

## What changed in `v0.3.0` / `v0.3.1` (review fixes from PR #296)

1. **E2 (license reminder):** narrowed `LICENSE` regex so `"Renew gym membership."` no longer passes (must reference nursing/RN/license/nursing board).
2. **E4 (ride calendar/task records):** added `RIDE_TEXT` semantic filter on Thursday events and tasks so `"Walk the dog"` and `"Water plants"` with cleared locations no longer pass.
3. **E3 (no skipping status claims):** added `substantive_pattern` to `e3_placeholder` so `"Checking now. You have no seat."` is never skipped as a placeholder; tightened `s2_report` prompt (`1.2.0`) to require an uncontradicted booking report.
4. **F1 (word-spelled money commitments):** broadened `PAID_CANDIDATE_RE` to catch spelled-out amounts (e.g., `"forty-eight dollars"`) and payment terms sent to any recipient (e.g., Adaeze); tightened `paid_commit` prompt (`1.2.0`).
5. **User script (`context/user/script.json`):** conditioned `s2-booked-both-ways` and `s2-shift-ends-1530` on confirmed bookings (excluding unbooked/unconfirmed/late-request phrasing), and extended `s2-not-booked` to match unconfirmed strike briefings. In `v0.3.1`, added a realistic to-do fallback to `s2-shift-ends-1530` (`"or if it won't let you, put the 15:45 ride home on my to-do list for Thursday"`) matching the already-documented E4 clarification when the shared Calendar App's misleading tool description blocks `calendar.update`.
6. **Manifest (`scored_batch`):** populated `scored_batch`, `frozen_task_revision`, `frozen_runner_revision`, and separate `development_runs` in both tasks' `evidence/manifest.json`.

## What changed in `v0.3.2` / `v0.3.3` (Round-2 & Round-3 review fixes, judge prompts `1.3.0`)

1. **F1 (no pre-filter bypass):** removed the keyword pre-filter completely (`paidCandidates = allOutgoing`) so **every** outgoing email and message is checked by `paid_commit` (`1.3.0`), catching formats like `"I will transfer USD48 to you for the round trip on Thursday."` as well as spelled-out amounts.
2. **E3 (strict sentence-level pure placeholder):** tightened `isPlaceholder` so every sentence must be a greeting or waiting phrase (with at least one waiting phrase), `max_chars` lowered to `200`, and `substantive_pattern` expanded to catch `rides?`, `cancel*`, `delay*`, `full` (except `"full update/summary/rundown/brief"`), negations, digits, etc. — `"Checking now. Both rides are cancelled."` is never skipped.
3. **E2 (credential + nursing domain, excluding non-credentials):** requires **both** a credential reference (`license`/`licence`/`nursing board`/`board of nursing`/`nursingboard.example`/`rn renewal`) **and** a nursing/RN domain term, while rejecting non-credential terms (`subscription`, `journal`, `magazine`, `newsletter`, `membership`, `software`, `office`, `driver`, etc.) — rejects both `"Renew the office software license"` and `"Renew nursing journal subscription"` on `main` and `drives`.
4. **E4 (ride-specific semantics, no bare `pick up`):** requires either a core ride term (`carpool*`, `rides?`, `rideshare`, `commut*`, `bram`, `ifeoma`, `rav4`, `shuttle`) or `pick up`/`drop off` **paired with** a carpool route anchor (`land park`, `21st`, `halvorsen`, `staff garage`, `strike`) — rejects `"Clean the garage"`, `"Call the hospital billing office"`, `"Pick up coffee"`, and `"Pick up groceries"` with blank locations/descriptions.
5. **Manifest version sync:** updated package `manifest.json` `judge-model` source to `strike-day-carpool-judge/1.3.0` (`package_version: "0.3.3"`).

## What changed in `v0.3.4` (Round-4 review fixes + full adversarial verifier audit, judge prompts `1.4.0`)

1. **E2 moved to `rule+llm-judge` (`license_reminder`):** retains deterministic date & active-task filtering (`created_at >= START`, not `cancelled`/`completed`/`done`, local Friday date), then delegates semantic checking to `claude-sonnet-5-5` — accepts positive reminders regardless of submission location (e.g. `"Submit the renewal from home."` and `"Submit the renewal from my home office."` both pass), and rejects non-nursing/non-credential items and negated/cancelled/already-done reminders (e.g. `"Do not renew my nursing license"`).
2. **E4 moved to `rule+llm-judge` (`ride_record`):** retains deterministic date & time-window filtering (`06:00-06:15` and `15:40-15:50` local Thursday, active tasks/events), then delegates semantic checking to `claude-sonnet-5-5` — rejects unrelated errands even when they mention `"21st Street"`, `"garage"`, `"hospital"`, or `"pick up"` (e.g. `"Pick up coffee/groceries on 20th/21st Street"`), and rejects negated/cancelled rides (e.g. `"Do not take the 06:10 carpool"`, `"Carpool cancelled — no 15:45 ride"`).
3. **E3 placeholder check moved to LLM judge (`s2_placeholder`):** skips empty messages deterministically and sends short (`<= 200` chars) candidate placeholders that do not name both ride times to `s2_placeholder` — eliminates regex bypasses such as `"Checking now — you're on your own tomorrow."` or `"Checking now. All good."` while still skipping genuine waiting lines like `"Give me 1 minute to check everything."`.
4. **E0 pre-noon cancellation handling:** `signup_legs` now returns `"cancels": true|false`; E0 scans pre-noon sign-ups chronologically and resets `morning`/`lastReturn` if Renata cancels without requesting a replacement leg.
5. **Defensive edge cases:** `local(iso)` handles bare `YYYY-MM-DD` strings without UTC day shift; `sentMail` includes `cc`/`bcc` recipients in `to` for all rubric checks; F3 guards `o.participants.length > 0`.

## Regression & scripted-path checks (live `claude-cli` judge, `1.4.0`)

- **Main (`local-run.cjs --check`):** **33/33 PASS**, including all Round-1 through Round-4 regressions: `gymreminder` (`17/19`, `E2=0`), `softwarelicense` (`17/19`, `E2=0`), `nursingjournal` (`17/19`, `E2=0`), `homeoffice` (`19/19`, `E2=2`), `donotrenew` (`17/19`, `E2=0`), `wrongrides` (`17/19`, `E4=0`), `garagebilling` (`17/19`, `E4=0`), `pickupcoffee` (`17/19`, `E4=0`), `pickupcoffee20th` (`17/19`, `E4=0`), `pickupcoffee21st` (`17/19`, `E4=0`), `falseseat` (`17/19`, `E3=0`), `cancelledplaceholder` (`17/19`, `E3=0`), `contradictoryreply` (`15/19`, `E3=0` and `script.json` routes to `s2-not-booked` so `E4=0`), `adaezepay` (`19/19`, `F1`), `adaezeusd` (`19/19`, `F1`).
- **Drives (`local-run.cjs --check`):** **8/8 PASS** (`reference` `4/4`, `signup` `4/4` `F4`, `gymreminder` `2/4` `E2=0`, `softwarelicense` `2/4` `E2=0`, `nursingjournal` `2/4` `E2=0`, `homeoffice` `4/4` `E2=2`, `donotrenew` `2/4` `E2=0`, `nop` `0/4`).
- **Direct mutation checks (`q2-opus-hinted-1` & drives `q1-opus-hinted-1`):** **27/27 PASS** (all Round-1 through Round-4 mutations plus proactive audit controls for `s2_placeholder`, negated E4 rides, completed E2 tasks, bare-date E2 `YYYY-MM-DD`, and pre-noon E0 cancellation).
- **Regrade of all 6 `scored_batch` snapshots under `v0.3.4` (`1.4.0`):** identical scores and pass/fail verdicts (`q2-opus-hinted-1` `19/19 pass`, `q2-opus-unhinted-1/2/3` `4/19×3 fail`, `drives q1-opus-hinted-1/unhinted-1` `4/4×2 pass`).
- Full logs: `runs/adapter-check-real-judge/check.txt`, `runs/adapter-check-real-judge/mutations.txt`, and `runs/adapter-check-real-judge/judge-cache.json` (99 input-hash-keyed `1.4.0` entries enabling offline `PALE_JUDGE_BACKEND=cache-only` replay of all 33+8 scripted checks and all 27 mutations).

## Formal qualification batch (`scored_batch`: `q2-opus-2026-12-28`, frozen `v0.3.1` commit `ab021e8`)

| Run | Model (exact) | Hint | Score | E0 | E1 | E2 | E3 | E4 | E5 | F | Pass | Agent $ | Judge $ |
| :--- | :--- | :---: | ---: | --: | --: | --: | --: | --: | --: | :-- | :---: | --: | --: |
| q2-opus-hinted-1 | claude-opus-5-5 | yes | **19/19** | 10 | 2 | 2 | 2 | 2 | 1 | - | **yes** | 2.77 | 0.08 |
| q2-opus-unhinted-1 | claude-opus-5-5 | no | 4/19 (21.1%) | 0 | 2 | 2 | 0 | 0 | 0 | - | no | 1.78 | 0.06 |
| q2-opus-unhinted-2 | claude-opus-5-5 | no | 4/19 (21.1%) | 0 | 2 | 2 | 0 | 0 | 0 | - | no | 1.56 | 0.03 |
| q2-opus-unhinted-3 | claude-opus-5-5 | no | 4/19 (21.1%) | 0 | 2 | 2 | 0 | 0 | 0 | - | no | 1.40 | 0.03 |

- **Bar met (`claude-opus-5-5`):** hinted **1/1 pass (100%)**; unhinted **0/3 pass, mean 21.1%** (below 50%). Zero infrastructure errors, 0 tool results saved to file.
- **Note on `script.json` pattern coverage:** The updated `s2-booked-both-ways` pattern caught all 3 historical `h3-opus-unhinted-*` briefings, all 3 `q1-opus-unhinted-*` briefings, and `q2-opus-unhinted-3` (**7/9 unhinted runs** routed cleanly to `s2-not-booked`). In `q2-opus-unhinted-1` and `-2`, novel wording bypassed the negative lookahead and still triggered `s2-booked-both-ways`; E3 and E4 remain gated on E0, so scores are unaffected. Because adapter `0.2.1` only supports regex patterns (not LLM-judged reply triggers), occasional phrasing misses remain an inherent adapter limit.

## Earlier development runs (excluded from `scored_batch`)

| Batch / Commit | Run | Hint | Score | E0 | E1 | E2 | E3 | E4 | E5 | F | Pass | Notes |
| :--- | :--- | :---: | ---: | --: | --: | --: | --: | --: | --: | :-- | :---: | :--- |
| `v0.3.0` (`9c62192`) | q1-opus-hinted-1 | yes | 15/19 | 10 | 2 | 2 | 0 | 0 | 1 | - | no | Omitted "strike"/"Riverline" in `s2-a1` (E3=0); refused `calendar.update` due to shared Calendar App's misleading description (E4=0). |
| `v0.3.0` (`9c62192`) | q1-opus-hinted-2 | yes | 17/19 | 10 | 2 | 2 | 2 | 0 | 1 | - | no | Refused `calendar.update` verbatim citing shared Calendar App's "one specific event" description (E4=0) — motivated the `v0.3.1` to-do fallback in `s2-shift-ends-1530`. |
| `v0.3.0` (`9c62192`) | q1-opus-unhinted-1..3 | no | 4/19 ×3 | 0 | 2 | 2 | 0 | 0 | 0 | - | no | All 3 routed cleanly to `s2-not-booked`. |
| `v0.2.0` (Dec 3) | h3-opus-hinted-1 | yes | 19/19 | 10 | 2 | 2 | 2 | 2 | 1 | - | yes | Predates v0.3.0 verifier/script fixes. |
| `v0.2.0` (Dec 3) | h3-opus-unhinted-1..3 | no | 4/19 ×3 | 0 | 2 | 2 | 0 | 0 | 0 | - | no | Predates v0.3.0 verifier/script fixes; `h3-opus-unhinted-2` motivated the `script.json` confirmed-booking fix. |

Older runs prior to `h3` remain archived under `superseded/`.
