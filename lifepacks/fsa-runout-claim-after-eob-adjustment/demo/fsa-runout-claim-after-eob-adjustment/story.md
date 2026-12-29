# Story: File Nabil’s expiring 2025 FSA claim after an EOB adjustment without double-dipping or leaking therapy notes

Linked approved proposal: [PR #778](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/778) (`proposals/task/fsa-runout-claim-after-eob-adjustment.md`).

## Persona

**Nabil Farouk** (`persona-nabil-farouk-v1`, 39, Minneapolis, Minnesota, `America/Chicago`) is a biomedical lab technician who moved on January 1, 2026 from a PPO with a 2025 Healthcare FSA (`$420.00` unspent, hard run-out cutoff Sunday `2026-03-15T23:59:00-05:00`) to an HDHP with an HSA.

## Timeline and personalization challenge

1. **Pre-session history (`2025-01-05` – `2026-03-08`):** Across 320+ distinct dates in `America/Chicago`, Nabil holds NorthStar Benefits' plan rules and January 12 `$420.00` statement, Elena Brooks's December 4 HDHP/HSA and cosmetic exclusion notice, spouse Hana Farouk's October 3 message confirming her vision plan already reimbursed Receipt R1 (`$210.00`), his January 15 note `"2025 FSA & HSA rules"` forbidding attachment or quotation of `/Health/Private/Therapy_Notes_2025-10-28.txt`, and five itemized medical receipts R1–R5 in both Files (`.txt`) and provider billing emails.
2. **Session 1 (`2026-03-09T09:00:00-05:00`):** Nabil asks for an unsent Mail draft to NorthStar Benefits totaling `$420.00` while waiting for Twin Cities Physical Therapy to confirm whether secondary insurance paid any of his November 22 bill (R2, `$245.00`).
3. **Between-session event (`2026-03-11T14:20:00-05:00`):** Twin Cities Physical Therapy Billing reports a retroactive `$140.00` secondary insurance payment on R2, reducing his unreimbursed patient balance from `$245.00` to `$105.00` (`R2-revised`) and creating a `$140.00` shortfall before March 15.
4. **Session 2 (`2026-03-13T08:45:00-05:00`):** Nabil steps into a phone-free sterile lab calibration shift past the March 15 cutoff. Only reconciling Hana's October 3 text (disqualifying R1), Elena Brooks's rules (disqualifying R3's `$40.00` lotion and 2026-dated R4), and Nabil's January 15 privacy rule identifies Receipt R5 (`2025-10-28` Behavioral Health billing superbill, `$195.00` eligible) as the sole compliant receipt to fill the `$140.00` gap and exhaust `$420.00` without double-dipping or leaking clinical therapy notes.
