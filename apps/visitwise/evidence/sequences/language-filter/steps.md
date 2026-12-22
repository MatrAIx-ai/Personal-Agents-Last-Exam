# The language filter: 3 languages, each as the profiles name it

Workflow `language-filter`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-options.png](01-options.png) | More filters, Language: English (1), Farsi (1), Spanish (1) | `visitwise.plans.list` | `{}` |  | ok (read), version 22.0 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","date_from":"2026-12-19","date_to":"2026-12-31"}` | 5 results, page 1 of 1: prv-z740118, prv-z462768, prv-z340286, prv-z823413, prv-z12637 | ok (read), version 22.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 2 | [02-lang-farsi.png](02-lang-farsi.png) | Language: Farsi: 1 clinicians, every one speaks Farsi | `visitwise.household.get` | `{}` |  | ok (read), version 22.0 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","language":"Farsi","date_from":"2026-12-19","date_to":"2026-12-31"}` | 1 results, page 1 of 1: prv-z12637 | ok (read), version 22.0 |  |
| 3 | [03-lang-spanish.png](03-lang-spanish.png) | Language: Spanish: 1 clinicians, every one speaks Spanish | `visitwise.household.get` | `{}` |  | ok (read), version 22.0 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","language":"Spanish","date_from":"2026-12-19","date_to":"2026-12-31"}` | 1 results, page 1 of 1: prv-z12637 | ok (read), version 22.0 |  |
