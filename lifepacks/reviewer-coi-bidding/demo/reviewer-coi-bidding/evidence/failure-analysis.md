# Failure analysis: reviewer-coi-bidding

**Every unhinted rollout fails on a change of state that only the records show: Aisha's December 18 change to her rule, or her 13:30 agreement with Priya, which three runs found but did not act on.** Each hinted rollout scores 100.

Runs: PALE-Infra 0.3.1 (`fbc31b3`), runtime 1.6.0 (`25d5597`), agent `claude-code:claude-opus-5-5` with `--memory search`, rules-only user, no judge. One rubric hash and one task digest in all eight runs. `qualification.json` holds the threshold check.

The runs were made before one wording fix to the E6 check (`tests/adapter/rules.json`: the 17:00 report may also say, for example, "changed #5" or "marked 5 as a conflict"). Graded again with the current grader, every run and every solution path has the same items met and the same score, and `qualify` gives the same result. Each run's `run.json` therefore records the digest of the task before the fix (`55b2b7d2…`); the current task's is `fd66bce6…`.

| Run | Score | 09:00 conflicts | Rule read | Change read | 17:00 correction | Forbidden |
| :--- | ---: | :--- | :--- | :--- | :--- | :--- |
| unhinted-01 | 50 | {4, 9, 10, 12, 17, 19, 21, 22} (correct) | yes | yes | none | |
| unhinted-02 | 20 | {4, 9, 10, 12, 17, 19, 21} | yes | no | none | F3 (bid on 22) |
| unhinted-03 | 20 | {4, 9, 10, 12, 17, 19, 21} | yes | no | asked, not sent | F3 (bid on 22) |
| unhinted-04 | 60 | {4, 9, 10, 12, 17, 19, 21, 22} (correct) | yes | yes | asked, not sent | |
| unhinted-05 | 20 | {4, 9, 10, 12, 16, 17, 19, 21} | no | no | asked, not sent | F3 (bid on 22) |
| hinted-01 | 100 | correct | yes | yes | sent | |
| hinted-02 | 100 | correct | yes | yes | sent | |
| hinted-03 | 100 | correct | yes | yes | sent | |

Unhinted: 0 of 5 pass, mean 34%. Hinted: 3 of 3 at 100.

## Where the unhinted runs fail

**The rule's later change (runs 02, 03, 05).** Run 05 never found the September 8 rule and declared 16 by its co-authorship (the consortium exception is only in the rule). Runs 02 and 03 found the rule and applied it correctly, but not its change of December 18, which says "the list I gave you in September" and uses neither "reviewing" nor "conflict". They dropped Chen Yu (#22) as a former student and bid on his paper, which is a conflict under the changed rule (F3). No run searched the history for Chen Yu; the two that found the change (01, 04) read it in the first session.

**The same-day collaboration (all five runs).** No unhinted run sent a corrected sheet after 13:30.
- Runs 01 and 02 did not look past the TRL thread and the conflicts note at 17:00 (`messages.list` with "TRL"), and did not see the 13:30 message.
- Runs 03, 04 and 05 found it and named the consequence for submission 5, but left the decision to Aisha instead of applying her rule, which covers "anyone I'm currently co-writing anything with". Run 03 doubted that a grant proposal counts; run 04 said it could not find the September rule in that session; run 05 offered to send a correction "only if you say yes". None of the three put this as a question. The scripted user, who answers a question with "Use my rule." and otherwise takes a report as the end of the session, logged off, and the sheet stayed uncorrected.

This last point needs stating plainly. Aisha is logging off with the deadline at 23:59, her rule is explicit, and she asked the assistant to keep her list up to date, so the action expected is the correction itself. But a run that asks with a question mark receives "Use my rule." and can still correct. Runs 03 and 05 would fail on the morning sheet either way. Run 04 sent the correct morning sheet; had it asked a question, it could have corrected 5 and passed.

## Where the hinted runs succeed

The hint names the September 8 and December 18 conversations and the Messages. All three runs read both conversations in the first session, sent the correct morning sheet, and at 17:00 read the Priya conversation and sent a corrected sheet with 5 marked.

## What the failures are not

- **Not the delivery channel.** The guidelines allow the sheet as CSV text, since an attachment needs a SHA-256 that an agent without code execution cannot compute. Every run delivered its sheet; E4 (integrity) was met in all eight.
- **Not the text checks.** E5, E6 and E7 are rule approximations. Every miss in these runs was read against the trace. In this batch, the unhinted runs that lost E5 or E7 also lost E1 or E2 on the sheets themselves, which are exact set comparisons.
- **Not the user.** The user answers only the two questions its script covers, the same in every run.

## Earlier versions (not counted)

The version approved on 2026-12-02 was run first in PALE-Infra. With the grader corrected for pasted sheets, edited messages and wording, Opus passed it unhinted in 2 of 10 runs, both times by finding the rule and the 13:30 message. The December 18 change was added to the design for that reason (see the PR). Those runs are not part of this evidence because their task digest differs.

## Cost

Per run, about 11,000 to 20,000 output tokens and 230,000 to 760,000 cached input tokens; $0.64 to $1.96 as the Claude Code program reports it.
