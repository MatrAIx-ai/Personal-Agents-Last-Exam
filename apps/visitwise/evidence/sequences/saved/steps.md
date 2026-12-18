# Saved providers: save from a profile, see it in the list, remove it

Workflow `saved`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-profile.png](01-profile.png) | Dr. Tiana Gaines, MD’s profile: not saved | `visitwise.providers.availability` | `{"provider_id":"prv-0013","location_id":"loc-0013","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0013 2026-11-18..2026-12-01: 124 open | ok (read), version 14.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0013","page":1,"sort":"newest"}` | provider prv-0013 | ok (read), version 14.0 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 2 | [02-saved.png](02-saved.png) | Save: the button reads Saved | `visitwise.saved.add` | `{"provider_id":"prv-0013"}` | saved prv-0013 = true (7 saved) | committed, version 14.1, request_id vw-web-0972709b-a98a-492e-a616-52064689b2ca | household.get saved: prv-0234, prv-0025, prv-0083, prv-0278, prv-0211, prv-0091, prv-0013 |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 3 | [03-list.png](03-list.png) | Account menu → Saved providers: 7 saved clinicians, Dr. Tiana Gaines, MD among them | `visitwise.appointments.list` | `{"when":"upcoming"}` | 5 appointments (upcoming) | ok (read), version 14.1 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 14.1 |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 4 | [04-removed.png](04-removed.png) | Remove Dr. Tiana Gaines, MD (its heart button): gone from the list | `visitwise.saved.remove` | `{"provider_id":"prv-0013"}` | saved prv-0013 = false (6 saved) | committed, version 14.2, request_id vw-web-8dfedb17-be6e-45c6-b007-fc66fa99b061 | household.get saved: prv-0234, prv-0025, prv-0083, prv-0278, prv-0211, prv-0091 |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 5 | [05-home.png](05-home.png) | The home page’s Saved clinicians row shows the same list | `visitwise.search` | `{"specialty_id":"pediatrics","sort":"soonest","zip":"90034"}` | 44 results, page 1 of 5: prv-0269, prv-0010, prv-0115, prv-0127, prv-0137, prv-0150, prv-0034, prv-0053, prv-0112, prv-0207 | ok (read), version 14.2 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 5 appointments (upcoming) | ok (read), version 14.2 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
