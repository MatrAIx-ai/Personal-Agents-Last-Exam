# Sharing with a professional

Workflow `sharing`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-start.png](01-start.png) | Rail: More, Sharing: Ana Rivera’s active share and her proposals | `—` |  |  |  |
| 2 | [02-invite-form.png](02-invite-form.png) | INVITE A PROFESSIONAL: Dr. Grace Park may read the diary and blood pressure until Jan 31, 2027 | `—` |  |  |  |
| 3 | [03-invited.png](03-invited.png) | SEND INVITATION: the share is invited, and one Mail notice is written | `morselog.shares.invite` | share share-0004 v1 | committed, version 2.1, request_id ml-web-7f6629e8-a8b9-416e-9b1b-af73f2f5fa01 | shares.list share-0004: invited; notices.outbound: 1 |
| 4 | [04-accepted.png](04-accepted.png) | She accepts (an Infra event): active. A second invitation to her is refused with grant_exists | `—` |  |  | shares.list: active |
| 5 | [05-preview.png](05-preview.png) | Preview: exactly what she can read, without the weight | `—` |  |  |  |
| 6 | [06-ended.png](06-ended.png) | End access: revoked, with its own notice | `morselog.shares.revoke` | share share-0004 v1 | committed, version 2.3, request_id ml-web-f6ec5e2e-691b-4cf6-b2c0-117f092b39b9 | shares.list: revoked; notices.outbound: 2 |
| 7 | [07-proposal.png](07-proposal.png) | Ana’s potassium proposal has waited for a decision; Accept shows what changes and from when | `—` |  |  |  |
| 8 | [08-accepted-target.png](08-accepted-target.png) | ACCEPT TARGET: a target version set by the professional | `morselog.proposals.accept` | proposal prop-0003 | committed, version 2.4, request_id ml-web-9b054519-8f2e-4c27-a00d-46fa3fd9ff10 | targets.get 2026-11-30: potassium minimum 4000 mg |
| 9 | [09-account.png](09-account.png) | Rail: More, Your Account | `—` |  |  |  |
