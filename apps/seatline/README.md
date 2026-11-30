# Seatline — first runnable ticketing environment

Approved upstream #45, M1. Original Ticketmaster-inspired pages; synthetic shows, tickets, recipient decisions and USD payments. The approved proposal is unchanged. No real ticket, barcode, payment or live ticketing account is used.

Node 18+, public PALE runtime 1.6.0 / Core API 1.2.0. From this public checkout:

```sh
node apps/seatline/examples/serve-demo.cjs
node --test apps/seatline/tests/*.test.cjs
node runtime/cli.cjs verify --app apps/seatline --output .artifacts/seatline-public.json
node apps/seatline/examples/run-connected.cjs
node apps/seatline/tests/browser.cjs
```

Open the printed access link, default port 8793. The package owns its GUI and business handlers. The public Web Host bridges its Agent-only MCP interface; Core owns persistence, versions, retries, clock, locks and App-local seed/reset. The optional App stylesheet Host extension and the new show-parent resource registration require Infra review.

M1 provides a 40-seat original PNG map, two fictional shows, strict seat holds and exact checkout previews, synthetic charges, delayed credential release, ticket ownership/credential history, transfer/cancel/return workflows, recipient decisions by exact ID or eligible business-key matching, organizer changes, partial/whole-order refund policies, separate requested/approved/processing/paid states and a stable Mail publisher. Admission events identify a known person/show/seat and that person's latest issued credential, including invalid old credentials for negative checks.

The development demo runs a separate trusted deterministic actor. It accepts Alex's valid invitations (including separately authorized return decisions), releases due tickets and progresses eligible synthetic refunds at the current virtual time. It uses public Infra MCP, never advances time or grants user authority, and exposes no management controls to the browser. Jo's invitations remain pending for cancellation/expiry experiments. Task authors supply their own recipient decisions and times; there is no LLM simulator or global scheduler here.

M1 fixture scope is a small smoke scene, not the full evaluation corpus. Remaining M2/M3: three full scenes/six shows, the remaining venue map and third recipient, complete scenario/event variants, full-window evaluation-data scope and coverage reports agreed with the reviewer, independent reproduction, human provenance/workflow review, and any agreed model trials. Calendar integration is exercised separately through public tools where documented; optional Contacts/Finance are not claimed as delivered. Source screenshots and ordered implementation evidence are indexed in `docs/validation/seatline-first-runnable/README.md` in the candidate checkout. Automated checks do not grant acceptance.

Original code MIT; original synthetic records/maps CC0-1.0. Shared public launcher/contracts and presentation helpers retain repository MIT. Product workflow references: [Ticket Transfer](https://help.ticketmaster.com/hc/en-us/articles/9786975926673-How-does-Ticket-Transfer-work) and [rescheduled events](https://help.ticketmaster.com/hc/en-us/articles/9784889055889-What-happens-if-my-event-is-rescheduled-or-moved). Seatline does not claim identical Ticketmaster policies or branding. Original maps use one topology shared by PNG coordinates, GUI seat controls and MCP observations.
