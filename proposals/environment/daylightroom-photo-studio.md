# Environment Track proposal

## 1. App or website

**Name:** DaylightRoom photo studio bookings

**Primary domain (required):** Media & entertainment

**Secondary domain(s) (optional):** Work & business

DaylightRoom is a fictional, resettable photo-studio booking service for one operator with several rooms: search by backdrop, light and capacity, hold a slot, add equipment, reschedule, and check in. Studios, hosts, guests and payments are fictional.

**Reference product (one only):** Peerspace. Verified public pages on 2026-12-06: [home](https://www.peerspace.com/), [photo shoot locations](https://www.peerspace.com/plan/photo-shoot), and a [public studio listing](https://www.peerspace.com/pages/listings/5a7404a0b39975050220346a). These ground search, listing detail and hourly booking. Sign-in-gated reference workflows are N/A for screenshot pairs: host approval, payment, guest messaging and booking management each pair the public listing page with an explicit N/A (sign-in) account screen.

**Duplicate check (2026-12-06):** Searches for "photo studio" and "photography" found no photo-studio booking proposal. Nearest work: [Fernshelf #194](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/194), a personal photo library rather than room booking; [Cadence #15](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/15), studio classes rather than hourly space hire; and [Posterloft #408](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/408), a conference poster hub. DaylightRoom differs through room/equipment inventory, holds, host approval and check-in.

## 2. What you plan to build

GUI and MCP tools share one state store. Entities: Person, StudioRoom, EquipmentItem, Hold, Booking, AddOn, CheckIn and Notification. Mutations carry idempotency keys: retries replay the original result, conflicting key reuse is rejected, and an expired hold cannot be revived by a retry.

| Workflow | Success transition | Error / missing-data transition | Modify / cancel |
|---|---|---|---|
| Search and hold | `browsing -> held` for a room/time that fits capacity and equipment | Missing guest count or crew size asks before holding; overlap refuses with nearest alternatives | Change room/time while held; release hold frees the slot |
| Booking approval | `held -> pending_approval -> confirmed` | Missing shoot description or insurance note blocks approval and names the gap; host decline releases the hold | Amend add-ons before approval; cancel confirmed booking under the stated policy |
| Reschedule | `confirmed -> rescheduled` with price difference shown | New slot clash or expired change window leaves the original booking intact | Reschedule again within policy; cancel instead with refund state shown |
| Check-in and overrun | `confirmed -> checked_in -> completed` | Early arrival or missing booking code is refused; overrun needs host approval | Extend if the next slot is free; end early without deleting the record |

**Staged booking grid, revision history and deposit carry-over (motivating task #566):** The operator stages a booking grid (rooms, slots and blocked slots) before it goes public; staging edits are not visible to guests until the grid is published. Every public revision is retained in an append-only history (`revision_id`, `published_at`, and the slots blocked, released or repriced in that revision), so a slot that briefly went on sale and was blocked again before the session stays visible in the record and in audit reads, even though it is no longer bookable. A booking's deposit (`deposit_id`, `booking_id`, `amount`, `status`) stays attached to the same `booking_id` across room transfers: a transfer changes the room/slot only and neither recreates, refunds nor re-charges the deposit. Client replies stay in Mail as incoming notifications; staging, publishing and transfer results return synchronously as agent results. Validation covers: staged blocked slots invisible before publish, publish then re-block leaving both revisions in history, and a room transfer preserving `booking_id` and `deposit_id` with no second deposit charge.

Seeded accounts:

- Ana Ruiz (`person_id: person_ana_ruiz`) shoots product photos: find a daylight room, add a backdrop, and move the booking when a delivery slips.
- Tom Becker (`person_id: person_tom_becker`) runs portrait sessions: hold a weekend slot, complete the missing shoot description, and check in a client.
- Grace Liu (`person_id: person_grace_liu`) books for a small brand team: compare capacity/equipment, cancel one room, and keep the other confirmed.

**GUI evidence plan:** Ordered screenshot pairs per workflow from the verified public Peerspace pages, with approval/payment/messaging marked N/A (sign-in), followed by DaylightRoom state. A control sweep covers filters, calendar, hold timer, add-on toggles, dialogs and error/empty states, checking GUI/tool agreement on the one store.

**Assets:** Real photographs only, with source, licence and access date per asset.

| Asset | Use | Source | Licence | Accessed |
|---|---|---|---|---|
| Studio with mirror and chair | Room card | https://unsplash.com/photos/photography-studio-with-mirror-and-chair-OWPB5I0xgFg | Unsplash License | 2026-12-06 |
| Chair, umbrella and lighting | Equipment page | https://unsplash.com/photos/a-photo-studio-with-a-chair-umbrella-and-lighting-equipment-WDaOW7SZYhw | Unsplash License | 2026-12-06 |
| Pink backdrop studio | Booking hero | https://unsplash.com/photos/a-photo-studio-with-a-pink-backdrop-and-a-yellow-chair-uekNxBHpUU8 | Unsplash License | 2026-12-06 |
| Icons and type | Navigation and text | Original inline SVG icons; system font stack | MIT (project code); no third-party font files | 2026-12-06 |

**Dataset:** Booking and room records span 2025-01-01 through 2026-12-31, loaded via public Core APIs (Core API 1.2.0) from versioned `dataset.json`, reported month by month by provenance with gaps named. Real anchor `[real anchor]`: Peerspace's public photo-shoot page, updated 2026-11-29 and counted on 2026-12-06, lists 33 photo shoot locations at an average of $118 per hour. Synthetic completion `[synthetic]`: 5 fictional rooms, 61 equipment items and monthly bookings varying irregularly (for example 87-214, weekend-heavy). No fixed ratio to the anchor, no identical monthly counts; older unsourceable history is synthetic and labelled.

## 3. Potential app connections

**Required connection:** Mail 1.3.0 (`examples/apps/mail`), pinned, for exactly-once notifications: hold expiring, approval decision, booking changed/cancelled and check-in reminder. DaylightRoom requires Mail.

### Integration details

Incoming Mail is studio-to-person notification. Agent-initiated results (hold, reschedule, cancel) return synchronously in DaylightRoom as agent results and are not incoming Mail. Envelopes validate against `urn:pale:email-message:2`:

```json
{
  "specversion": "1.0",
  "id": "msg_daylightroom_20261129_007",
  "source": "urn:pale:app:daylightroom",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-29T20:00:00Z",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "recipient": {"kind": "person_ref", "id": "person_ana_ruiz"},
  "data": {
    "channel": "channel.email",
    "subject": "Your studio hold expires soon",
    "body": "Ana Ruiz, your daylight room hold expires in 30 minutes."
  }
}
```

`recipient.id` matches the named `person_id`; exactly-once delivery dedupes on envelope `id`, retries reuse it, and new state changes use a new `id`.

## 4. Construction plan and effort

Sequential person-days.

| Work | Effort (person-days) |
|---|---|
| Web/app: search, room detail, holds, approval, check-in | 6-8 |
| Data/image: room/booking dataset, month report, asset manifest | 2-3 |
| Synthetic accounts and booking history | 3-4 |
| App integrations: Mail 1.3.0 notifications and dedupe | 2-3 |
| Validation/reset: screenshot pairs, control sweep, reset checks | 3-4 |

**Milestones:** (1) one-store state and public-Core dataset load; (2) booking GUI; (3) Mail notifications; (4) evidence sweep and reset verification.

**Resources total:** 16-22 person-days, sequential.

**Scope boundary:** One fictional operator; no real Peerspace branding, hosts, payments or messaging. Photographer hiring and image delivery are out of scope.

**License:** MIT for project code; photographs under the Unsplash License as listed.
