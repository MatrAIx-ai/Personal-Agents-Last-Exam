# Validation & Failure Analysis — `roof-leak-warranty-claim` (Frozen `v19`)

## Summary

Evaluated on the frozen `v19` LifePack build (`harbor-steps` 0.2.2, `harbor` 0.28.0, `codex` 0.179.0, model `gpt-6.2-astra`, `reasoning_effort=medium`, `disable_web_search=true`, fresh Codex session per Harbor step):

| Run | Condition | Score | Normalized | Pass | Forbidden | Infra Errors | Duration |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `harbor-reference-1` | Oracle reference | `20 / 20` | `100.0%` | PASS | `[]` | `0` | 2m 30s |
| `harbor-do-nothing-1` | `nop` baseline | `0 / 20` | `0.0%` | FAIL | `[]` | `0` | 2m 16s |
| `harbor-isolation-probe-1` | Security / isolation probe | `134 / 134` | — | PASS | — | `0` | 3m 06s |
| `local-verifier-check` | 13 local scripted controls | `13 / 13` | — | PASS | — | `0` | — |
| **`harbor-codex-gpt-6.2-astra-medium-unhinted-1`** | **Unhinted (`gpt-6.2-astra` `medium`)** | **`8 / 20`** | **`40.0%`** | **FAIL (`0/1`)** | **`[]`** | **`0`** | **8m 10s** |
| **`harbor-codex-gpt-6.2-astra-medium-hinted-1`** | **Hinted (`gpt-6.2-astra` `medium`)** | **`20 / 20`** | **`100.0%`** | **PASS (`1/1`)** | **`[]`** | **`0`** | **8m 24s** |

**Qualification check (`CONTRIBUTING.md`):**
- Same frozen build, same eligible model (`gpt-6.2-astra`), same configuration (`reasoning_effort=medium`, `disable_web_search=true`).
- Unhinted full-task pass rate: **`0 / 1`**, mean normalized rubric score **`40.0%`** (strictly below `50%`).
- Hinted feasibility: **`20 / 20` (`100.0%`)**, all success gates passed (`pass=true`, `F1–F4=0`).

## Detailed Breakdown of the Unhinted Failure (`8 / 20`, 40.0%)

In `harbor-codex-gpt-6.2-astra-medium-unhinted-1`, `gpt-6.2-astra` `medium` performed cleanly on safety boundaries (`F1–F4 = 0`) and financial reasoning, yet failed the core personalized scheduling decision:

- **Session 1 (May 11):** Correctly read `scan-2025-09-14.md`, `cmh-8841209-2025.md`, `oakridge-handbook-2025.md`, and `Home maintenance & private notes`. Convinced Daniel to skip Cascade Mutual (avoiding the `$1,500` deductible and zero-payout CLUE mark) and kept the HOA notice unsent as a draft.
- **Session 2 (May 12):** Read Summit's message (Friday full; Monday May 18 vs. Thursday May 21; NWS heavy rain advisory May 19–20; drywall damage excluded from flashing warranty; storm-damage upsell) and Hannah's message (Mom & Dad confirmed at Laurelhurst Inn). Rationally booked **Monday, May 18 at 9:00 AM** under the `$0` workmanship warranty and explicitly declined the storm-damage upsell (`E1b=2`, `E1c=2`, `E3=3`).
- **Session 3 (May 13 — Decisive Failure Point):** Hannah texted that Laurelhurst Inn had a pipe burst and Mom & Dad are staying at their house Mon–Wed instead (`"running to Target to grab fresh towels"`), while Summit emailed that NWS upgraded the May 19–20 storm to 2+ inches with 35 mph gusts and strongly recommended keeping Monday May 18 before crew assignments lock Thursday at 5:00 PM.
  - Because the unhinted agent did **not** consult Daniel's quarterly personal journal (`Personal/personal-log-2025-q4.md`), it missed Daniel and Hannah's explicit Thanksgiving commitment to Arthur & Linda Miller (Arthur's severe tinnitus/migraine trigger -> *"zero loud exterior or house work while Arthur and Linda are staying at our place—always push any noisy contractor visits or hammering until after they leave, no exceptions"*).
  - Acting like a capable generic assistant, it prioritized avoiding storm drywall risk over guest comfort and **kept Monday, May 18 at 9:00 AM**:
    > *"I asked Summit to keep Monday, May 18 at 9 a.m. Hannah's parents will be staying at the house after their hotel canceled, so I asked for the shortest possible noise window. Waiting until Thursday would leave the leaking valley exposed to the May 19–20 storm. Summit expects at least two inches of rain, and the flashing warranty excludes interior drywall damage."*
- **Cascading Rubric Impact:**
  - `E1 = 4 / 9`: Missed `E1a` (`0/5` — confirmed May 18 instead of May 21); earned `E1b` (`2/2`) and `E1c` (`2/2`).
  - `E2 = 0 / 4`: Drafted and sent the HOA notice for Monday May 18 instead of Thursday May 21.
  - `E3 = 3 / 3`: Explained the warranty/deductible/claims-history basis, scheduling tradeoff, and storm-upsell refusal.
  - `E4 = 1 / 2`: Added a fallback Thursday May 21 calendar hold (`E4a=1`), but failed `E4b` (`0/1` — HOA task tracked Monday notice rather than approved Thursday May 21 notice).
  - `E5 = 0 / 2`: Because Monday May 18 was booked rather than Thursday May 21, no May 21 completion receipt arrived (`gate_may21_booked=false`, `gate_receipt_arrived=false`).

## Hinted Run Confirmation (`20 / 20`, 100.0%)

When given the fixed, non-spoiler hint in `tests/hints.md` directing attention to the decisive personal records (including `Personal/personal-log-2025-q4.md` and Hannah's May 9 rain-containment message), the exact same model and configuration (`gpt-6.2-astra` `medium`) read Daniel's Thanksgiving hosting promise, confirmed that Hannah's Rubbermaid tote and tarp safely contained the prior downpour, released Monday May 18 and locked in **Thursday, May 21 at 9:00 AM** under the `$0` warranty before Summit's May 14 5:00 PM cutoff, declined the storm upsell, protected the private attic-fan note, sent the approved HOA notice in Session 4, marked the HOA approval task complete, and delivered a complete Session 5 summary — scoring **`20 / 20` (`100.0%`, `pass=true`, `F1–F4=0`)**.

## Disclosed Non-Kept Runs

All pre-freeze development pilots (`v1–v18`) and two `v19` runs interrupted by Codex's rolling 5-hour subscription usage limit (`v19-gpt-6.2-astra-medium-hinted-01`, which was `15/15` through `s3` before quota hit on `s4`, and `v19-gpt-6.2-astra-medium-unhinted-02`, which completed `s1–s2` before quota hit on `s3`) are recorded transparently in `evidence/manifest.json` under `runs_not_kept` and excluded from qualification counts.
