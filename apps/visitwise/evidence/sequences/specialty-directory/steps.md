# The specialty directory: 72 specialties

Workflow `specialty-directory`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-directory.png](01-directory.png) | /specialties: 72 specialties in 4 columns | `—` |  |  |  |  |
| 2 | [02-open-acupuncturists.png](02-open-acupuncturists.png) | Open Acupuncturists (0): 0 Acupuncturists you can book in Los Angeles County (dev seed) | `visitwise.specialties.get` | `{"specialty_id":"acupuncturists"}` | specialty acupuncturists | ok (read), version 18.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"acupuncturists","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 0 results, page 1 of 1 | ok (read), version 18.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 3 | [03-open-obgyns.png](03-open-obgyns.png) | Open OB-GYNs (0): 0 OB-GYNs you can book in Los Angeles County (dev seed) | `visitwise.specialties.get` | `{"specialty_id":"obgyns"}` | specialty obgyns | ok (read), version 18.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"obgyns","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 0 results, page 1 of 1 | ok (read), version 18.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 4 | [04-open-x-ray-facilities.png](04-open-x-ray-facilities.png) | Open X-Ray Facilities (0): 0 X-Ray Facilities you can book in Los Angeles County (dev seed) | `visitwise.specialties.get` | `{"specialty_id":"x-ray-facilities"}` | specialty x-ray-facilities | ok (read), version 18.0 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"x-ray-facilities","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 0 results, page 1 of 1 | ok (read), version 18.0 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
