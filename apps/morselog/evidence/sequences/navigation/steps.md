# Reload, back/forward and direct visits

Workflow `navigation`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-direct-dialog.png](01-direct-dialog.png) | Direct visit /diary/2026-11-16?add=food&q=apple | `—` |  |  |  |
| 2 | [02-reloaded-dialog.png](02-reloaded-dialog.png) | Reload: the same dialog and results | `—` |  |  |  |
| 3 | [03-direct-picker.png](03-direct-picker.png) | Direct visit /diary/2026-11-16?add=biometric&tab=all&q=glu, then reload: the picker on All measures, filtered to Blood Glucose | `—` |  |  |  |
| 4 | [04-back.png](04-back.png) | EDIT TARGETS, Minerals tab, then Back: the Nov 16 diary | `—` |  |  |  |
| 5 | [05-forward.png](05-forward.png) | Forward: Targets with the Minerals tab still selected | `—` |  |  |  |
| 6 | [06-direct-detail.png](06-direct-detail.png) | Direct visit /foods/custom/cf-0002 (Homemade Granola) | `—` |  |  |  |
| 7 | [07-unknown-recipe.png](07-unknown-recipe.png) | Direct visit /foods/recipes/rcp-9999: “Recipe not found”, with Back to Custom Recipes | `—` |  |  |  |
| 8 | [08-not-found.png](08-not-found.png) | Unknown address: Page not found, with a link to the diary | `—` |  |  |  |
