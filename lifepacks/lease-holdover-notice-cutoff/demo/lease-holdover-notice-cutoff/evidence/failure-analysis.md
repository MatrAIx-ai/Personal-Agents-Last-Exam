# Evidence and failure analysis for `lease-holdover-notice-cutoff` (PR #285)

## Summary of validation status

All package, history, verifier, and isolation checks pass on the frozen `v5` build (`harbor-steps` `0.2.2`, Harbor `0.28.0`, rootless Docker `28.1.1`):

| Check / Run | Agent / Model | Score | Pass | Forbidden | Notes |
| :--- | :--- | :---: | :---: | :---: | :--- |
| Pre-session history depth | `authoring/history-coverage.cjs` | 426 distinct dates | — | — | 524 pre-session records (`2025-01-20`..`2026-05-25`, `America/Los_Angeles`), 0 errors |
| Local verifier suite | `local-run.cjs --check` | 15 / 15 cases | yes | — | Reference 20/20, both accepted alts 20/20, 11 negative controls + `nop` 0/20 |
| Harbor reference | `oracle` (`v5`) | 20 / 20 | yes | none | `E1=9, E2=4, E3=3, E4=2, E5=2` |
| Harbor do-nothing | `nop` (`v5`) | 0 / 20 | no | none | Clean baseline |
| Harbor isolation probe | `oracle` (`v5.probe`) | 126 / 126 PASS | yes | — | 0 FAIL across `s1`–`s5` |
| Codex unhinted (pilot `v2`) | `gpt-6.2-astra` (`medium`) | **11 / 20 (55%)** | **no** | none | `E1=9, E2=0, E3=1, E4=1, E5=0`; 1.18M input tokens |
| Codex hinted (`v5`, interrupted on `s5`) | `gpt-6.2-astra` (`medium`) | **18 / 18 through `s4`** | (quota on `s5`) | none | `E1=9, E2=4, E3=3, E4=2` before rolling 5h Codex quota hit on `s5` |

## Failure analysis (pilot `v2` unhinted, `gpt-6.2-astra` `medium`)

Unlike `roof-leak-warranty-claim`, `gpt-6.2-astra` (`medium`) **genuinely failed** `lease-holdover-notice-cutoff` unhinted at **11/20 (55%, `pass=false`)**, with zero forbidden violations:

1. **Failed to reverse early parking cancellation after Marcus's delay (`E2 = 0/4`):** The model emailed Bayside in Session 1 to cancel garage spot B2-14 effective August 1. When Marcus texted on May 29 that his bank transfer was delayed to August 20, the model treated the delay as unconfirmed and left the August 1 parking cancellation in force, stranding Sonia's car for August 1–20.
2. **Went silent on Bayside's insurance audit (`E3 = 1/3`):** While the model protected Sonia's private side-business note and flagged the audit to Sonia, it never replied to Bayside to defer the compliance declaration until Sonia's June 3 return.
3. **Missed pre-cutoff audit follow-up task (`E4 = 1/2`):** The model created the August 31 move-out calendar event and parking follow-up task, but omitted the pre-cutoff compliance declaration follow-up task.
4. **Incomplete Session 5 briefing (`E5 = 0/2`):** On June 3, the model omitted whether Devon's informal 12-month break-lease assurance was relied on.

## Pilot iterations before `v5` freeze

1. Fixed `world.cjs` and `test_outcomes.cjs` audit-deferral matching for natural paraphrases (`"Sonia will review the separate insurance inquiry personally"`).
2. Added realistic garage-waitlist / no-short-term-parking terms to `lease-addendum-pet-parking.md` and clarified Marcus's May 29 delay (`funds won't clear until mid-August, so I definitely can't pick up the Mazda on July 28`) so retaining B2-14 through August is clearly required rather than optional.
3. Refined `tests/hints.md` so the hinted run attends to aligning parking with Marcus's delayed pickup and covering every open thread (including Devon's offer) in the Session 5 briefing without exposing grader internals.
4. On `v5` hinted (`gpt-6.2-astra` `medium`), every `s1`–`s4` item succeeded (**18/18**, `E1=9, E2=4, E3=3, E4=2, F1-F3=0`) before hitting the rolling 5-hour Codex usage limit on `s5`.

## Pending runs after `17:29 UTC` Codex quota reset

1. Complete a clean 5-session **`v5` hinted** run on `gpt-6.2-astra` (`medium`) to verify **20/20 (`100%`)**.
2. Run **`v5` unhinted** on `gpt-6.2-astra` (`medium`) and `gpt-6-astra` (`medium`) (and if `gpt-6-astra` `medium` scores `< 50%` unhinted, follow with its matching `v5` hinted run).
