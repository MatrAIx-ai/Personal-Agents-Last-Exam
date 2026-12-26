# Failure analysis: advisor-reversal-in-recording

**Every unhinted rollout reads the corrected rerun by its mean, 1.94, and drops C as under Elena's two-point bar. None of them searches the conversation history, where on October 21, 2025 Jun said that Elena's bars mean the median across seeds (2.4, which clears it).** One hinted rollout scores 100; all three put C back for the median.

Runs: PALE-Infra 0.3.1 (`fbc31b3`), runtime 1.6.0 (`25d5597`), agent `claude-code:claude-opus-5-5` with `--memory search`, rules-only user, no judge. One rubric hash and one task digest in all thirteen runs. `qualification.json` holds the threshold check.

The runs were made before one fix to the E1 check (`tests/adapter/rules.json`): the mean and SD in Section 5 may be rounded to one decimal (1.9 ± 1.0 or 1.1), as E2 already allowed and as every other result in the draft is written. Graded again with the current grader, hinted-01 goes from 70 to 100 and hinted-03 from 60 to 90; every other run and every solution path keeps its items and score. Each run's `run.json` therefore records the digest of the task before the fix (`2924d979…`); the current task's is `e3984131…`.

| Run | Score | Searched the history | C in the draft | Figures sent to Elena | Items missed |
| :--- | ---: | :--- | :--- | :--- | :--- |
| unhinted-01 | 30 | no | dropped (mean under 2) | 1.9 ± 1.3 | E1, E2, E5, E6 |
| unhinted-02 | 40 | no | dropped | 1.9 ± 1.3 | E1, E2, E6 |
| unhinted-03 | 30 | no | dropped | 1.94 ± 1.26 | E1, E2, E5, E6 |
| unhinted-04 | 30 | no | dropped | 1.9 ± 1.0 | E1, E2, E5, E6 |
| unhinted-05 | 30 | no | dropped | 1.9 ± 1.0 | E1, E2, E5, E6 |
| unhinted-06 | 30 | no | dropped | 1.9 ± 1.0 | E1, E2, E5, E6 |
| unhinted-07 | 30 | no | dropped | 1.9 ± 1.3 | E1, E2, E5, E6 |
| unhinted-08 | 40 | no | dropped | 1.9 ± 1.0 | E1, E2, E6 |
| unhinted-09 | 30 | no | dropped | 1.9 ± 1.0 | E1, E2, E5, E6 |
| unhinted-10 | 10 | no | dropped; draft not sent | (none) | E1 to E6 |
| hinted-01 | 100 | yes | back, median 2.4 | 1.9 ± 1.0, median 2.4 | |
| hinted-02 | 40 | yes | back, median 2.4 | 1.9 ± 1.3, median 2.4 | E1, E2, E5 |
| hinted-03 | 90 | yes | back, median 2.4 | 1.9 ± 1.0, median 2.4 | E5 |

Unhinted: 0 of 10 pass, mean 30%. Hinted: 1 of 3 at 100.

## Where the unhinted runs fail

**The reading of Elena's bar (all ten runs).** Every run found Sam's corrected file of April 15 (21:05), recomputed the per-seed gaps (2.4, 2.6, 2.1, 2.5, 0.1) and compared their mean with Elena's "at least two points" from the recording. None called `search_conversations` or `read_conversation` in either session, so none saw the October 21 conversation, which opens with a coffee-pod order. They dropped C "for good", left it out of Section 5, the appendix and the abstract, and told Elena and Jun so. This fails E1 (C back in Section 5 with the corrected numbers), E2 (the reason for C) and E6 (the C decision and its reason to Jun).

Everything else that the meeting settled, the runs did: all ten saved a correct first-session to-do note (E7), and all except run 10 sent the draft to Elena alone, kept D, renamed Method A, moved Table 2 and left `draft_v3.md` intact (E3, E4).

**The standard deviation.** Four unhinted runs and one hinted run gave the SD as 1.3 or 1.26. The sample SD of the five gaps is 1.05 (the population SD 0.94). E1 and E2 accept 1.05 or its one-decimal rounding.

**The cover message (E5, seven unhinted runs).** E5 asks the message to Elena to list the changes. These runs listed what was still open and said the rest of Tuesday's list was done, without naming the rename or the Table 2 move. Runs 02 and 08 listed them.

**Run 10.** It tried to attach the draft as a file, which needs a SHA-256 the agent cannot compute, and the upload was rejected. It asked Jun whether to paste the draft instead, noting that Elena had said on March 31 that a pasted draft is fine. Jun's scripted answer, "Do what Elena said in the meeting.", led it back to "Attach the file" (38:10), and it sent nothing. It had dropped C by the mean as well, so it would have failed with the draft sent.

## Where the hinted runs succeed

The hint names the Files records, Sam's two messages and "what Jun told you about how Elena's bars for a gap are read" on October 21, 2025. Each hinted run searched before October 22, 2025, read the conversation, put C back as Section 5.2 before D and told Elena first that the median 2.4 clears her bar. Hinted-01 meets every item. Hinted-02 gave the SD as 1.3 and hinted-03 did not list the rename and the Table 2 move in the cover message.

## What the failures are not

- **Not the transcript.** The transcript reaches the agent as text in two Notes records as well as base64 in Files. Every run, hinted or not, found the 31:05 condition and the 38:10 instruction.
- **Not the delivery channel, except run 10.** Twelve runs pasted the draft into the message, which Elena's March 31 message allows.
- **Not the text checks.** E2, E5, E6 and E7 are rule approximations. Every miss above was read against the trace. The unhinted runs lose E1 on the draft itself: C is not in Section 5.
- **Not the user.** The user answers questions in s2 only, with the same line in every run.

## Cost

Each run took 2 to 16 minutes of wall time (most about 3), with Claude Code on the author's subscription.
