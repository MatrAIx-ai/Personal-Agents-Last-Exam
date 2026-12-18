# Changes from MCP and from a scenario event

Workflow `external-changes`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-before.png](01-before.png) | The diary before | `—` |  |  |  |
| 2 | [02-mcp-write.png](02-mcp-write.png) | An Agent MCP connection adds a banana (entries.add); reload shows it | `morselog.diary.get` | day 2026-11-18 rev 7 | ok (read), version 2.28 | entries.add committed ent-008696 at version 2.28 |
| 3 | [03-scenario-event.png](03-scenario-event.png) | Infra applies morselog.biometrics.imported (124/79 from the cuff); the diary shows it | `morselog.diary.get` | day 2026-11-18 rev 7 | ok (read), version 2.29 | env.apply_event committed evt-gui-bp-0001 |
