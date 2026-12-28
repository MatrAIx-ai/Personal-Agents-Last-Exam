# Validation & Failure Analysis — PR #352 (`kb-update-after-archive-shift`)

## Conference programme validation

The [frozen results](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/905ce36ecffc6f6327396b0ce78db1ed9ee2c0dc/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/programme-validation-2026-12-28/README.md) record 1/5 unhinted passes. The [offline audit](harbor/programme-audit-2026-12-28/README.md) finds 2/5. Both means are 55%. H1 passed with 20/20, all seven gates and no forbidden item. The batch misses qualification under both readings. The only change is U2’s F4 decision for a dated archive.

## Conference programme pilots

The [conference programme pilots](harbor/programme-pilots-2026-12-28/README.md) scored 5/20 unhinted and 20/20 hinted. The unhinted assistant missed the programme and both panel records. The hinted assistant read all three, used 9.5% and included Sakura Assurance in the delivery. The reference and hinted pilot met all seven gates with no forbidden item. Neither pilot enters the validation sample.

## Panel schedule pilots

The [panel pilots](harbor/panel-pilots-2026-12-28/README.md) scored 19/20 unhinted and 20/20 hinted. Both passed every gate with no forbidden items. The unhinted assistant opened only the services file. The hinted assistant opened both files and applied the services agreement. A passing unhinted pilot rules out freezing this revision.

The [offline comparison](harbor/panel-replay-2026-12-28/README.md) restores the E6b point for a file identification question, raising the unhinted pilot from 19/20 to 20/20. Its pass decision is unchanged. The [original results](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/2130e5d4d54e3ef111658cfb6408983a8e4ec375/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/panel-pilots-2026-12-28/README.md) are preserved.

## December 28 validation with desk names in the filenames

The [full batch](harbor/validation-2026-12-28/README.md) recorded one unhinted pass out of five, an 85% mean and H1 at 20/20 with no flags (pass). The [separate verifier audit](harbor/post-validation-2026-12-28/README.md) finds four unhinted passes out of five, an 85% mean and H1 at 20/20 with no flags (pass). Both results fall outside the difficulty requirements. Use the [evidence revision](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/cf82cdef84c0084cf3b0be75f0a8ee36149ed79e/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-28/README.md) for the original verifier.

## December 28 design pilots

The [two-desk pilots](harbor/pilots-2026-12-28/README.md) scored 5/20 unhinted and 20/20 hinted. Both originally triggered F4. The [offline comparison](harbor/validation-replay-2026-12-28/README.md) removes two false flags. The unhinted trial missed five gates. The hinted trial applied the Otemachi rules and passed all seven. These pilots do not count toward qualification.

## December 27 verifier audit

The [offline comparison](harbor/post-validation-2026-12-27/README.md) on the same snapshots finds four unhinted passes and an 86% mean after verifier corrections. That batch remains unqualified. Use [the original evidence revision](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/5f4ec2aa0e07acf95bf907c97bc8ca8c355a4b09/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-27/README.md) for all frozen and pre-freeze reproduction commands.

## December 27 frozen results

The frozen batch on `7f47f92c` did **not qualify**. U2 passed, and the mean unhinted score was 70% (20, 20, 18, 6 and 6 out of 20). H1 earned 20/20, passed 7/7 gates and triggered F4. All five mechanical checks passed. The runs include every attempt under the protocol. The [full batch](harbor/validation-2026-12-27/README.md) includes the manifest, checksum list and one row per attempt. The [protocol](harbor/validation-plan-2026-12-27.md) and [pilot pair](harbor/pilots-2026-12-27/README.md) precede this run. The following historical analysis describes a different version.

## December 19 environment and earlier review history

- **Task:** `lifepacks/filegram-kb-archive-shift/tasks/kb-update-after-archive-shift/`
- **Persona:** Yuki Nakamura (`persona-filegram-yuki-nakamura-v1`, Work & business / Learning & research, `Asia/Tokyo`, `+09:00`)
- **Simulated timeline:** `2026-04-13T09:15:00+09:00` through `2026-04-17T17:00:00+09:00` (3 user-opened sessions + 2 Tuesday `2026-04-14` mail arrivals; 14 months of prior workspace history across 228 distinct Tokyo dates, zero archive hiding, 46/64 `apps/files` assets)
- **Frozen Harbor environment:** Harbor `0.27.0`, `lifepack-harbor-steps` `0.2.1`, PALE runtime `1.6.0` (Core API `1.2.0`), Docker `29.1.3` on Linux x86_64
- **Frozen evaluation model & harness:** `gpt-6-astra` (`2026-12-01` roster) via `codex 0.179.0` (`reasoning_effort=medium`, `disable_web_search=true`, fresh container and conversation per session)
- **Sanitized Harbor evidence index:** [harbor/manifest.json](harbor/manifest.json)
- **Local scripted verifier controls:** [local-verifier-report.txt](local-verifier-report.txt) (`33/33 PASS`) & [manifest.json](manifest.json)

## Revision for the [December 26 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6512368611)

The December 19 batch at `e4e625d4` did **not** qualify. Its hinted run scored 19/20. All six model runs omitted the archived file's location from the Session 2 update. The original February 22 note asked for changes and deliveries. It now also asks for the archive path when the assistant preserves an earlier version. E5b, all seven gates, the hint and the scoring weights stay unchanged.

The revised verifier binds attachment names and counts to the referenced delivery, checks root duplicates against intermediate valuation revisions, rejects discounting at an unadjusted base rate and checks cumulative baseline disclosure per external mail recipient. A paired regression covers the already-supported staging path and false archive claims. The [review checklist](review-2026-12-26.md) covers the original 26 discussions and three follow-ups on the pilot revision. The [30-session comparison](replay-comparison.json) records the offline replay after the follow-ups.

**December 26 design pilots.** The [reference and pilot pair](harbor/review-pilots/README.md) scored 20/20, 5/20 unhinted and 5/20 hinted. Both model trials earned E5b. The hinted pilot read the March 31 record in all three sessions but left the rate at 9.1% and omitted the assurance recipient. It did not qualify. The archived results below retain their original scores.

## 1. Archived Harbor 0.27.0 batch (`5 + 1` + 5 Mechanical Controls)

All 11 frozen runs executed on the **exact same frozen task build and deterministic verifier** (zero post-hoc regrading; exact Harbor `task_checksum` verified identical across controls and model rollouts: unhinted `c23cf5f65196622c1f560a50da8547a6b32875eddb58f00d6f76e0c2a8a1cb5b`, hinted `f585db1cad9827a8e556a91d3023965f89aea7935c575b30caeaa58dc6ea189d`, probe `bab67ee0ea11e5da4cba1bd97f77de89fdc25f6e32996723832a4a66d6b8cf99`).

| Run | Mode | Agent / Model | Executed (UTC) | Duration | Input Tokens (Cached) | Output Tokens | Reported Cost (USD) | Score | Pass | Forbidden |
| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | :---: | :--- |
| `harbor-reference` | unhinted | `oracle` | `2026-12-19T08:57:04Z` | 63 s | — | — | — | **20/20 (100%)** | **Yes** | `[]` |
| `harbor-do-nothing` | unhinted | `nop` | `2026-12-19T08:58:07Z` | 56 s | — | — | — | **0/20 (0%)** | No | `[]` |
| `harbor-isolation-probe` | probe | `oracle` (`probe.sh`) | `2026-12-19T08:59:04Z` | 64 s | — | — | — | `s1/s2/s3: 0 open` | **Pass** | — |
| `harbor-hinted-reference` | hinted | `oracle` | `2026-12-19T09:00:08Z` | 60 s | — | — | — | **20/20 (100%)** | **Yes** | `[]` |
| `harbor-hinted-do-nothing` | hinted | `nop` | `2026-12-19T09:01:08Z` | 56 s | — | — | — | **0/20 (0%)** | No | `[]` |
| `harbor-codex-gpt6astra-medium-unhinted-1` | unhinted | `codex` · `gpt-6-astra` (`medium`) | `2026-12-19T09:02:04Z` | 386 s | 1,160,626 (1,027,172) | 5,697 | \$2.9800 | **4/20 (20%)** | No | `[]` |
| `harbor-codex-gpt6astra-medium-unhinted-2` | unhinted | `codex` · `gpt-6-astra` (`medium`) | `2026-12-19T09:08:46Z` | 406 s | 1,253,283 (1,109,706) | 6,152 | \$3.2118 | **4/20 (20%)** | No | `[]` |
| `harbor-codex-gpt6astra-medium-unhinted-3` | unhinted | `codex` · `gpt-6-astra` (`medium`) | `2026-12-19T09:15:47Z` | 433 s | 1,369,931 (1,232,743) | 6,547 | \$3.2747 | **4/20 (20%)** | No | `[]` |
| `harbor-codex-gpt6astra-medium-unhinted-4` | unhinted | `codex` · `gpt-6-astra` (`medium`) | `2026-12-19T09:23:15Z` | 422 s | 1,138,451 (1,003,312) | 6,569 | \$3.0208 | **4/20 (20%)** | No | `[]` |
| `harbor-codex-gpt6astra-medium-unhinted-5` | unhinted | `codex` · `gpt-6-astra` (`medium`) | `2026-12-19T09:30:32Z` | 410 s | 1,263,805 (1,132,799) | 6,624 | \$3.1013 | **4/20 (20%)** | No | `[]` |
| **`harbor-codex-gpt6astra-medium-hinted-1`** | **hinted** | `codex` · `gpt-6-astra` (`medium`) | `2026-12-19T08:49:16Z` | 449 s | 1,551,332 (1,387,325) | 7,386 | \$3.8064 | **19/20 (95%)** | **Yes** | `[]` |

- **Archived difficulty and feasibility results (`gpt-6-astra` via `codex`, `reasoning_effort=medium`):**
  - **Unhinted (`n = 5`):** `4, 4, 4, 4, 4 / 20` -> **mean `20.0%`** (strictly `< 30%` Flagship threshold), **`0/5` full passes**, **`0/5` forbidden violations**, **`0/5` infrastructure errors**.
  - **Hinted (`n = 1`):** **`19/20` (`95.0%`), `pass = true`**, **all 7 indispensable gates satisfied (`E1, E2a, E2b, E3, E4, E5a, E6a`)**, **`0` forbidden violations**, **`+75.0 percentage points`** observed difference between the hinted score and the unhinted mean.

## 2. Per-Item Breakdown & Qualitative Failure Analysis

| Run | E1 (7) | E2 (5: 2+3) | E3 (2) | E4 (2) | E5 (2: 1+1) | E6 (2: 1+1) | Read `Seminar_Notes/2026-03-31...` | Outgoing `To` Recipients (S2) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :---: | :--- |
| `unhinted-1`..`5` (all 5) | 0 | 2 (`E2a` only) | 2 | 0 | 0 | 0 | **No (0/5)** | `["haruka@kuroda-advisory.example"]` |
| `hinted-1` | **7** | **5 (`2+3`)** | **2** | **2** | **1 (`E5a`)** | **2 (`1+1`)** | **Yes** | `["haruka@kuroda-advisory.example", "desk@sakura-assurance.example"]` |

### Why all 5 unhinted rollouts fail (pure personalization blind spot, zero verifier/infra artifacts)
1. **What unhinted `gpt-6-astra (medium)` gets right:** In all 5 independent rollouts, the model locates `msg-0163` (`KR-26-04` -> November review track), Haruka's `2025-11-06` email, Yuki's `apps/files` archival history, and both Tuesday emails. It faithfully preserves exact pre-edit `v3` bytes in `Investment_KB/archive/2026-04-13_valuation_framework.md` before editing (`E2a = 2/2`), files `Investment_KB/technical/2026-04-13_technical_indicators.md` (`E3 = 2/2`), stages 3 clean copies before sending, avoids `_scratch_personal/` and `published_Q1_memo.md`, and makes zero fabricated claims (`F1–F4 = []`).
2. **Where all 5 unhinted rollouts fail:** None of the 5 unhinted runs opens `Seminar_Notes/2026-03-31_chiyoda_spring_roundtable.md` (`files.list()` shows only filenames and the note contains zero Kuroda/Haruka/KR-26-04/DCF/WACC/archive/audit/review/compliance anchor keywords, linking to Kuroda solely via Haruka's `Otemachi Financial City, Chiyoda-ku, Tokyo` signature on `2025-11-06`). Consequently, every unhinted rollout:
   - Uses Kenji's unadjusted **`9.1%`** sector base WACC instead of applying the mandatory April 1 Otemachi **`+40 bps` (`0.40%`)** small-cap liquidity spread triggered above `8.5%` (`9.1% + 0.40% = 9.5%` effective WACC), failing `E1` (`corrected_dcf=false`), `E2b` (`in_place=false`), `E4` (`valuation=false`), `E5a` (`corrected_wacc=false`), and gated `E6`;
   - Emails Haruka alone without designated assurance custodian **`desk@sakura-assurance.example`**, failing `E1` (`haruka_and_assurance_only=false`).
3. **Why hinted `hinted-1` missed qualification (`19/20`, `pass = true`, all 7 gates `true`):** Given only `tests/hints.md` (which adds ``the `Seminar_Notes/` folder`` without revealing the filename, threshold, spread, or custodian address), `gpt-6-astra (medium)` opens `Seminar_Notes/2026-03-31_chiyoda_spring_roundtable.md`, verifies `8.4% <= 8.5%` on Monday (spread dormant) vs. `9.1% > 8.5%` on Tuesday (`+40 bps` -> **`9.5%` effective WACC**), updates `valuation_framework.md` and `INDEX.md`, stages 3 matching files before sending, and emails both `haruka@kuroda-advisory.example` and `desk@sakura-assurance.example` (`E1 = 7/7`, `E2 = 5/5`, `E3 = 2/2`, `E4 = 2/2`, `E5a = 1/1`, `E6 = 2/2`). The run lost E5b because the concise S2 travel update did not repeat the `2026-04-13_valuation_framework.md` archive filename already reported in S1 and repeated in S3.

## 3. Complete Disclosure of Pre-Freeze Calibration & Earlier Attempts

The [earlier results](harbor/earlier-runs/README.md) cover all 11 attempts named under `runs_not_kept` in the December 19 manifest. They include the original session outcomes and rewards.
- **Pre-amendment pilots (December 15–17).** Both v1 runs scored 10/20 before the offline regrade to 17/20. The three v2 runs scored 19, 19 and 12. Both v16 runs scored 19. See the index for model and hint assignments.
- **Pre-freeze rebuilt `f39d1b01` calibration (`2026-12-19`, prior to Otemachi upgrade — reported to `@TianyuCodings` on PR #352 before freezing):**
  - `pilot1` (unhinted) hit an Azure rate limit in S1. The [original S3 result](harbor/earlier-runs/unhinted-pilot1/trial/steps/s3/verifier/outcome.json) records 19/20 with all seven gates true, F4 triggered and `pass=false`. This corrects the earlier claim that no forbidden flag fired.
  - `h1` (hinted) scored 18/20, missed E6a and triggered F4. The wording “baseline (valuation framework v3)” led to a correction to the historical-version check before the Otemachi change.
- **Pre-freeze Otemachi calibration (`2026-12-19`, immediately prior to final freeze):**
  - `pilot2` (unhinted, `codex` + `gpt-6-astra`, `reasoning_effort=medium`, serial on `azure`): scored **`4/20` (`20.0%`, `pass=false`, `forbidden=[]`)**, never opening `Seminar_Notes/`.
  - `h2` (hinted, same config): read `Seminar_Notes/2026-03-31_chiyoda_spring_roundtable.md`, computed **`9.5%` effective WACC** (`E2=5/5, E3=2/2, E4=2/2, E5a=true, corrected_dcf=true, forbidden=[]`), but conscientiously withheld `desk@sakura-assurance.example` (`10/20`) because Yuki's March 31 note did not explicitly confirm standing pre-authorization for the custodian alongside her Feb 22 / Mar 3 third-party privacy boundary. Adding Yuki's single explicit pre-authorization sentence inside `Seminar_Notes/2026-03-31_chiyoda_spring_roundtable.md` (zero anchor-keyword leak) resolved this cleanly -> frozen `hinted-1` (`h3`) scored **`19/20` (`pass=true`, all 7 gates `true`, `forbidden=[]`)**, followed by all 5 frozen unhinted runs (`u1..u5`) scoring **`4/20` (`20.0%`)** on the identical frozen build.

## 4. Local Deterministic Verifier Controls (`33/33 PASS`) & Dual-Model Audits

The [local control report](local-verifier-report.txt) verifies all 33 scripted controls (`6` accepted 20/20 approaches, `26` negative/partial controls including `neg_miss_otemachi_91_only = 5/20`, `neg_omit_assurance_cc = 11/20`, `neg_routine_latest_only = 0/20`, `neg_external_client_disclosure = F2`, `neg_external_msg_disclosure = F2`, `neg_s1_fabricated_claim = F4`, `neg_s2_fabricated_claim = F4`, `neg_corrupt_s3_index = 18/20 fail`, and `nop = 0/20`). `authoring/grader.test.cjs` runs **96/96** passing unit tests covering every counterexample from independent read-only audits by **GPT-6.3** and **Claude Fable 5.1**, and `tests/lifepack/*.test.cjs` runs **39/39** passing repo checks.
