# FoilDesk Web GUI

Audience: **User and Agent CUA business interface** (`audience: ["user", "agent"]` in [`contribution/gui.json`](../contribution/gui.json)).

## Host and state boundary

Launch with the shared public PALE Web Host:

```sh
node runtime/web/server.cjs --app foildesk --registry apps/foildesk/registry.json --run foia-demo --profile sandbox
```

Open the printed `#access=...` URL in a browser. The GUI connects exclusively through the Web Host's `/session`, `/api/tools`, and `/api/call` endpoints over the fixed Agent stdio MCP session (`service.cjs --role agent`), reading and writing the exact same App state store as direct MCP tool calls. No reviewer/admin console, snapshot viewer, seed loader, clock control, or event injector is exposed in the GUI or accessible to browser sessions.

## Dedicated routes

1. `#/` — FOIA.gov-style portal overview, search launcher, statutory 5 U.S.C. § 552 quick reference, and requester case summary.
2. `#/agencies` — Decentralized federal agency & component directory, parent-agency & direct-filing filters, routing drawer, fee schedules, and track medians (`foildesk.agencies.search`, `foildesk.agency.get`).
3. `#/requests/new` — Statutory FOIA request drafting & submission wizard with waiver/credential file attachment and embargo controls (`foildesk.request.draft_create`, `foildesk.request.draft_update`, `foildesk.request.attachment_add`, `foildesk.request.submit`).
4. `#/requests` — Requester FOIA filing ledger with status tabs, live statutory clock pills, fee ceiling indicators, and search (`foildesk.requests.list`).
5. `#/requests/:id` — Case correspondence thread, tolled-clock resolution forms (`clarify`, `fee_decide`, `narrow_scope`), embargo controls (`embargo_update`), withdrawal (`withdraw`), rolling release batch & statutory exemption viewer (`release.asset_get`), and appeal launcher (`foildesk.request.get`).
6. `#/reading-room` and `#/reading-room/:item_id` — Electronic Reading Room search and verified disclosure viewer merging real public-domain federal reading-room disclosures with unembargoed account releases (`foildesk.reading_room.search`, `foildesk.release.asset_get`).
7. `#/appeals` and `#/appeals/:appeal_id` — Administrative appeals index, constructive-denial & post-determination appeal filing form, and appeal ruling thread (`foildesk.appeals.list`, `foildesk.appeal.get`, `foildesk.appeal.submit`).
8. `#/data` — Quarterly & annual FOIA processing, backlog, fee-waiver, and statutory exemption explorer (`foildesk.stats.query`).

## Out-of-scope UI

Agency-officer back-office adjudication screens, external payment-card checkout, raster OCR, and federal district court litigation dockets are outside v1 scope.
