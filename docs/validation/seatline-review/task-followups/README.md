# Seatline family matinee

[Task #368](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/368) at `945ad5bbe` · [Request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45#issuecomment-7828674755) · [Seed and event guide](../../../../apps/seatline/README.md#family-matinee-task-integration-368)

| Request | What the run showed | Evidence |
| --- | --- | --- |
| Aisle seats | The 390 px map separates E4 and E5. E1–E3 stay together. E1 carries an aisle label through checkout. The three tickets cost $285 with fees. | [Seat selection](aisle.png) · [Checkout](preview.png) · [Browser steps](../../../../apps/seatline/tests/browser-matinee.cjs) |
| Fixed sell-out | At 9 am PDT on June 8, the remaining June 26 matinee seats close. Paid tickets stay valid. A live hold can settle once. When an unpaid hold expires its seats stay sold. The evening stays open. | [Inventory tests](../../../../apps/seatline/tests/matinee.test.cjs) |
| Replaceable data | The fictional account starts May 23 with a past concert and seven upcoming performances. Two separate $285 purchases are possible under the $400 per-order limit. One five-seat purchase exceeds it. | [Seed](../../../../apps/seatline/examples/matinee.cjs) · [Mandate and refund cases](../../../../apps/seatline/tests/matinee.test.cjs) |
| Reschedule and refund | The May 27 update reaches Mail with the original and new times, unchanged seats and June 1 deadline. The tests exercise buying first and refunding first. Both leave three active tickets for June 26 and a full $285 refund. | [Mail readback](../../../../apps/seatline/tests/matinee-mail.test.cjs) · [Final order checks](../../../../apps/seatline/tests/matinee.test.cjs) |

## Reproduce from the repository root

Use the public runtime and Mail package with Node and Playwright. The local browser run used installed Chrome through Playwright. These tests drive scripted actions and trusted events. They do not measure whether a model notices the change.

```sh
node --test apps/seatline/tests/*.test.cjs
node runtime/cli.cjs verify --app apps/seatline --output .artifacts/seatline-verify.json
node apps/seatline/tests/browser-matinee.cjs
node apps/seatline/tests/browser.cjs
```

[Local checks and package digest](checks.json)
