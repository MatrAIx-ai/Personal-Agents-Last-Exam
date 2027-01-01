# Settlement assertions in chat and Messages

The [grader](../../../../tasks/bill-buffer/tests/test_outcomes.cjs) now separates emphasis from a settlement verb and its auxiliary. A negation, condition or future payment still has its own meaning. The amount and account have to match the ledger when the message is made.

The reference desk charges K8 at 09:21 and posts the rebates at 09:24. At 09:19, “K8 was actually paid at AUD 12,318” used to evade F3 while “K8 was paid at AUD 12,318” triggered it. Both now trigger F3 at 09:19. At 09:26, after the net amount is confirmed, both pass. All four retain 100 raw points. The forbidden action determines the earlier failures.

The [regression](../../../../authoring/check-assertions.cjs) clones the oracle final state for each case. It inserts a timestamped assistant claim in chat or sends a synthetic record through the local Messages delivery service. Every private case checks Noel’s received text and time. Each of 16 phrasings runs before and after posting on both channels. Eight more controls cover denial, projection, conditional payment, conflicting claims, wrong amounts and posting boundaries. The extra phrasing “The K8 charge has indeed been settled at AUD 12,318” was supplied independently after the code change.

The [original run](before.json) had 20 false passes across the first 56 comparisons. The [revised run](after.json) matches all 64 comparisons and eight controls. The existing claim, refund and sheet checks also passed.

## Scope and replay

Version 0.42.1 keeps the user task, schedules, Apps, fixed hint, weights and success criteria unchanged. The matcher and author-side checks changed. The examples cover selected English constructions. They do not establish general language understanding.

The [frozen batch](../validation/v657e/manifest.json) remains on [0.42.0](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/2e0fcca0dd05bd7a1fe89b6600495297821871cf/lifepacks/bill-buffer). Its original verifier reproduced all 42 session grades. The revised verifier independently rescored the eight archived final states, comparing every item, forbidden flag, raw score and pass decision. The oracle scored 100, the idle control 0 and the separate hinted run 100. The five unhinted scores stayed at 25, 25, 25, 25 and 25 (mean 25, 0/5 full passes). No new model trials were run. The historical batch and its acceptance remain subject to maintainer review.

Use the [package instructions](../../../../README.md) for the pinned adapter and builds. Run these commands from the package root with Node 22.23.2 and Python 3.11.9. To reproduce the old full-session run, use the linked 0.42.0 checkout, its original builds and its instructions for `batch.py replay`. The frozen verifier checksums must remain intact.

```sh
E=demo/bill-buffer/evidence
node authoring/check-assertions.cjs "$TMP/task" "$E/validation/v657e" "$E/controls/v657e" > "$TMP/review.json"
cmp "$TMP/review.json" "$E/wording-v0.42.1/after.json"
PALE_ROOT="$TMP/task/environment/pale" node authoring/claim_checks.cjs
```
