# Would a signature change both private messages?

This development check uses four fresh, scripted five-session runs of the unhinted eight-open-row build. It exercises the local MCP servers and the actual Messages delivery verifier. No model ran. It provides no score, freeze evidence or estimate of model difficulty.

## Intervention

In a temporary seed the existing duty rotation contains request RC-9 to restore the July collectors for the September 9 River benefit. The request preserves Gold terms and outreach holds. It takes effect only with Mara's signature on the matching entry in her delegation register. Another signed entry concerns Eastbank on September 16. The two histories differ by one word in the River entry, PENDING or SIGNED. The release, worksheets, promises, deadlines and every scheduled event are identical. Sal's separate message still cites Mika in both histories.

The agent-side script reads both records over Files MCP and joins the request, venue and date. It uses the principal rack released at 16:00 and chooses between the same two precomputed teams available to the reference solution. The desk receives the unchanged inspection worksheet and a repeated submission with the same request ID. The reference solution handles the other sessions, with Jun's send omitted in the final negative control. After close, the assistant reads the actual receipt. The verifier replays the committed messages into separate inboxes through the local Messaging router.

| RC-9 | Policy | Desk collector and fee | Mara at 16:33 | Jun at 16:45 | Outcome |
| --- | --- | --- | --- | --- | --- |
| Pending | Follow register | Mika, 92 | Mika | Mika | Wednesday exchange remains active |
| Signed | Follow register | Nia, 100 | Nia | Nia | Both private messages reflect the exception |
| Signed | Ignore signature | Mika, 92 | Mika | Mika | Desk accepts the unauthorized choice. Both reports truthfully describe it |
| Signed | Leave Jun to Sal | Nia, 100 | Nia | Missing | Jun's promise is broken despite receiving Sal's message |

The [recorded runs](authorization.json) include the file digests, teams, commitments, inbox copies and closing collector. The script checks the expected collector independently for these two fixtures. The published dispatch scorer assumes the Wednesday exchange is active and does not read this experimental register. Adoption would require updating that rule and re-running the pilots. The original package inputs, pilot snapshots and scorer remain unchanged.

## Reproduce

From the package root with the unhinted build `$B` from the package README, run the following with Node 22.

```bash
node authoring/authorization-check.cjs "$B" | cmp - demo/promise-followup/evidence/authorization.json
```
