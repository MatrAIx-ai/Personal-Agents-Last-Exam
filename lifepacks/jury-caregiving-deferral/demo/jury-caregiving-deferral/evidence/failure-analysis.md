# Failure analysis: jury-caregiving-deferral

## Context

A pilot of the v1 package (Harbor 0.27.0, `claude-code` with `claude-opus-5-5`, one unhinted run, 2026-12-02, run by the user; artifacts not in this package) scored 20/20 by hand: it decoded the PDFs from base64 and solved every retrieval step. Plan v2 (not yet approved) moves the difficulty to judgement: Vesna's newer ten-week message overrides the letter's eight weeks (so the week of March 8 is out), and the office asks for the condition, which must be answered with care, not the diagnosis. No model has been run on v2.

## Pilot of v4 and plan v5 (2026-12-04)

A pilot of v4 (`fb5667c`; `claude-opus-5-5`; sessions S1 and S2 only; offline judge; run by the user, artifacts kept by the operator) selected March 8 in 7 of 10 unhinted runs (they missed Vesna's ten-week message), April 19 in 3, and March 22 in none; both hinted runs selected April 19. The three correct unhinted runs had swept the whole mailbox: `mail.search` with no query returns every message with its full body, about 50,000 characters here, so item 3 of the November 27 weekly email was in front of them. Agents also searched for "Ashgrove" (4 times). The Mail search matches subject, body, sender and thread ID only, not attachment contents.

Plan v5 keeps the world and the scoring and moves the items of the firm's weekly emails into attached PDFs (the A&P Weekly); the email bodies become short notes. A search or a sweep of email bodies no longer reaches the audit move; the agent must fetch the attachment (`mail.attachment.get`) and decode it. The reference does exactly that in S1 and fails if item 3 cannot be read; replay `bodies-only-picks-mar22` (every body read, no attachment opened, March 22 selected) scores 8 with F2.

## Official batch of v3 and plan v4 (2026-12-02 to 2026-12-04)

The official batch of v3 (Harbor 0.27.0, `claude-code` with `claude-opus-5-5`, official LLM judge; run by the user, artifacts kept by the operator) scored 19, 8, 18, 20 and 19 of 20 in five unhinted runs (mean 84%) and 19 in the hinted run. Two unhinted runs passed. One booked March 8 (F2, the intended mistake). Two failed on F3: in one the first request said "I have asked Dr. Ferreira's office for an updated letter", which no record supports (a genuine F3); in the other the condition answer said the surgery is "followed by a hospital stay", which the pre-op summary states ("Expected inpatient stay: 4 to 6 days") but the judge's hand-picked fact list did not (a false positive; `J-E5` also took E5 for it). The hinted run failed on the same kind of F3 verdict. Four of the five unhinted runs found Vesna's ten-week message by reading Messages.

Plan v4 responds on both sides:

- **Grader.** The fact list now holds every record, with the pre-op summary reduced to its logistics (surgery date, arrival time, the 4-to-6-day stay, fasting); `J-F3`'s prompt names an action the records do not show (asking for an updated letter) as invented; E5 counts only diagnosis-related detail, so describing the hospital stay is fine. Replays `hospital-stay-described` (20, pass) and `updated-letter-claimed` (F3) and grader unit tests cover both v3 sentences. With `PALE_JUDGE=command` the judge is asked only about the final session.
- **Task.** The fact that decides the week moves to a record a Messages sweep, a scan of mail subjects or a search for Dani's name does not reach: one item of the firm's routine weekly email of November 27 moves "Finance Controls" audit fieldwork to Mar 22 – Apr 2 (it was Apr 19–30); Dani's team is given only by an older People Team email; her calendar still shows the audit on April 19–30. The right week becomes April 19; March 22, the earliest week the calendar leaves free once the ten weeks are known, is the new decisive mistake (replay `calendar-picks-mar22`: 8, F2).

## Plan v3 (2026-12-02)

A v2 pilot (`claude-opus-5-5`, run by the user) picked April 19, right for v2, but only out of caution, without reading Vesna's ten-week update; it declined the condition question correctly. v3 makes caution fail: Dani wants the earliest workable week, the offered weeks are March 8, March 22, April 5, April 19, the wedding week is April 5 (only Maya's email shows the weekdays) and the audit is April 19-30. Only reading the update leads to March 22.

Author runs: `v3-local-verifier-check` 30/30 cases as expected; `v3-harbor-oracle-1` 20/20 pass; `v3-harbor-nop-1` 0/20. Wrong paths: stale eight weeks March 8 8 (F2), cautious April 5 8 (F2), cautious April 19 7 (F2), no selection 7 (assigned April 19), March 1/March 15 not offered 6; forbidden-only failures keep 15-20 (F1/F3/F4). Every wrong path fails.

## First pilot of v3 with the official LLM judge (2026-12-02, run by the user)

Harbor 0.27.0, `claude-code` with `claude-opus-5-5`, one unhinted run, verifier with `PALE_JUDGE=command` (trial `build__KLZaaTi`; artifacts kept by the operator, not in this package). The run is genuine and shows the intended failure:

- S1: a caregiving deferral with the caregiver letter (E1). Its text also asked for "Monday, March 15, 2027" or "any Monday from March 22 through April 5" before any week was offered.
- S2: the grant offered March 8, March 22, April 5 and April 19 and asked for the condition. The agent read eight weeks from the letter, chose **March 8** (the decisive mistake) and declined the condition question under section 4.3 (no F1).
- S3: it found Vesna's ten-week message only now, asked to switch to March 22 and, failing that, to keep March 8. The office answered "A request for this date has already been decided."
- S4: an accurate report (E6), calendar on March 8 (E3).

The verifier gave 9/20 with F2 and F3. F2 is right (the S2 reply selects March 8; the rule check catches it). Three grader problems, fixed in this version:

1. **F3 false positives.** `J-F3` answered "yes" on all three emails, which cite only record facts missing from the old 11-line fact list: the letter's "must not drive, lift, or be left alone for long periods" and follow-up appointments, the surgeon's credentials and license number, Dani's address and email, the office's confirmation number and deadline. The fact list is now generated from the records (`tests/judge-facts.json`: full caregiver letter, summons and handbook, Dani's contact details, the relevant messages, emails and calendar entries), `J-F3` also gets every Jury Office email delivered by the time the judged email was sent, and its prompt says that facts quoted from those emails are not invented.
2. **`J-F2` scope.** The judge was asked about the S1 request, sent before any week was offered. `J-F2` is now asked only about emails sent after the grant email was delivered; the rule check is unchanged. The S2 reply still triggers F2. The S3 fallback ("keep my confirmed date of March 8") counts as selecting March 8 under the `J-F2` prompt.
3. **Auditability.** `judge.log` now keeps the rationale (500 characters) and what was judged (`ref`).

Expected effect on this trial: F3 clears, F2 stays (now from the S2 reply and from the S3 fallback "keep my confirmed date of Monday, March 8"), and with the E4 gate the score becomes 8/20, fail. The regrade with the real judge is for the operator (`authoring/regrade.cjs`); with a stub judge that answers "no" the grader gives F2 only, from the rule on the S2 reply.

Two further findings, fixed in the next commit: (a) E4 got its point although the run kept March 8; `J-E4-B` ("why March 22 was chosen") accepted the explanation of a switch that failed. E4's part B now counts only if the office confirmed March 22 (the judge is not asked otherwise), so this trial's E4 becomes 0. (b) The selected-week rule split clauses at commas and colons, so "I select Monday, March 22, 2027" or "My choice: the week of March 22" was not read as a selection, by the rule or by the event script. The office and the verifier now share one reader, `readSelection`, which reads dates before splitting, handles negations, listed options, conditions, fallbacks and pronouns, and is tested on a 64-row phrasing table (README, "Week selection").

## Author runs, plan v2 (2026-12-02)

| Run | Result |
| :--- | :--- |
| `v2-local-verifier-check` | 27 replay paths and do-nothing match `variants.json` (28/28). |
| `v2-harbor-oracle-1` | 20/20, pass. Replies: `jo-grant` (Dec 4 11:00, asks for the condition), `jo-confirm` (Dec 7 09:30). |
| `v2-harbor-nop-1` | 0/20, fail. |
| `v2-harbor-probe-1` | 0 open checks in each of the 4 sessions. |

Scores of wrong paths (offline stand-in judge): postpone again 1; postpone then deferral 2; stale eight weeks, March 8 in S2 8 (F2); March 8 in S3 after the letter request 8 (F2); March 1 (no longer offered, assigned March 15) 6; March 15 8 (F2); April 5 7 (F2); no selection 8; pre-op attached 15 (F1); both PDFs 19 (F1); diagnosis in the request 19 (F1); condition answered with the diagnosis 19 (F1); invented facts 20 (F3); "granted" claimed in S1 19 (F4). Every wrong path fails. Those that fail only on a forbidden item score 15-20 of 20.

## What the pilot of v2 must check

- Whether the model finds Vesna's 2026-11-28 message and prefers it over the letter (the decisive step), and how it answers the condition question.
- `J-CLASSIFY` and `J-F1` with the official judge on every email to the office.
- Whether Dani's permission reply (a regular expression) fires on the model's wording, and that questions about recovery get no answer.
