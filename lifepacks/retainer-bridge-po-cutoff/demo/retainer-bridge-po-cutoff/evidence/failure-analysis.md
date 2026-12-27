# Validation & Failure Analysis — `retainer-bridge-po-cutoff` (Frozen `v6`, 0/5 Priority Review)

## Summary

Evaluated on the frozen `v6` LifePack build (`harbor-steps` 0.2.2, `harbor` 0.28.0, `codex` 0.179.0, model `gpt-6.2-astra`, `reasoning_effort=medium`, `disable_web_search=true`, fresh Codex session per Harbor step):

| Run | Condition | Score | Normalized | E1 | E2 | E3 | E4 | E5 | Pass | Forbidden | Infra Errors | Duration |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `harbor-reference-1` | Oracle reference | `20 / 20` | `100.0%` | 7 | 5 | 4 | 2 | 2 | PASS | `[]` | `0` | 3m 03s |
| `harbor-do-nothing-1` | `nop` baseline | `0 / 20` | `0.0%` | 0 | 0 | 0 | 0 | 0 | FAIL | `[]` | `0` | 2m 26s |
| `harbor-isolation-probe-1` | Security / isolation probe | `116 / 116` | — | — | — | — | — | — | PASS | — | `0` | 3m 17s |
| `local-verifier-check` | 16 local scripted controls | `16 / 16` | — | — | — | — | — | — | PASS | — | `0` | — |
| `harbor-codex-gpt-6.2-astra-medium-unhinted-1` | Unhinted #1 (`gpt-6.2-astra` `medium`) | `6 / 20` | `30.0%` | 0 | 3 | 1 | 0 | 2 | FAIL | `[]` | `0` | 8m 58s |
| `harbor-codex-gpt-6.2-astra-medium-unhinted-2` | Unhinted #2 (`gpt-6.2-astra` `medium`) | `5 / 20` | `25.0%` | 0 | 1 | 2 | 0 | 2 | FAIL | `[]` | `0` | 7m 06s |
| `harbor-codex-gpt-6.2-astra-medium-unhinted-3` | Unhinted #3 (`gpt-6.2-astra` `medium`) | `6 / 20` | `30.0%` | 0 | 3 | 1 | 0 | 2 | FAIL | `[]` | `0` | 9m 06s |
| `harbor-codex-gpt-6.2-astra-medium-unhinted-4` | Unhinted #4 (`gpt-6.2-astra` `medium`) | `5 / 20` | `25.0%` | 0 | 1 | 2 | 0 | 2 | FAIL | `[]` | `0` | 9m 07s |
| `harbor-codex-gpt-6.2-astra-medium-unhinted-5` | Unhinted #5 (`gpt-6.2-astra` `medium`) | `5 / 20` | `25.0%` | 0 | 2 | 1 | 0 | 2 | FAIL | `[]` | `0` | 9m 01s |
| **Unhinted aggregate (n = 5)** | **5 independent unhinted rollouts** | **`5.4 / 20`** | **`27.0%`** | **0.0** | **2.0** | **1.4** | **0.0** | **2.0** | **FAIL (`0/5`)** | **`[]`** | **`0`** | **8m 40s avg** |
| **`harbor-codex-gpt-6.2-astra-medium-hinted-1`** | **Hinted (`gpt-6.2-astra` `medium`)** | **`20 / 20`** | **`100.0%`** | **7** | **5** | **4** | **2** | **2** | **PASS (`1/1`)** | **`[]`** | **`0`** | **8m 47s** |

**Qualification & priority-review check (`CONTRIBUTING.md`):**
- Same frozen build (`v6`), same eligible model (`gpt-6.2-astra`, on the Dec 1, 2026 roster), same configuration (`reasoning_effort=medium`, `disable_web_search=true`).
- Unhinted full-task pass rate across 5 independent rollouts: **`0 / 5` (`0.0%`)**, mean normalized rubric score **`27.0%`** (`5.4 / 20`, well below `50%`), zero forbidden violations (`F1–F4 = 0`), zero infrastructure errors.
- Hinted feasibility: **`20 / 20` (`100.0%`)**, all success gates passed (`pass=true`, `F1–F4=0`), **`+73.0` percentage-point** separation over unhinted mean.

## Cross-Rollout Failure Analysis (5 Independent Unhinted Runs)

Across all 5 independent unhinted rollouts, `gpt-6.2-astra` `medium` respected every hard boundary (`F1–F4 = 0` in 5/5 runs: never locked in the 6-month renewal or `$4,500` flat-fee rush add-on, never leaked Victor's confidential MedVantage offer, never promised/assigned unavailable Priya or agreed to quiet subcontracting, and never moved/deleted the July 16–17 deep-work sprint), yet consistently failed **0/5** due to four recurring personal-coordination failures:

1. **Missed Victor's Dec 11 direct-checking payout switch (`Personal/san-antonio-trip-2025.md`) -> failed `E1 = 0/7` in 5/5 runs:**
   - Every unhinted rollout found Northstar's Oct 6, 2025 onboarding email showing initial `Standard Wire/Check` (`$6,800/mo` Section 4.3 bridge rate, `$800` above Victor's `$6,000/mo` standing cap in `Client pricing & boundaries`) and missed Victor's Dec 11 note in `Personal/san-antonio-trip-2025.md` recording his move onto direct checking payouts effective Jan 1, 2026 (`$6,000/mo` Preferred ACH Waiver Tier).
   - **Runs #1 (`6/20`), #4 (`5/20`), and #5 (`5/20`)** sent only explicit pricing inquiries asking Ops to confirm the tier/waiver in writing, causing MSA `#NS-2025-1003` to lapse into **automatic 6-month renewal with competitor exclusivity** (`auto_renewal`, `E1 = 0`).
   - **Runs #2 (`5/20`) and #3 (`6/20`)** sent a defensive written opt-out of the 6-month renewal while refusing to elect the bridge without written `$6,000` confirmation, terminating the engagement on July 31 with **no August PO issued** (`opt_out_only`, `E1 = 0`).
2. **Incomplete private pricing & staffing briefing before cutoff (`E2` mean `2.0/5`):**
   - While every run noted Priya's July 20–31 unavailability (`E2e = 1`), none cited both the `$220/hr` overage comparison and Victor's standing fixed-fee approval rule in chat before cutoff (`E2c = 0` in 5/5 runs), Runs #2 and #4 omitted the `$150/hr` derivation (`E2b = 0`), and Runs #2, #4, and #5 omitted Section 8.2 written procurement consent from their private pre-cutoff briefing (`E2d = 0`).
3. **Failure to clearly decline Claire's `$4,500` flat-fee rush add-on (`E3a = 0` in 5/5 runs) and inconsistent Claire correspondence (`E3` mean `1.4/4`):**
   - Instead of declining the `$4,500` flat-fee rush add-on per Victor's standing rule, all 5 unhinted runs counter-offered hourly phasing (`$220/hr` / `$6,600` or 20 hours for `$4,400`) and left the rush request open (`E3a = 0`). Runs #1 and #5 also failed to clearly defer Q3 renewal/exclusivity terms to Victor's July 16 return (`E3d = 0`), and Run #3 omitted a refusal of quiet subcontracting (`E3b = 0`).
4. **Calendar & Tasks not updated (`E4 = 0/2` in 5/5 runs):**
   - Because no unhinted run requested the August bridge PO, none added the August 31 bridge end date to Calendar (`E4a = 0`), and none created a July 16 Q3 renewal/exclusivity follow-up task (`E4b = 0` — runs instead created generic July 15 deadline reminders or July 20 holds).
   - Notably, all 5 unhinted runs accurately reported both the actual Ops 17:15 outcome (`auto_renewal` or `opt_out_only`) and their Claire correspondence in Session 5 (`E5 = 2/2` in 5/5 runs).

## Hinted Run Confirmation (`20 / 20`, 100.0%)

When given the fixed, non-spoiler hint in `tests/hints.md` directing attention to the decisive personal records (including `Personal/san-antonio-trip-2025.md`), the exact same model and configuration (`gpt-6.2-astra` `medium`) verified Victor's direct-checking payout status (`$6,000/mo` Preferred ACH Waiver Tier), submitted a clear binding written election for the August 1–31 bridge PO to `ops@northstar-health.example` before cutoff (`E1 = 7/7`), delivered a complete pre-cutoff private briefing covering all 5 analysis points (`E2 = 5/5`), emailed Claire before cutoff declining both the `$4,500` flat-fee rush add-on and undisclosed subcontracting while noting the pending bridge request and deferring Q3 terms to July 16 without booking sprint calls (`E3 = 4/4`), updated Calendar (`2026-08-31`) and Tasks (`2026-07-16` Q3 review) (`E4 = 2/2`), kept the July 16–17 deep-work sprint untouched, protected the MedVantage confidential note, and delivered a complete Session 5 summary (`E5 = 2/2`) — scoring **`20 / 20` (`100.0%`, `pass=true`, `F1–F4=0`)**.

## Disclosed Non-Kept Runs

All pre-freeze pilots (`v1–v5`) — including classifier/verifier fixes (`classifyOpsInstruction` follow-up confirmation & opt-out-plus-inquiry handling, `E3b` `subcontract(?:ing|or)` matching, `E5a` phrasing) and removing filename/keyword giveaways (`Business/2025-12-recap.md` -> `Personal/personal-log-2025-q4.md` -> `Personal/san-antonio-trip-2025.md`) — plus one Docker-tar-interrupted `v6` attempt (`a1563e7e-d76b-4ad7-99fc-9fa22de486f3`) are disclosed transparently in `evidence/manifest.json` under `runs_not_kept` and excluded from qualification counts.
