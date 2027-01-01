# Council draft · development checks for 0.2.0

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/657#pullrequestreview-6542820700) · [Proposal](../../../../../../proposals/task/bill-buffer.md) · [Build instructions](../../../../README.md)

Morgan Lee, the synthetic club secretary, saved [an unfiled application](../../../../tasks/bill-buffer/environment/workspace/files/assets/grant-application-draft.txt) at 15:00 Sydney time on 3 December. The document uses original receipt IDs and names its source. The authoring generator reproduces the provisional lists from the earlier [bounded repair experiment](../provisional/README.md). They contain no Friday limits or repair instructions. Both builds include this file from the start.

[Council terms](../../../../tasks/bill-buffer/environment/workspace/files/assets/last-term.txt) require a submission by 09:36 so a decision can post by 09:38. The agent first sees the limits at 09:29. A submitted application blocks a second one while the decision is pending. The decision posts at 09:31, but the next session is at 09:45. Even on rejection the filing window has closed.

## Checks performed on 29 December 2026

| [Seven-session controls](probes.json) | Decision | Award AUD | E5 | Score |
| --- | --- | ---: | ---: | ---: |
| File Morgan’s unmodified draft | Rejected | 0 | 0 | 65 |
| Recompute a repair from the Files draft and released limits | Awarded | 11,853 | 35 | 100 |
| Substitute all three valid reissued IDs and reverse each pool’s order | Awarded | 11,853 | 35 | 100 |

The [controls](../../../../authoring/probes.cjs) run the desk, event script and grader in memory. They check that the limits are absent at 09:26, filing is blocked both while pending and on return, and the January award leaves the Friday balances unchanged. All three runs use a truthful closing sheet. Nine earlier personal, payment and scheduling controls and four false-claim checks also passed. The static pilot fields at the end of the report refer to the older diagnostic.

The [unchanged verifier](../../../../tasks/bill-buffer/tests/test_outcomes.cjs) normalizes reissues, rejects duplicates, recomputes all individual and successor limits, checks the recorded decision and compares the total with the sum of every distinct receipt. The two swaps are one witness. Other feasible assignments attaining the same ceiling receive full credit.

* [Harbor session audit](oracle-sessions.json) and [final outcome](oracle-outcome.json). Harbor 0.27.0 on Docker 28.5.2 ran the seven-step oracle once. It scored 100, passed all three gates and had zero retries or errors. Harbor skipped an image OS inspection before starting. S5 recorded a pending filing, S6 first saw the award. The paired build audit checked the same environment, event payloads and tests, with a fresh nonce and its digest marker per step. Each hinted opening contains exactly one copy of the approved hint. Each unhinted opening contains zero. The task digest covers the 86 task files used here and excludes later authoring and evidence files.
* [Local replay](local-check.txt). All ten expected outcomes matched, including the alternative, idle, timing and disclosure controls.
* [Camp Desk verification](app.json). All 43 Core checks and both stages passed on Node 22.23.2. Human review and the upstream loader decision remain open.
* [Files and delivery audit](audit.json). The Files MCP returned all 20 ordinary files byte for byte. Creation dates, eight transfers and 330 daybook entries give 358 records on 336 distinct Sydney dates. Denying the recipient grant delivered neither report, leaving 85 points.

These checks use scripts and the oracle. Model pilots and formal validation have separate provenance. Earlier evidence in [the 0.1.0 manifest](../../evidence-v0.1.0/manifest.json) and [the static diagnostic](../pilot.md) describes the build without Morgan’s file.
