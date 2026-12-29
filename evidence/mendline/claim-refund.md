# Workshop decisions and refund settlement

CloudLab ran [two fresh households](claim-refund.json) on Node 22.14.0
with the Mendline and runtime code at 41777628. Run the following from
the repository root with the usual repository dependencies installed.

```sh
node evidence/mendline/claim-refund.cjs
```

The [driver](claim-refund.cjs) uses separate Agent and Infra clients.
The Agent requests replacement fabric with the old cuff returned. Infra
issues the workshop decision, records custody and settles money. The
service credit comes from a separate fixture. A successful claim does
not imply a refund.

| First step after delivery | Why closing the repair still failed | What permitted closure |
| --- | --- | --- |
| Confirm the returned cuff and close the claim | $25 credit still due | Settle the credit |
| Settle the $25 credit | Material claim still open | Confirm the cuff and close the current claim revision |

Both runs finish with one settled $65 invoice and one settled $25 refund.
Repeating the authorization and settlement leaves the visible ledger
unchanged. Each run checks six refusals against both business data and
the version. These cover closing a pending claim, authorizing before
payment, settling the wrong amount, premature delivery, closing an old
case revision and closing the job with one remaining obligation.

The initial setup used 09:19 for a 09:20 window and failed at delivery.
The replay retains that refusal and then delivers at the opening boundary.
These synthetic runs exercise public MCP calls. They do not assess the
browser layout or external media licences.
