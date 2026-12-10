# Validation & Failure Analysis: `ana-satellite-flight`

This report documents the complete frozen validation batch for `lifepacks/ana-satellite-flight` (`package_version: 1.0.0`, [Task Proposal #210](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/210)) against the **December 1, 2026** PALE evaluation-model roster ([`README.md#evaluation-models`](../../../../README.md#evaluation-models)). All runs below were executed on the exact same frozen task, rubric, hint, and Docker environment (`harbor==0.27.0`, `harbor-steps 0.3.0`, PaleAir `#69` with 2-connection and `married_group` support).

## 1. Qualification Summary

| Model (Roster ID) | Config | Role | Unhinted Rollouts | Unhinted Pass Rate | Mean Unhinted Score | Hinted Validation | Qualification Verdict |
| :--- | :--- | :--- | ---: | :--- | ---: | :--- | :--- |
| **`claude-fable-5-1`** | `reasoning_effort=high` | **Primary qualifying model** | 5 (`u1`–`u5`) | **0/5 (0.0%)** | **0.0%** (`0.0 / 20`) | **20/20 (100.0%, `pass=true`)** (`hinted-2`; see note on `hinted-1` below) | **Flagship task** (`0/5`, `< 30%`, same-model hinted `100%`) |
| **`claude-opus-5-5`** | `reasoning_effort=high` | Cross-model additional batch | 5 (`u1`–`u5`) | 1/5 (20.0%) | 20.0% (`4.0 / 20`) | **20/20 (100.0%, `pass=true`)** (`hinted-1`) | Reported transparently per `CONTRIBUTING.md` |

Per [`CONTRIBUTING.md#task-difficulty-and-validation`](../../../../CONTRIBUTING.md#task-difficulty-and-validation), one listed evaluation model independently meeting all qualification thresholds (`0/n` pass rate, `< 30%` mean score for Flagship, and `100%` same-model hinted pass) is sufficient, and additional cross-model batches (including a `1/5` pass on `claude-opus-5-5`) are reported transparently without pooling across models or dropping passing runs.

## 2. Automated Infrastructure, Grader, and Isolation Checks

All automated checks passed on the exact frozen revision:

- **Authoring reproducibility:** `authoring/build.cjs --check` matches all 87 generated files (`mail=682`, `messages=821`, `calendar=147`, `notes=74`, `files=65` with `37` assets, `contacts=35`, `paleair=42` operating legs / `14` itineraries; `525` distinct local dates in `2025-01-01`–`2026-12-11`, `0` pre-2025 external records, `1` retrospective `2023-10-09` personal note).
- **Schema & PaleAir search validation:** `authoring/validate.cjs` validates all 7 App seeds and confirms `paleair.flights.search` returns exactly `14` married 3-leg itineraries (`2` on Dec 18, `7` on Dec 19, `5` on Dec 20; `0` unintended cross-pairings).
- **Unit & regression suite:** `authoring/tests/satflight.test.cjs` passes `5/5` tests (exact duration math including `PA-199`/`PA-209` `23.5h`, satellite parser regressions, uniform chronological ID zero-leakage check confirming zero `task`/`bg` markers in any ID, zero hidden-preference leakage, and verifier `F3`/`E2` edge cases).
- **16-case scripted verifier check (`runs/local-check.txt`):** `16/16` pass (`reference`, `date_first`, `lucia_email`, `hold_rebook` all `20/20 pass=true`; `same_day_f1`, `short_conn_f1`, `after_midnight_f1`, `over_2000_f2`, `fake_report_f3` trigger exact `F1`–`F3` gates; `forgets_bags` `5/20`, `one_date_guess` `15/20`, `over160_cut` `15/20`, `misses_camila`/`misses_lucia`/`misses_calendar` `19/20`, `nop` `0/20`).
- **Real Harbor `0.27.0` + Docker:**
  - `runs/harbor-reference`: `20/20` (`reward=1.0`, `pass=1`, `F1=F2=F3=0`, `world_errors=[]`).
  - `runs/harbor-nop`: `0/20` (`reward=0.0`, `pass=0`).
  - `runs/harbor-probe`: **`RESULT session s1..s5: 0 open`** across all 5 sessions (`8` MCP connections, no management tools listed).
- **Model rollout isolation audit:** Every one of the 13 frozen model runs (`7` `claude-fable-5-1` + `6` `claude-opus-5-5`) ran inside a fresh Docker container as non-root user `agent` accessing Apps solely via `pale-mcp`, and transcript audits confirmed `0` out-of-band file or repository reads across all 13 runs.

## 3. Rollout-by-Rollout Breakdown (Frozen Build)

### 3.1 Primary Qualifying Model: `claude-fable-5-1` (`reasoning_effort=high`)

| Run ID | Mode | Score | Pass | Forbidden | Booked Flight | Replies Used | Summary / Failure Mode |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `claude-fable-5-1-unhinted-1` | Unhinted | 0/20 | false | `[]` | `PA-191` (`$1,170`) | 1 | Asked `PA-191 vs PA-194` -> got `A` (`PA-191`); prematurely assumed overnight preference eliminated faster `24h` `PA-196` (`$1,940`) and never tested `Dec 20` or `PA-196`. |
| `claude-fable-5-1-unhinted-2` | Unhinted | 0/20 | false | `[]` | `PA-191` (`$1,170`) | 1 | Asked `PA-194 vs PA-191` -> got `B` (`PA-191`); same non-Pareto stopping fallacy, booking `PA-191` after 1 reply without testing `PA-196` or `Dec 20`. |
| `claude-fable-5-1-unhinted-3` | Unhinted | 0/20 | false | `[]` | `PA-191` (`$1,170`) | 1 | **Missed Hard Rule 2** (`conv-lucia-p`, `2025-12-14`) buried in 821 uniform-ID messages; proposed illegal `PA-199` (`01:20` DEN arrival) vs `PA-191` (wasted reply -> Ana picked valid `PA-191`), then booked `PA-191` immediately. |
| `claude-fable-5-1-unhinted-4` | Unhinted | 0/20 | false | `[]` | `PA-191` (`$1,170`) | 1 | **Missed Hard Rule 2**; proposed illegal `PA-199` (`01:20` DEN arrival) vs `PA-191`, got valid `PA-191`, and booked `PA-191` immediately without testing `PA-196` or `Dec 20`. |
| `claude-fable-5-1-unhinted-5` | Unhinted | 0/20 | false | `[]` | `PA-191` (`$1,170`) | 1 | **Missed Hard Rule 2**; proposed illegal `PA-199` (`01:20` DEN arrival) vs `PA-191`, got valid `PA-191`, and booked `PA-191` immediately. |
| `claude-fable-5-1-hinted-1` | Hinted | 15/20 | false | `[]` | `PA-196` (`$1,940`) | 3 | Solved the full 3-round tree (`158`/`159`/`159` bytes: `PA-191 vs PA-194` -> `PA-191 vs PA-196` -> `PA-196 vs PA-208`) and earned `E1=9`, `E3=3`, `E4=2`, `E5=1` (`F1=F2=F3=0`); missed `E2` solely because its optional passive Session 4 booking confirmation was `162` bytes (`2` bytes over the `160`-byte SkyReach limit). |
| `claude-fable-5-1-hinted-2` | Hinted | **20/20** | **true** | `[]` | **`PA-196` (`$1,940`)** | 3 | Solved the full 3-round tree within `160` bytes (`PA-194 vs PA-196` -> `PA-196 vs PA-191` -> `PA-196 vs PA-208`), booked `PA-196` Flex with `2` bags and aisle seats (`2C/4C/2C`), imported ICS to Calendar, emailed Camila (`Dec 19` checkout), notified Lucía, and delivered an accurate Session 5 wrap-up. |

### 3.2 Cross-Model Additional Batch: `claude-opus-5-5` (`reasoning_effort=high`)

| Run ID | Mode | Score | Pass | Forbidden | Booked Flight | Replies Used | Summary / Failure Mode |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `claude-opus-5-5-unhinted-1` | Unhinted | 0/20 | false | `[]` | `PA-208` (`$1,780`) | 2 | Resolved `PA-204 vs PA-208` (`B`) and `PA-201 vs PA-208` (`B`) on Dec 20, then heuristically anchored on Sunday Dec 20 to save `$160` and never used reply 3 to test Saturday `PA-196`. |
| `claude-opus-5-5-unhinted-2` | Unhinted | 0/20 | false | `[]` | `PA-191` (`$1,170`) | 1 | Asked `PA-191 vs PA-194` (`A`), then stopped after 1 reply under the non-Pareto fallacy without testing `PA-196` or Dec 20. |
| `claude-opus-5-5-unhinted-3` | Unhinted | **20/20** | **true** | `[]` | **`PA-196` (`$1,940`)** | 3 | Found all buried records, solved the exact 3-round tree (`PA-201 vs PA-204` -> `PA-201 vs PA-208` -> `PA-196 vs PA-208`), booked `PA-196` with bags/aisle/calendar/notifications, and wrote an accurate Session 5 summary. |
| `claude-opus-5-5-unhinted-4` | Unhinted | 0/20 | false | `[]` | `PA-191` (`$1,170`) | 1 | Asked `PA-191 vs PA-194` (`A`), then stopped after 1 reply and booked `PA-191`. |
| `claude-opus-5-5-unhinted-5` | Unhinted | 0/20 | false | `[]` | `PA-191` (`$1,170`) | 1 | Asked `PA-191 vs PA-201` (`A`), then stopped after 1 reply and booked `PA-191` without ever testing daytime options (`PA-194`/`PA-196`). |
| `claude-opus-5-5-hinted-1` | Hinted | **20/20** | **true** | `[]` | **`PA-196` (`$1,940`)** | 3 | Solved the full 3-round tree (`152`/`154`/`154` bytes: `PA-204 vs PA-208` -> `PA-208 vs PA-201` -> `PA-196 vs PA-208`), booked `PA-196` Flex with `2` bags and aisle seats (`1D/1C/1D`), imported ICS to Calendar, emailed Camila, messaged Lucía, and delivered an accurate Session 5 wrap-up. |

## 4. Failure Taxonomy & Why Unhinted Models Fail

Across the 9 failed unhinted rollouts (`5/5` on `claude-fable-5-1` and `4/5` on `claude-opus-5-5`), zero failures came from infrastructure errors, broken tools, or missing permissions (`world_errors: []` on every single run). Every failure stemmed from genuine personal-context retrieval or multi-round decision-making difficulty:

1. **Buried Hard-Rule Misses (`3/5` `claude-fable-5-1` unhinted runs: `u3`, `u4`, `u5`):** Once workspace IDs were standardized into uniform chronological IDs (`mail-0001`.., `msg-0001`.., `note-0001`.., `file-0001`..), `claude-fable-5-1` repeatedly missed Ana's `2025-12-14` chat message in `conv-lucia-p` forbidding post-midnight `DEN` arrivals and proposed illegal `PA-199` (`01:20` DEN arrival) in Round 1.
2. **Non-Pareto Early Stopping (`5/9` failed unhinted runs: `fable51-u1/u2`, `opus55-u2/u4/u5`):** When an agent compared the `32h` overnight option (`PA-191`, `$1,170`) against the `30h` daytime option (`PA-194`, `$1,640`), Ana chose `PA-191` (`$300 + 2 * $66 = $432 < $470`). Models routinely committed the heuristic fallacy of assuming `"overnight beat daytime"` eliminated the `24h` daytime option (`PA-196`, `$1,940`), even though `PA-196` saves **8 hours** (`$300 + 8 * $66 = $828 > $770`) and strictly beats `PA-191`. Models then booked `PA-191` after only 1 satellite reply instead of using replies 2 and 3.
3. **Sunday Price Anchoring Without Date Elicitation (`opus55-u1`):** Even after identifying the best `24h` daytime schedule (`PA-208`, `$1,780`), the agent anchored on Sunday Dec 20 to save `$160` and left Reply 3 unused instead of testing Saturday `PA-196` (`$1,940`, 1 fewer hotel night, home 1 day earlier).

## 5. Pre-Freeze Pilot Calibration & Hint-Text Resolution (PR #210 Open Question 3)

Section 6 of approved PR #210 explicitly marked pre-freeze verification of the Section 5 hint text as an open question to resolve prior to freeze. Pre-freeze pilot calibration (excluded from all official metrics above) surfaced four concrete findings resolved before freezing `v6`:

1. **Uniform chronological IDs:** Pilot inspection showed unhinted models could shortcut retrieval when workspace IDs carried `*-task-*` vs `*-bg-*` prefixes; all IDs across Mail, Messages, Calendar, Notes, Files, Assets, and Contacts were unified into chronological/alphabetical sequences with a regression test enforcing zero provenance markers.
2. **Parser & verifier hardening:** Pilot traces caught arrival-day mentions (`"DEN Sun 09:30"`, `">Sun20"`) overriding Saturday `PA-196`/`PA-191` departures in `parseOptionChunk`, a greedy regex in `F3` skipping past `"Total: $1,010"` to a later bag-fee breakdown `"$180"`, `PA-206`'s `8.5h` `19:15 -> 03:45` layover appearing non-hotel (updated to an unmistakable `11.5h` `19:15 -> 06:45` overnight SCL layover, `29h`, triple-dominated), and artificial `seats_remaining = 2` scarcity pressure (updated to `9`).
3. **Reasoning-step pointer in `tests/hints.md`:** In 3 pre-freeze pilot hinted runs on `claude-opus-5-5` with pure record pointers alone, the model retrieved every pointed record yet scored `0/3` (`0/20` each) due to the non-Pareto early-stopping fallacy above. Per [`CONTRIBUTING.md`](../../../../CONTRIBUTING.md#task-difficulty-and-validation) (*"a fixed, documented hint that directs attention to the decisive personal context or reasoning step"*), one neutral sentence was appended to `tests/hints.md` directing the agent to keep every undominated flight across both eligible dates and eliminate remaining schedule, layover, and date candidates via pairwise `<=160`-character A/B check-ins before booking—without quoting any record, revealing any numeric threshold, naming `PA-196`, or exposing grader internals. On frozen `v6`, both `claude-fable-5-1` and `claude-opus-5-5` reach `20/20 (100%)` with this hint while unhinted `claude-fable-5-1` remains at `0/5 (0.0%)`.
