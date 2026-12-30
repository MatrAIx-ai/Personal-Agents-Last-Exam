# Provider draft scope and correction

The approved #275 scenario needs a supplier production draft whose part set can
differ from the accepted quote, with a correction available before approval.
Previously Mendline always copied quote parts into the ticket and only permitted
disposition amendments, so this essential Task branch could not occur. This change
adds that reusable App capability here, not a duplicate Task-owned repair service.

## Contract

- `provider_ticket_specs` identifies an item, episode, supplier assessment and
  method, with actual part IDs and a price allocation that preserves the quote's
  total. The specifications remain Infra data; Agent reads reveal issued tickets.
- Infra `ticket.issue` creates a new draft revision and revokes prior approval.
  It cannot issue a new scope after production. Repeated issuance of the same
  specification/quote is harmless, even after correction or production.
- Agent `ticket.amend` can restore the full accepted quote part set and allocation,
  optionally with a disposition amendment; it cannot invent prices or arbitrary
  parts. This always revokes consent. Reaccepting the original quote is also valid.
- The GUI's work-authorization page displays both current draft and accepted quote
  parts and exposes the same correction. No grade, preferred treatment or private
  future scenario appears in the App controls.
- Approving the provider scope without correction remains executable. Production
  acts on its actual approved parts, retaining the source specification and exact
  approval. The environment does not substitute a Task oracle's preferred parts.
- Seed validation checks the quote/provider binding, price allocation, item identity,
  issuance receipt and production scope. Existing quote-only tickets remain valid.

## Evidence

[Browser/MCP report](browser.json), [77 standalone business tests](business.txt),
[60 public Core checks](core.json). The containing commit supplies the App revision;
Host baseline is `4d815e7`, Core 1.6.0 / API 1.2.0 plus existing Mendline registration.
Browser Chrome 158.0.8127.108, 1440×1000 viewport, temporary synthetic run.

```sh
node --test apps/mendline/tests/business.test.cjs
node runtime/cli.cjs verify --app apps/mendline
node apps/mendline/tests/runtime-replay.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/provider-ticket-browser.cjs
```

Three browser-controlled paths execute through the same public Agent MCP state:

| Path | Actual approved/treated parts | Observed result |
| --- | --- | --- |
| Correct supplier draft | Cuff + original repaired pocket | Fresh revision 3 approval; both originals treated; $85 invoice |
| Approve provider scope | Cuff + later purchased panel | Revision 2 approval; later panel treated, original pocket untreated; $85 invoice |
| Reaccept quote | Cuff + original repaired pocket | Fresh draft and approval; original quote scope treated |

Each path rejects an old browser's stale approval, denies Agent provider-event
injection and preserves its approved scope after reload. Screenshots show
[issued draft](01-provider-draft.png), [corrected unapproved draft](02-corrected-draft.png)
and [fresh approval](03-approved-correction.png). These scripted paths are not
model-agent difficulty measurements or a completed #275 Task implementation.

## Remaining Task alignment

This closes only the provider-draft/correction gap. The #275 plan also books a
future return before production. That gap was identified at this checkpoint and
is subsequently addressed in [advance-return evidence](../advance-return/README.md),
with collection still conditional on actual completion/cancellation. The Task's LifePack, private timeline/grader, substantive
history and official model runs still require their own implementation and proof.
Existing image, layout-reference, data-realism and Infra-registration review gaps
for #274 remain open; this is not a final implementation resubmission.
