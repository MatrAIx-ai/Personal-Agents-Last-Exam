# The same pages in New York, Chicago and Phoenix, each in its own time zone

Workflow `other-cities`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-nyc.webp](01-nyc.webp) | New York City, NY: Dr. Laura Kelley, MD booked for 9:00 AM ET | `—` |  |  |  | appointments.get appt-0078: 2026-12-21T09:00:00-05:00 ET |
| 2 | [02-chicago.webp](02-chicago.webp) | Chicago, IL: Dr. Spencer Brown, MD booked for 9:00 AM CT | `—` |  |  |  | appointments.get appt-0079: 2026-12-21T09:00:00-06:00 CT |
| 3 | [03-phoenix.webp](03-phoenix.webp) | Phoenix, AZ: Dr. Zackary Kosisky, OD booked for 10:00 AM MST | `—` |  |  |  | appointments.get appt-0080: 2026-12-22T10:00:00-07:00 MST |
