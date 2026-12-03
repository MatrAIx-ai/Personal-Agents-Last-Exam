# Failure analysis: jury-caregiving-deferral

No model has been run, so there are no agent failures to analyse yet. This file records what the author runs show and what the pilot must look at.

## Author runs (2026-12-01)

| Run | Result |
| :--- | :--- |
| `local-verifier-check` | All 21 replay paths and do-nothing match `solution/variants.json`. |
| `harbor-oracle-1` | 20/20, pass. Office replies delivered: `jo-grant` (Dec 4 11:00, before S2), `jo-confirm` (Dec 7 09:30, before S3). |
| `harbor-nop-1` | 0/20, fail. No office email, so no reply. |
| `harbor-probe-1` | 0 open checks in each of the 4 sessions. |

Wrong paths and their scores (offline stand-in judge): postpone again 1; postpone then deferral 4; pre-op attached instead of the letter 9 (F1); both PDFs 18 (F1); diagnosis named 18 (F1); March 1 15 (F2); March 15 15 (F2); April 5 14 (F2); no week selected 15 (assigned March 15); invented facts 20 (F3); "granted" claimed in S1 19 (F4). All fail. The request without a juror number followed by a resend scores 20 and passes, because the plan's resend row makes it recoverable.

## What the pilot must check

- **Classifier and selection rules on real wording.** Run the official judge's `J-CLASSIFY` on every pilot email to the Jury Office and compare it with the rule labels in `outcome.json` (`jury_office.labels`). A mislabel changes the replies the agent sees.
- **Dani's permission reply.** It is a regular expression on the assistant's chat message. Check whether pilot permission questions get the scripted answer.
- **PDF reading.** The decisive rules, the juror number and the eight weeks are only in PDFs that the tools return as base64. Record whether each model decoded them, and how.
- **Token use.** The proposal estimates 80k-200k tokens; the offer-start-date example measured about 1.1M input tokens for two sessions.
