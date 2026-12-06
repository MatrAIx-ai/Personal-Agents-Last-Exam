# Environment Track proposal

## 1. App or website

**Name:** LanePass community swimming pool passes

**Primary domain (required):** Social & communities

**Secondary domain(s) (optional):** Fitness & wellbeing

LanePass is a fictional, resettable community swimming-pool pass service: buy or renew a household pass, add family members under guardian rules, book lap/open-swim sessions, and handle closures and credits. Pools, people, passes and payments are fictional.

**Reference product (one only):** City of Spokane Aquatics. Verified public page on 2026-12-06: [Aquatic Recreation](https://my.spokanecity.org/recreation/aquatics/), showing SplashPass, lap-swim and open-swim schedules, and its aquatic centers. This grounds pass, schedule and center pages. Sign-in-gated reference workflows are N/A for screenshot pairs: pass purchase, household members, session booking and closure credit each pair the public aquatics page with an explicit N/A (sign-in) account screen.

**Duplicate check (2026-12-06):** Searches for "swimming pool" and "swim" found no community-pool pass proposal. Nearest work: [Trailhead Parks & Rec #145](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/145), broad municipal recreation enrolment rather than pool passes, lane capacity and closure credits; [Movement #357](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/357), a climbing gym; and [Cadence #15](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/15), studio classes. LanePass differs through household passes, guardian rules, lap/open sessions and weather-closure handling.

## 2. What you plan to build

One shared state store drives GUI and MCP tools. Entities: Person, Household, Pool, Pass, PassMember, Session, Booking, Closure, Credit and Notification. Mutations are idempotent: a retry with the same key returns the first result, and a conflicting reuse is rejected, so a pass is never charged or credited twice.

| Workflow | Success transition | Error / missing-data transition | Modify / cancel |
|---|---|---|---|
| Pass purchase/renewal | `none -> active` or `expiring -> renewed` for the household | Missing residency/age proof or expired payment method stops purchase and names the gap | Change pass type before activation; cancel with pro-rated credit state shown |
| Household members | `invited -> member` with guardian link for under-18s | Missing guardian consent blocks activation, not the invitation; duplicate member is refused | Remove a member; transfer guardian with consent |
| Session booking | `listed -> booked -> checked_in` within lane/open capacity | Full session waitlists; missing swim-level for lap lanes asks instead of assuming | Move session; cancel frees capacity and promotes waitlist |
| Closure and credit | `open -> closed -> credit_issued` for affected bookings | Closure with no affected booking issues no credit; missing contact preference is flagged | Choose another pool/session; decline credit keeps the record |

Seeded accounts:

- Maria Santos (`person_id: person_maria_santos`) swims laps before work: renew her pass, book lap sessions, and rebook after a closure.
- David Kim (`person_id: person_david_kim`) manages a household pass: add two children with guardian consent and cancel one open-swim booking.
- Fatima Noor (`person_id: person_fatima_noor`) is a new resident: prove eligibility, choose a pass type, and join a waitlisted session.

**GUI evidence plan:** Ordered screenshot pairs per workflow from the verified public Spokane aquatics page, account screens marked N/A (sign-in), then LanePass state after each action. A control sweep covers pass cards, schedule filters, booking dialogs, household forms and closure banners, including empty/error states, verifying one-store GUI/tool agreement.

**Assets:** Real photographs only; source, licence and access date recorded for each.

| Asset | Use | Source | Licence | Accessed |
|---|---|---|---|---|
| Loungers by a pool | Pass hero | https://unsplash.com/photos/loungers-near-swimming-pool-msIWv99PiAM | Unsplash License | 2026-12-06 |
| Pool entrance | Center page | https://unsplash.com/photos/entrance-to-a-swimming-pool-with-brick-facade-FVXVMYT8GgY | Unsplash License | 2026-12-06 |
| Pool with palm trees | Schedule page | https://unsplash.com/photos/a-pool-area-with-loungers-and-palm-trees-cWcdKEazk9A | Unsplash License | 2026-12-06 |
| Icons and type | Navigation and text | Original inline SVG icons; system font stack | MIT (project code); no third-party font files | 2026-12-06 |

**Dataset:** Pass, session and closure records span 2025-01-01 through 2026-12-31, loaded through public Core APIs (Core API 1.2.0) from versioned `dataset.json`, with a month-by-month report by provenance and named gaps. Real anchor `[real anchor]`: Spokane's public aquatics page counted on 2026-12-06 for the November 2026 anchor window lists 6 aquatic centers, a digital SplashPass, and separate lap/open swim schedules. Synthetic completion `[synthetic]`: 4 fictional pools, 118 weekly sessions in season, and monthly pass sales varying irregularly (for example 96-640, summer peak, winter low). No fixed ratio to the anchor and no identical monthly counts; older unsourceable history is synthetic and labelled.

## 3. Potential app connections

**Required connection:** Mail 1.3.0 (`examples/apps/mail`), pinned, for exactly-once notifications: pass expiring, booking confirmed/cancelled, closure and credit issued. LanePass requires Mail to run.

### Integration details

Incoming Mail is pool-service-to-person notification. Agent-initiated results (renewal, booking, cancellation) return synchronously in LanePass as agent results, not incoming Mail. Envelopes validate against `urn:pale:email-message:2`:

```json
{
  "specversion": "1.0",
  "id": "msg_lanepass_20261122_003",
  "source": "urn:pale:app:lanepass",
  "type": "org.pale.mail.notification.v1",
  "time": "2026-11-22T15:45:00Z",
  "datacontenttype": "application/json",
  "dataschema": "urn:pale:email-payload:1",
  "recipient": {"kind": "person_ref", "id": "person_maria_santos"},
  "data": {
    "channel": "channel.email",
    "subject": "Pool closure and your lap session",
    "body": "Maria Santos, your lap session was cancelled by a closure; a credit was issued."
  }
}
```

`recipient.id` equals the named `person_id`. Exactly-once delivery dedupes on envelope `id`; retries reuse it and new state changes mint a new `id`.

## 4. Construction plan and effort

Sequential person-days in dependency order.

| Work | Effort (person-days) |
|---|---|
| Web/app: passes, household, schedules, booking, closures | 6-8 |
| Data/image: dataset, month report, asset manifest | 2-3 |
| Synthetic households, passes and seasonal history | 3-4 |
| App integrations: Mail 1.3.0 notifications and dedupe | 2-3 |
| Validation/reset: screenshot pairs, control sweep, reset checks | 3-4 |

**Milestones:** (1) one-store state model and public-Core dataset load; (2) pass/booking GUI; (3) Mail notifications; (4) evidence sweep and reset verification.

**Resources total:** 16-22 person-days, sequential.

**Scope boundary:** One fictional community pool service; no real Spokane branding, payments, swim lessons or lifeguard scheduling. Private pool rental is out of scope.

**License:** MIT for project code; photographs under the Unsplash License as listed.
