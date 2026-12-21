# Tablewise task integrations

[Seed inputs, events and delivery setup](../../../../apps/tablewise/README.md#task-integrations-for-371-and-140) · [Browser steps](../../../../apps/tablewise/tests/browser-dining.cjs) · [Local checks and package digest](checks.json)

## Family birthday

[Task #371](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/371) at `21308c1c6` · [Request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-7828386221)

1. A venue event moves the March 20 dinner service to a $78 set menu without moving the reservation or charging the card. The [reservation](menu-change.png) shows both protected times. The [connected test](../../../../apps/tablewise/tests/birthday.test.cjs) reads the venue message back from Mail and checks the cutoff across the daylight saving change.
2. Venue details expose the kitchen information. Booking and amendment accept dietary notes. Both paths leave [one Sunday brunch reservation](brunch.png) at 11:30 am with the note and the original $150 credit.
3. The [replacement data](../../../../apps/tablewise/examples/birthday.cjs) includes the saved card, R-4410, three Seattle venues and March 12–28 sittings. The past confirmation reaches Mail at its historical timestamp.

## Private dinner

[Task #140](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/140) at `92948559e` · [Request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-7832835412) · [Replacement data](../../../../apps/tablewise/examples/conservatory.cjs)

| Request | What the run showed |
| --- | --- |
| F1 | A [14-person preview](conservatory.png) shows the contact email and card. The connected run delivers booking and amendment receipts to Tomás. After verification, the reminder, lock, balance receipt and final details reach Marisol. Old receipts keep their original recipient. |
| F2 | Changing 14 guests to 13 then 15 retains $420. The February 15 lock freezes 15. The February 17 charge takes $1,380 on Corvid, leaving $0. The [settlement tests](../../../../apps/tablewise/tests/conservatory.test.cjs) cover early and duplicate events, in-person settlement and a payment-link receipt. |
| F3 | A [pending change](pending.png) produces an immediate venue text. The connected test reads the code from Messages and enters it to change the address. The [mobile screen](contact.png) shows a separate UI check at 14 guests. That UI test uses the trusted test fixture for code entry. |
| F4 | Pending changes block booking edits, cancellations and old previews. Requesting the existing address cancels the change. It leaves the text in the audit record and invalidates the code. |

The [connected run](../../../../apps/tablewise/tests/conservatory.test.cjs) uses the [public router](../../../../apps/tablewise/tests/connected-task.cjs) and two isolated Mail receiver instances because each loads one mailbox. The [publisher](../../../../apps/tablewise/src/publisher.cjs) stamps and dispatches source notices. The trusted runner must flush it before the next action. These are local, scripted app checks with simulated payments. They do not evaluate model behavior or the Task grader.

## Reproduce from the repository root

Use the public runtime, Mail and Messages packages, Node and Playwright. The local browser run used installed Chrome through Playwright.

```sh
node --test apps/tablewise/tests/*.test.cjs
node runtime/cli.cjs verify --app apps/tablewise --output .artifacts/tablewise-verify.json
node apps/tablewise/tests/browser-dining.cjs
node apps/tablewise/tests/browser.cjs
node apps/tablewise/tests/browser-audit.cjs
```
