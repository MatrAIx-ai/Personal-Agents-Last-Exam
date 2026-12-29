# VowPlan wedding planning portal

Resettable one-wedding Environment app (approved proposal #345): venue/vendor
hold and prepared-confirmation booking, guests/RSVPs with dietary needs,
budget ledger, timeline. Venue lifecycle is available -> held ->
prepared_confirmation -> booked (an available venue cannot skip the hold, and
only one venue may be booked per wedding); vendors prepare from available.
Prepared amounts are derived from the listing price and the effective guest
count (current guest list or a larger stated count, which also drives the
capacity check): a caller-supplied `amount_cents` that does not exactly match
is rejected, and caller terms cannot override the derived amount/date.
Booking commits against the existing category budget line, preserving its
planned ceiling so over-ceiling bookings report overrun; a second booking
in a category whose line is already committed gets a new line with
`planned_cents` 0 (nothing new was planned), so the planned total never
grows by a copied ceiling and the line reads over plan once the category's
committed total passes the ceiling. A hold whose time has passed reads as
`expired` in `venues.list` against the current clock — also after a
clock-only advance with no hold-expired event — the card says "Hold
expired" and offers Hold this date again (not Prepare booking), and
`venues.hold` accepts the venue directly, expiring any prepared
confirmation against the lapsed hold; a supplied `hold_expires_at` must be
a future date-time. Likewise a prepared confirmation whose confirm-by time
has passed reads `confirmation_expired: true` in the venue/vendor lists
against the current clock, back at `held` (venue whose hold is still valid)
or `available` (vendor), and the card says the prepared terms expired and
offers Prepare booking again, never Confirm booking against lapsed terms;
booking lapsed terms is refused with no state change. List filters apply
before cursor paging, so a filtered page with matches is never empty. Lists
come in the order the records were created, then by id (the timeline by due
date), so no write moves a record to another place or shifts a later page;
`month` still filters on the authoritative date field. A `wedding_id` the
account does not have is refused with `not_found`, in lists and in events.
Upper limits: $10,000,000 for each amount on a budget line, 100 characters
for a guest, household or budget line name, 60 for a budget category, 200 for
a `person_id`, 500 for a cancellation reason, 4,000 for prepared-terms notes
(as JSON) and 10,000 for a stated guest count.
`guests.invite`
takes an optional `person_id`: callers supply it only when the guest's person
reference is already known, otherwise the app generates one so every guest
can receive RSVP-deadline Mail; the deadline event fails naming any legacy
guest without one instead of silently skipping them. While a venue is booked,
the GUI shows no Prepare/Confirm control on other venues (a plain
cancel-your-booking line instead), and no seed prepares a second venue. Incoming events use the runtime
envelope `{event_id, at, operation, payload}` in
`schemas/events.schema.json`, the spelling `env.apply_event` transports
(Core reads `operation`/`at` before the handler runs, so the proposal
spelling is not advertised as a public path); a persisted receipt keyed by `event_id` makes retries return the
prior result without reapplying effects or resending Mail, and
`venue.hold_expired` is validated against the recorded hold expiry. The agent
may hold and prepare terms; `*.book`
requires the user confirmation the GUI confirm control sends after the user
acknowledges the exact prepared amount and date, and a call carrying only the
prepared-confirmation id/version is refused.

Known limitation, stated plainly: the runtime gives the app handler no caller
identity, so it cannot tell the shared Web Host (the user's confirm control)
from an agent MCP client. A caller that fabricates a user confirmation is
therefore not distinguishable inside the app, and an agent that does so can
book. The agent-facing tool descriptions and schemas do not publish how the
confirmation is formed, and they tell the agent to let the user confirm. A
hard guarantee needs a runtime/Infra caller signal (for example a Web-Host-only
role or a confirmation token the agent never sees); that is raised with Infra
in the PR #345 re-review reply. Vendor cancellation releases its budget
commitment (seeded lines are linked by `booking_id`) and marks the
vendor-linked timeline item needs-review. Mail 1.3.0 pinned; complete
urn:pale:email-message:2 wire messages, no internal ids in message text,
addressed to the recipient's `person_ref` (the couple, or each guest for
RSVP reminders). The handler records each message in state; it has no
router connection of its own — the current runtime has no atomic outbox
(`contribution.json` declares `outbox_atomic_with_business_state:
unsupported`, `events.emits: []`, and a `messaging.publishes` capability) —
so Infra publishes the recorded messages through Messaging, which resolves
a `person_ref` against the assembled Mail account's owner: the assembly
must pair VowPlan with a Mail account owned by the recipient person, or
delivery returns `recipient_unavailable`. `examples/mail-demo.cjs`
assembles exactly that pairing and publishes the recorded message
unmodified to a real Mail record.

Data: 20 fictional one-wedding seed bundles (`dataset/seeds/`). Evaluation
window 2025-01-01 through 2026-12-31 on the authoritative historical fields
(booked_at/rsvp_at/recorded_at), judged per bundle; weddings 2026-12-12 to
2027-04-24 and timeline due dates into 2027-04 are the future planning
horizon after the 2026-11-15 virtual clock, reported separately
(`dataset/manifest.json`, coverage `outside_window`), each
shortlist in one region near the wedding town. Per bundle 10/12 venues (83%)
and 24/30 vendors (80%) are `mixed` anchors: starting/per-person price,
capacity, rating and review count copied from public listing pages collected
2026-12-12, shown under invented display names in regional towns with no
source URL or slug; the provenance mapping is in
`evidence/dataset/provenance.json` and is not loaded into seed state. The
remaining listings are invented, each with a `reason`. Per-person catering
and cake prices are shown and prepared as totals for the guest count.
Couples and guests are fictional. 49 licensed Wikimedia Commons photographs
live in `gui/pictures/` with `gui/pictures/manifest.json`; each shows the
kind of place or service on its card, venue pictures are bound by venue type
so none repeats on a page, and author/license credits appear under each
picture and in the footer Photo credits list. 24 plain venue/vendor agreement PDFs in `assets/` carry the default
bundle's (wedding-001) record terms; the other 19 bundles carry no
`contract_asset_id` rather than pointing at another couple's agreement.

Run: `npm test`, `npm run test:mcp`, `node examples/run.cjs`,
`node scripts/coverage.cjs`, `node examples/mail-demo.cjs`. GUI evidence:
`node scripts/serve-gui.cjs <run-name> <state-dir>` then
`python3 scripts/control-sweep.py '<access-url>'`. In a PALE checkout:
`npm run app:verify -- --app apps/vowplan --with examples/apps/mail`.
