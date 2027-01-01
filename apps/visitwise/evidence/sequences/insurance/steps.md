# Insurance cards: add, edit, switch, end and remove

Workflow `insurance`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-cards.webp](01-cards.webp) | Your account, Insurance: each person’s card | `visitwise.household.get` | `{}` |  | ok (read), version 34.2 |  |
|  |  |  | `visitwise.insurance.cards` | `{}` |  | ok (read), version 34.2 |  |
| 2 | [02-switch.webp](02-switch.webp) | Switch plans: the new plan starts tomorrow | `—` |  |  |  |  |
| 3 | [03-switched.webp](03-switched.webp) | Both cards, and a note that an upcoming visit needs another way to pay | `visitwise.insurance.set` | `{"patient_id":"pat-001","action":"replace","coverage_id":"cov-001","plan_id":"aetna-medicare-dual-care","member_id":"SWITCH-2","start_date":"2026-12-20"}` |  | committed, version 34.4, request_id vw-web-9e83d696-5608-432b-9a75-faca7f724cdb |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 4 | [04-next-plan.webp](04-next-plan.webp) | The partner’s plan ends in a month and the next one starts the day after | `visitwise.insurance.set` | `{"patient_id":"pat-002","action":"add","plan_id":"aetna-medicare-dual-care","member_id":"ADDED-3","start_date":"2027-01-19"}` |  | committed, version 34.6, request_id vw-web-a53e3fe9-faaf-4388-865e-001982b0c4ca |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
