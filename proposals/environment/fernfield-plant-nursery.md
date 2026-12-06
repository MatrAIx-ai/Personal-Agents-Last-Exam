# Environment Track proposal

## 1. App or website

**Name:** Fern & Field plant nursery and garden centre

**Primary domain (required):** Shopping & groceries

**Secondary domain(s) (optional):** Home & utilities

Fern & Field is a fictional, resettable plant nursery and garden centre: find plants by light, water and hardiness, reserve stock at a store, order for pickup or delivery, book a workshop, and claim under a plant guarantee. Stores, stock, people and payments are fictional.

**Reference product (one only):** Armstrong Garden Centers. Verified public pages on 2026-12-06: [home](https://www.armstronggarden.com/) and [classes and events](https://shop.armstronggarden.com/pages/classes). These ground the store finder, plant catalogue and workshop list. Sign-in-gated reference workflows are N/A for screenshot pairs: account orders, saved garden, loyalty balance and guarantee claim each use the public catalogue/classes page as the pair source and mark the account screen N/A (sign-in).

**Duplicate check (2026-12-06):** Searches for "nursery", "garden centre" and "garden center" found no plant-nursery proposal. Nearest work: [Marketly #311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311), a general marketplace without living-stock, seasonality or plant guarantees; [HarvestShare #358](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/358), a CSA farm share rather than retail nursery stock; and [SimmerClass #456](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/456), cooking classes rather than garden workshops with stock reservation.

## 2. What you plan to build

One state store serves GUI and MCP tools alike. Entities: Person, Store, Plant, StockLot, Reservation, Order, Workshop, Booking, GuaranteeClaim and Notification. Every mutation takes an idempotency key; a retry returns the first outcome, and key reuse with different contents is rejected.

| Workflow | Success transition | Error / missing-data transition | Modify / cancel |
|---|---|---|---|
| Plant finder and reservation | `browsing -> reserved` when store stock covers the quantity | Missing light/hardiness data is shown as unknown, never guessed; insufficient stock offers another store | Change quantity or store; cancel releases stock |
| Pickup/delivery order | `cart -> ordered -> ready -> collected` | Expired reservation, missing address or unavailable substitution stops checkout with the exact gap | Change pickup window; cancel before picking starts, with stock returned |
| Workshop booking | `listed -> booked -> attended` | Full workshop waitlists; missing accessibility need is asked, not assumed | Move to another date; cancel frees the seat |
| Plant guarantee | `purchased -> claim_open -> replaced_or_credited` inside the guarantee window | Missing receipt/lot or out-of-window plant is refused with the missing evidence named | Add photos/notes; withdraw a claim without deleting the order |

Seeded accounts:

- Rosa Alvarez (`person_id: person_rosa_alvarez`) has a shaded balcony: filter by light, reserve two plants, and reject an unsuitable substitution.
- Ben Okafor (`person_id: person_ben_okafor`) is planting a front garden: compare hardiness, book a workshop, and move pickup after a stock delay.
- Ingrid Holm (`person_id: person_ingrid_holm`) bought a tree last spring: file a guarantee claim with lot evidence and choose replacement over credit.

**GUI evidence plan:** Ordered screenshot pairs for each workflow from the verified public Armstrong pages, account screens marked N/A (sign-in) as above, then the Fern & Field result state. A control sweep exercises search filters, stock badges, cart, booking and claim forms, including empty, unknown-data and error states, verifying one-store consistency between GUI and tools.

**Assets:** Real photographs only; source, licence and access date recorded per asset.

| Asset | Use | Source | Licence | Accessed |
|---|---|---|---|---|
| Room of potted plants | Catalogue hero | https://unsplash.com/photos/a-room-filled-with-lots-of-potted-plants-rjmYmwDF67E | Unsplash License | 2026-12-06 |
| Plants on a shelf | Plant cards | https://unsplash.com/photos/a-bunch-of-plants-that-are-on-a-shelf-BjvKS274fk8 | Unsplash License | 2026-12-06 |
| Flowers outside a shop entrance | Store page | https://unsplash.com/photos/colorful-flowers-displayed-outside-a-charming-shop-entrance-PMqwvyNjvOA | Unsplash License | 2026-12-06 |
| Icons and type | Navigation and text | Original inline SVG icons; system font stack | MIT (project code); no third-party font files | 2026-12-06 |

**Dataset:** Dated stock, order and workshop records span 2025-01-01 through 2026-12-31, loaded through public Core APIs (Core API 1.2.0) from versioned `dataset.json`, with a month-by-month report by provenance and named gaps. Real anchor `[real anchor]`: Armstrong's public home page counted on 2026-12-06 for the November 2026 anchor window states 27 retail nurseries. Synthetic completion `[synthetic]`: 6 fictional stores, 412 plant lines in November 2026, and monthly orders varying seasonally and irregularly (for example 203-918, spring peak, winter trough). Counts are not a fixed ratio of 27 and are not identical monthly; older unsourceable history is synthetic and labelled.

## 3. Potential app connections

**Required connection:** Mail 1.3.0 (`examples/apps/mail`), pinned, for exactly-once notifications: reservation ready/expiring, order delayed, workshop moved and guarantee decision. Fern & Field requires Mail to run.

### Integration details

Incoming Mail is centre-to-person notification. Agent-initiated results (reservation, order change, claim filing) return synchronously in Fern & Field as agent results, not as incoming Mail. Envelopes validate against `urn:pale:email-message:2`:

```json
{
  "specversion": "1.0",
  "id": "msg_fernfield_20261120_011",
  "source": "urn:pale:app:fernfield",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-20T18:15:00Z",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "recipient": {"kind": "person_ref", "id": "person_rosa_alvarez"},
  "data": {
    "channel": "channel.email",
    "subject": "Your reserved plants are ready",
    "body": "Rosa Alvarez, two reserved plants are ready for pickup until Sunday."
  }
}
```

`recipient.id` equals the named `person_id`. Exactly-once delivery dedupes by envelope `id`; retries reuse it, new state changes mint a new `id`.

## 4. Construction plan and effort

Sequential person-days, dependencies in order.

| Work | Effort (person-days) |
|---|---|
| Web/app: finder, reservation, orders, workshops, guarantee | 6-8 |
| Data/image: stock dataset, month report, asset manifest | 2-3 |
| Synthetic accounts, orders and seasonal history | 3-5 |
| App integrations: Mail 1.3.0 notifications and dedupe | 2-3 |
| Validation/reset: screenshot pairs, control sweep, reset checks | 3-4 |

**Milestones:** (1) one-store state model and public-Core dataset load; (2) retail and workshop GUI; (3) Mail notifications; (4) evidence sweep and reset verification.

**Resources total:** 16-23 person-days, sequential.

**Scope boundary:** One fictional garden-centre group; no real Armstrong branding, payments, landscaping contracts or plant-health diagnosis. Wholesale trade accounts are out of scope.

**License:** MIT for project code; photographs under the Unsplash License as listed.
