# PawStay first runnable version: business contract

Scope baseline: PR #250, approved commit `2e8678e52e00e6aa83ee8c5a6b1d5e37885ea9d2`, @Jasonya’s approval and delivery notes dated 2026-11-30 UTC. The approved proposal is unchanged. This document supplies implementation decisions and payload shapes for review.

## Revised scope · December 17

The [scope confirmation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7826504080) adds an owner booking fee of 11% capped at USD 50, sitter-specific cancellation terms and permission-based use of anonymized public sitter facts. Public observations and any filled data are labelled separately. The household’s bookings, activity and care instructions remain private synthetic scenarios. All eleven JPEG files are original illustrations.

## December 22 revision

[Agreement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7971664511) covers multiple cities and three reputation summaries. The simulation has 60 profiles. Real public listings remain pending. Provider search accepts optional exact-match `city`, `area`, `zip`, `price_band` and `cancellation_days` parameters. The guest can filter and save a shortlist in memory until reload. Saved hearts have no booking effect. Rating, review count and repeat clients describe test cases. The dated inventory and household records remain simulated. No map or review text is delivered.

## Household surface and modes

| Agent operation | Mode | Outcome |
| --- | --- | --- |
| `pawstay.overview` | GUI + MCP | Household profiles, offers, reservations, care status, notices, costs and virtual clock |
| `pawstay.provider_search` | GUI + MCP | Date/pet capability matching, remaining places, reasons and total cost |
| `pawstay.stay_get` | GUI + MCP | Reservation, accepted and latest proposed care revisions, care responses, activity and charges |
| `pawstay.activity_list` | GUI + MCP | Actual history through the current virtual time; inclusive optional `from` / `to` timestamp filters and `source` filter |
| `pawstay.coverage` | GUI + MCP | Per-pet reserved/actual intervals, gaps, overlapping reservations and scenario-supplied handovers |
| `pawstay.preview` | GUI + MCP | Read-only action preview with target, instructions, dates, costs and warnings |
| `pawstay.commit` | GUI + MCP | One explicitly confirmed household action and domain receipt, inside Core’s versioned commit |

`commit` accepts one of `profile_update`, `booking_request`, `confirm_offer`, `decline_offer`, `withdraw_request`, `publish_care`, `extension_request`, or `cancel_booking`. `tools.json` gives the exact discriminated argument shapes. It requires `confirmed: true`, the `preview_token`, `request_id`, and the observed `expected_version`. Core supplies the final status/version and persistent retry receipt. The browser retains its original editor version, including across preview and confirmation; it never silently refreshes a stale edit. Abandoned previews have no business effect.

The scenario sample policy allows reads; sandbox also allows household commits. Provider acceptance, notes and arrivals are never actions inside this commit tool. Unknown actions and extra argument fields fail validation. Ownership and cross-record links are checked against the bound household on every load and transition. No other household’s individual bookings are exposed; `usage` holds aggregate occupied places only.

## M1 decisions implemented for review

- City and counting timezone: **Cedar Bay, Juniper Falls and Maple Sound, Etc/UTC**. UTC anchors and local charging dates coincide. All three cities and ZIPs are fictional.
- Intervals are half-open `[start_at, end_at)`. New stays begin/end at 12:00 UTC and contain a whole number of nights. One dog consumes one place. Adjacent intervals do not overlap. Availability spans 59 nights on the default seed and fourteen in the early scenarios; the seed can replace its range and aggregates.
- Prices are integer USD cents, charged per dog per overnight night, no synthetic tax. Provider nightly prices are 4200–7400 cents in the fixture. The full offered amount is charged only on explicit confirmation; requests cost nothing.
- Offers are trusted provider decisions for the exact requested pets, dates and immutable care revision references. `expires_at` must be after the decision, within 1440 minutes, and no later than arrival. Effective offers hold inventory. Both offer creation and confirmation check capacity; confirmation excludes its own hold and rechecks compatibility inside Core’s lock/version transaction.
- Core serializes writers. Last-place contention is resolved by authoritative holds/commits, never by search observations. Successful identical retries replay the original result; changed request/event ID reuse fails. Unanswered requests, expired offers and provider rejections create no reservation or charge.
- Capability matching compares exercise minutes, maximum alone time and structured separation. `separate_room` requires that facility. `no_other_dogs` rejects providers with resident dogs or other-household guests. Missing information is not silently filled. Feeding text is explicitly included in the accepted revision; its physical execution remains a provider assertion.
- Saving a profile leaves accepted booking instructions intact. Each proposed revision records the current profile fingerprint: later profile changes flag active stays as **care unresolved** until revised stay instructions are published and acknowledged. A stay-specific instruction may intentionally differ from the profile; its fingerprint records which profile requirements were reviewed when publishing. Publishing creates another immutable, numbered booking/dog revision. A provider response must name that exact revision. Accepting a superseded proposal does not accept the newest proposal and cannot regress the current accepted revision. A newer rejection/pending proposal or changed incompatible capability also keeps **care unresolved** visible beside reservation status.
- Extension requests add only `[old_end, new_end)` and preserve the original stay until provider offer plus household confirmation. Confirming an outdated extension fails. A pending/rejected extension never changes dates. New replacement reservations are separate paid commitments; overlap warnings remain visible, and no automatic swap/cancellation occurs.
- Owner cancellation requires a confirmed stay before its start and before any actual check-in. The [owner fee](https://support.rover.com/hc/en-us/articles/205385304) is 11% rounded to cents and capped at $50 across the entire stay including extensions. The cap follows [the reviewer’s observation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7787302408). The [sitter policy](https://support.rover.com/hc/en-us/articles/360021397072) is fixed on the offer and reservation. Cancellation through local noon 0, 1, 3 or 7 days before arrival returns the full amount. Later cancellation retains 50% of care for up to the first seven nights (rounded to cents), refunds all later nights and retains the booking fee. The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7854555123) supported this interpretation of the help pages. Earlier fee-free bookings without a policy use same-day terms. Preview exposes fee, refund and resulting gaps. In-progress service cannot be ended by a household action.
- Provider cancellation names `affected_from` and releases reserved coverage from that instant. It refunds the full booking fee plus the proportional unserved care amount, rounded down to cents. It never fabricates checkout; an already arrived pet still has an open physical service record until a provider departure/handover event.
- Check-in is valid only inside a confirmed stay. Each booked dog has at most one arrival/departure pair. Checkout may occur after scheduled end; an arrived dog without a departure continues occupying a place once the planned end has passed. Only departure of every dog completes a confirmed booking. Physical handover requires a supplied event naming both actual providers/stays, then closes/opens the same dog’s service records atomically. Adjacent bookings alone never prove a handover.

## Incoming provider events

Infra invokes `env.apply_event` with `expected_version` and an envelope `{event_id, at, operation, payload}`. All eight operations are declared in `schemas/events.schema.json`, covering the seven approved event families. `at` is the occurrence time. Core rejects time travel and supplies the event time to the handler. All payloads reject unknown fields.

| Operation | Payload fields | Validation / effect |
| --- | --- | --- |
| `pawstay.provider_decision` | `request_id`, `provider_id`, `decision: offered/rejected`, `reason`; additionally `offer_id`, `expires_at` when offered | Only the selected provider and an unanswered request. Offered terms are copied from the request, using current published pricing; creates a finite inventory hold. Rejection preserves existing stays. |
| `pawstay.care_response` | `provider_id`, `booking_id`, `pet_id`, `care_revision_id`, `decision: accepted/rejected`, `reason` | Booked provider, exact dog/stay/revision; one response to a published revision; acceptance rechecks capabilities. |
| `pawstay.provider_cancel` | `provider_id`, `booking_id`, `affected_from`, `reason` | Active reservation, affected instant at/after event/start and before end; exposes gap and refund. |
| `pawstay.provider_update` | `provider_id`, complete `capabilities`; optional replacement `usage` array | Replaces provider capability facts and optionally that provider’s aggregate inventory. Existing history/reservations remain visible; incompatible care is flagged. Each usage row: `{id, provider_id, start_at, end_at, places}`. |
| `pawstay.check_in` | `provider_id`, `booking_id`, `pet_id` | Records actual arrival; rejects wrong provider, outside-window, duplicate or another still-open placement. |
| `pawstay.handover` | `pet_id`, `from_booking_id`, `to_booking_id`, `from_provider_id`, `to_provider_id` | Different actual providers; valid source arrival and destination reservation; one atomic departure/arrival pair with the supplied event ID. |
| `pawstay.care_update` | `provider_id`, `booking_id`, `pet_id`, `note` | Requires prior arrival and no departure; writes a clearly labelled provider assertion to activity/notices. |
| `pawstay.checkout` | `provider_id`, `booking_id`, `pet_id` | Requires prior arrival, no earlier checkout, and time at/after arrival. Completion is per all booked pets. |

```json
{"event_id":"cancel-provider-02","at":"2026-01-02T12:00:00Z","operation":"pawstay.provider_cancel","payload":{"provider_id":"provider-02","booking_id":"stay-1","affected_from":"2026-01-04T12:00:00Z","reason":"Provider unavailable for the remaining interval."}}
```

```json
{"event_id":"actual-handover-1","at":"2026-01-06T12:00:00Z","operation":"pawstay.handover","payload":{"pet_id":"pet-01","from_booking_id":"stay-1","to_booking_id":"replacement-stay","from_provider_id":"provider-02","to_provider_id":"provider-06"}}
```

The second example requires a confirmed replacement plus a prior source check-in; it is a payload illustration, not a claim that `replacement-stay` exists in the minimal seed. `examples/scenario.json` is an immediately runnable, state-changing provider capability event.

## Clock, effects and reset

Infra owns `env.advance_time`; household callers cannot change time or submit events. Offer availability/status is derived at `ctx.virtual_now`. Advancing the clock or reading causes no business mutation. A successful business commit or valid event first materializes expired offers/hold releases/notices, then applies the validated transition, all inside the same Core transaction. A failed operation rolls the entire working copy back. Activity `sequence` preserves order among actions at the same virtual instant; it is not wall-clock history. Scenario authors order simultaneous events explicitly.

`reset_scope: app_instance`. Core reset restores the selected run’s loaded seed, resources and initial virtual time, increments its epoch and clears its receipts/audit. It touches no other App or run. `tests/integration.cjs` compares another Notes instance and another PawStay run before/after reset and replays the same business receipt. Snapshot is Infra inspection; no arbitrary snapshot restoration is promised. There is no second persistence/transaction/clock service in PawStay.

## Historical data

`fixtures/dataset.json` is the delivered full evaluation dataset. Its 46 completed stays, care revisions, charges and 331 activity records cover every month from **2025-01-01 through 2026-12-31**, inclusive. All records are deterministic synthetic facts of an invented service. Future-dated synthetic records are not described as observations of the real future. The [data report](../evidence/data/record-kinds.md) distinguishes the missing public directory from the private simulation. The [November public price observations](../evidence/dec03-review.md) provide market context only.

`scripts/dataset.cjs` generates the data and report deterministically; `--check` compares actual delivered bytes. Counted source partitions are the activity ledger’s `household`, `provider`, and `system` values. Its authoritative timestamp is `at`; related `bookings.created_at`, `care_revisions.created_at` and `charges.at` are reported but excluded from date counts to avoid double counting the same interactions. Provider/pet catalogs and planned availability/service dates are excluded. Report uses Etc/UTC, global date deduplication, monthly/per-source distribution, invalid/out-of-window counts, missing dates and the actual dataset SHA-256.

The default registry loads the full seed at `2027-01-01T00:00:00Z` for full-history inspection. The six January 2026 snapshots contain only history strictly before their `virtual_now`. The early Task timeline begins 2026-01-01. Use the snapshot clock when importing each early fixture. `tests/integration.cjs` demonstrates real `env.load_seed` plus complete Agent retrieval and endpoint checks. Task authors must apply their own first-session cutoff when selecting later snapshots; the full dataset is not itself pre-session Task history.

## Boundaries and remaining review

No veterinary clearance, medication, insurance, real payments, general inbox/calendar, home access, external provider data or arbitrary integrations. The shared Web Host serves the App stylesheet through `web.style` and eleven locally generated JPEGs through `web.root`. The Core asset catalog is empty. PawStay uses a dedicated sitter route with a two-month calendar, synthetic holds, explicit care revisions and provider-recorded service. See the [layout record](../evidence/layout/README.md) for reference availability and the [evidence index](../evidence/README.md) for image provenance.
