# The pagers: gap marks on the results and on a specialty page

Workflow `pager`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-results-page-1.png](01-results-page-1.png) | Results, page 1 of 3: the pager reads “1 2 3” | `visitwise.plans.list` | `{}` |  | ok (read), version 20.0 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","radius_miles":25,"date_from":"2026-12-19","date_to":"2026-12-31"}` | 25 results, page 1 of 3: prv-z780936, prv-z760786, prv-z787585, prv-z820137, prv-z740118, prv-z601676, prv-z462768, prv-z601708, prv-z601668, prv-z340286 | ok (read), version 20.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 2 | [02-results-page-2.png](02-results-page-2.png) | Results, page 2 of 3: the pager reads “1 2 3” | `visitwise.household.get` | `{}` |  | ok (read), version 20.0 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","radius_miles":25,"date_from":"2026-12-19","date_to":"2026-12-31","page":2}` | 25 results, page 2 of 3: prv-z601693, prv-z601686, prv-z492234, prv-z601672, prv-z823413, prv-z841674, prv-z803524, prv-z601671, prv-z142001, prv-z829825 | ok (read), version 20.0 |  |
| 3 | [03-results-page-3.png](03-results-page-3.png) | Results, page 3 of 3: the pager reads “1 2 3” | `visitwise.household.get` | `{}` |  | ok (read), version 20.0 |  |
|  |  |  | `visitwise.search` | `{"zip":"90034","radius_miles":25,"date_from":"2026-12-19","date_to":"2026-12-31","page":3}` | 25 results, page 3 of 3: prv-z12637, prv-z601687, prv-z601695, prv-z803516, prv-z860566 | ok (read), version 20.0 |  |

This seed lists at most 3 pages near home, so no gap mark can show here; a seed with five pages or more shows one.

This seed’s longest specialty page has 1 page(s), so no gap mark can show there.

No specialty page has a second page on this seed: its pager is not shown.
