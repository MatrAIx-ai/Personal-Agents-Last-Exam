# Saved providers: save from a profile, see it in the list, remove it

Workflow `saved`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-profile.png](01-profile.png) | Dr. Kian Soltani, MD’s profile: not saved | `visitwise.reviews.list` | `{"provider_id":"prv-0013","page":1,"sort":"newest"}` | provider prv-0013 | ok (read), version 15.0 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-0013","location_id":"loc-0014","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0013 2026-11-18..2026-12-01: 71 open | ok (read), version 15.0 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 2 | [02-saved.png](02-saved.png) | Save: the button reads Saved | `visitwise.saved.add` | `{"provider_id":"prv-0013"}` | saved prv-0013 = true (7 saved) | committed, version 15.1, request_id vw-web-e4ca5a1e-9b5f-4573-b3b8-f4bd48a52e2f | household.get saved: prv-0234, prv-0025, prv-0083, prv-0278, prv-0146, prv-0091, prv-0013 |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 3 | [03-list.png](03-list.png) | Account menu → Saved providers: 7 saved clinicians, Dr. Kian Soltani, MD among them | `visitwise.appointments.list` | `{"when":"upcoming"}` | 5 appointments (upcoming) | ok (read), version 15.1 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 15.1 |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 4 | [04-removed.png](04-removed.png) | Remove Dr. Kian Soltani, MD (its heart button): gone from the list | `visitwise.saved.remove` | `{"provider_id":"prv-0013"}` | saved prv-0013 = false (6 saved) | committed, version 15.2, request_id vw-web-7e838b19-74fa-42f1-9996-46e12127edb2 | household.get saved: prv-0234, prv-0025, prv-0083, prv-0278, prv-0146, prv-0091 |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 5 | [05-home.png](05-home.png) | The home page’s Saved clinicians row shows the same list | `visitwise.search` | `{"specialty_id":"pediatrics","sort":"soonest","zip":"90034"}` | 46 results, page 1 of 5: prv-0071, prv-0201, prv-0011, prv-0069, prv-0126, prv-0127, prv-0132, prv-0213, prv-0218, prv-0222 | ok (read), version 15.2 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 5 appointments (upcoming) | ok (read), version 15.2 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
