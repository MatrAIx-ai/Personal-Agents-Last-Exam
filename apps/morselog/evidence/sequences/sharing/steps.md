# Sharing with a professional

Workflow `sharing`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-start.webp](01-start.webp) | Rail: More, Sharing: Ana Rivera’s active share and her proposals | `—` |  |  |  |
| 2 | [02-invite-form.webp](02-invite-form.webp) | FIND A PROFESSIONAL: Dr. Grace Park may read the diary and blood pressure until Jan 31, 2027 | `—` |  |  |  |
| 3 | [03-invited.webp](03-invited.webp) | SEND INVITATION: the share is invited, and one Mail notice is written | `morselog.shares.invite` | share share-0004 v1 | committed, version 2.20, request_id ml-web-e53eb47c-78c2-4104-a6f1-d7a179cd8c75 | shares.list share-0004: invited; notices.outbound: 1 |
| 4 | [04-accepted.webp](04-accepted.webp) | She accepts (an Infra event): active. A second invitation to her is refused with grant_exists | `—` |  |  | shares.list: active |
| 5 | [05-preview.webp](05-preview.webp) | Preview: exactly what she can read, without the weight | `—` |  |  |  |
| 6 | [06-ended.webp](06-ended.webp) | End access: revoked, with its own notice | `morselog.shares.revoke` | share share-0004 v1 | committed, version 2.22, request_id ml-web-db3a1d54-56af-402e-a3bf-3093b3bf8119 | shares.list: revoked; notices.outbound: 2 |
| 7 | [07-proposal.webp](07-proposal.webp) | Ana’s potassium proposal has waited for a decision; Accept shows what changes and from when | `—` |  |  |  |
| 8 | [08-accepted-target.webp](08-accepted-target.webp) | ACCEPT TARGET: a target version set by the professional | `morselog.proposals.accept` | proposal prop-0003 | committed, version 2.23, request_id ml-web-8a595dad-be73-4ee4-85ce-76cefd7e075b | targets.get 2026-11-30: potassium minimum 4000 mg |
| 9 | [09-account.webp](09-account.webp) | Rail: More, Your Account | `—` |  |  |  |
