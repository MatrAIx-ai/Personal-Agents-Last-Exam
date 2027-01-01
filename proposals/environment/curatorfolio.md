# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

## 1. App and domains

- **Authors / GitHub handles (required):** Haoyang Su (`@Hoyant-Su`)
- **Reference app or website / URL (required):** CuratorFolio — an independent simulated art museum visitor, membership, collection-itinerary, and study-room workspace (`apps/curatorfolio`, `app_id: "curatorfolio"`, tools `curatorfolio.*`, events `curatorfolio.*`) grounded in real CC0 public-domain artworks, departments, and gallery assignments from The Metropolitan Museum of Art Open Access Collection API (`https://collectionapi.metmuseum.org/public/collection/v1/`) and published visitor, ticketing, membership, and study-room policies (`https://www.metmuseum.org/plan-your-visit`, `https://www.metmuseum.org/policies/ticketing-and-admission-policies`, `https://www.metmuseum.org/join-and-give/membership`, `https://www.metmuseum.org/research/study-collections`). *CuratorFolio is a simulated research environment and is not affiliated with or endorsed by The Metropolitan Museum of Art; real CC0 public-domain artwork metadata and images are reused under CC0 1.0 Universal with attribution to The Metropolitan Museum of Art Open Access program.*
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** Learning & research

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

Briefly describe the main workflows and why this environment would be useful for personal-agent tasks.

**✍️ Your answer (required):**

`curatorfolio` (**CuratorFolio**) is an independent, fictional museum visitor, membership, collection-itinerary, and study-room companion web app and MCP plugin (`apps/curatorfolio`, tools `curatorfolio.*`, events `curatorfolio.*`). Every page displays a visible footer notice: *"CuratorFolio is a simulated museum companion app for research and is not affiliated with or endorsed by The Metropolitan Museum of Art. Public-domain artwork records and photographs are sourced from The Metropolitan Museum of Art Open Access Collection under CC0 1.0."* CuratorFolio never uses museum logos or trademarks; real CC0 artwork titles, artists, dates, departments, accession numbers, gallery numbers, and public-domain photographs (one local CC0 photograph per artwork across all 60 seeded artworks) come from `https://collectionapi.metmuseum.org/public/collection/v1/`, real 2025–2026 exhibitions are sourced from `https://www.metmuseum.org/exhibitions` with source URL and date read, and the visitor's personal membership, admission orders, exhibition preview reservations, saved gallery itineraries, and study-room appointments are private synthetic records seeded per task.

Core reusable workflows (every entity state below has an explicit write operation, event handler, or virtual-clock transition):

1. **Collection, exhibition, and gallery-status lookup (read-only):** Search all 60 real CC0 artworks by title, artist, department, medium, culture, period, and gallery number; inspect whether an artwork is currently on view, temporarily off view due to gallery renovation, or on loan; inspect real 2025–2026 exhibition schedules, Member Preview dates, and site-specific opening/closure calendars for both Fifth Avenue and The Cloisters.
2. **Timed admission & Pay-What-You-Wish ticketing:** Entity `ticket_order` (`confirmed` -> `expired`, where `expired` derives deterministically from `ctx.virtual_now` once the visit date ends).
   - Visitors select venue (`fifth_avenue` or `cloisters`, with same-day entry to both sites), visit date, arrival window (App-rule slot granularity), and visitor categories (`adult`, `senior_65_plus`, `student_out_of_state`, `student_ny_nj_ct`, `disability`, `care_partner`, `child_12_and_under`, `ny_resident_pwyw`).
   - Enforces published residency and channel rules: New York State residents and NY students may book Pay-What-You-Wish (`>= $0.01`) online when a verified NY billing ZIP is on file; New Jersey and Connecticut students are eligible for Pay-What-You-Wish **in person only** and cannot claim `$0.01` online (`IN_PERSON_ONLY_PWYW`); fixed rates apply to non-qualifying visitors (`$30` Adult, `$22` Senior/Disability, `$17` out-of-state Student, `$0` Children `<= 12` and Care Partners).
   - Follows The Met's published non-refundable, non-transferable, non-exchangeable ticketing rule (`https://www.metmuseum.org/policies/ticketing-and-admission-policies`): confirmed admission tickets cannot be refunded, exchanged, or transferred (`TICKET_NON_REFUNDABLE`). Error paths: booking on any closed day at either site (Wednesdays at Fifth Avenue and The Cloisters, Thanksgiving Day, December 25, January 1, or the first Monday in May at Fifth Avenue; `MUSEUM_CLOSED`), claiming online PWYW without NY billing residency (`RESIDENCY_NOT_ELIGIBLE`), or exceeding per-order group cap (`GROUP_LIMIT_EXCEEDED`).
3. **Membership, renewal & Member Preview reservations:** Entities `membership` (`active` -> `expired` via `ctx.virtual_now > expires_on`, `active` -> `upgraded` via `curatorfolio.membership.enroll_or_upgrade`, and `active` -> `active` +1 year via `curatorfolio.membership.renewal_processed` when `auto_renew: true`) and `preview_reservation` (`confirmed` -> `cancelled` via `curatorfolio.preview.cancel` or `confirmed` -> `expired` via `ctx.virtual_now` after the preview slot ends).
   - Manages published membership tiers (`global`, `individual`, `dual`, `family`, `enthusiast`), honoring historical 2025 pricing vs. current published pricing by effective date (see table below).
   - Visitors enroll, upgrade tiers (paying prorated difference), toggle `auto_renew` before expiration, or reserve limited-capacity Member Preview Day / Weekend Member Morning (`09:00–10:00`) slots for themselves and eligible guests (preview-slot capacity is an App rule).
   - Error paths: choosing `global` membership with an address inside 200 miles (`DISTANCE_INELIGIBLE`), reserving more guests than the active tier allowance (`GUEST_QUOTA_EXCEEDED`), booking a Member Preview slot with an expired membership (`MEMBERSHIP_EXPIRED`), or double-booking overlapping preview slots (`SLOT_CONFLICT`).
4. **Personal gallery itineraries & audio-guide routes:** Entity `itinerary` (`draft` -> `saved` via `curatorfolio.itinerary.update`, `draft`/`saved` -> `archived` via `curatorfolio.itinerary.archive`, or deleted via `curatorfolio.itinerary.delete`).
   - Visitors assemble ordered lists of real artworks (`object_id`) across Fifth Avenue and The Cloisters, tag gallery numbers and notes, and audit stops against live gallery closures or artwork loans. When a gallery-closure event arrives (`curatorfolio.gallery.status_changed`), affected stops are flagged automatically so an agent can swap in an open gallery or archive the superseded route.
5. **Drawings & Prints Study Room appointment requests:** Entity `study_appointment` (`requested` -> `approved` / `declined` via `curatorfolio.study.decided`, `requested`/`approved` -> `cancelled` via `curatorfolio.study.cancel`, and `approved` -> `completed` derived from `ctx.virtual_now` once the approved appointment window passes without cancellation).
   - Researchers request to view up to 5 works on paper or off-view objects (for example, Van Gogh's drawing *Wheat Field*, ID `335537`, or Dürer's engraving *Melencolia I*, ID `336228`, both verified CC0 off-view works in `Drawings and Prints`), specifying an open Study Room weekday (Monday, Tuesday, Thursday, or Friday, excluding August and museum holidays) at least 14 calendar days ahead per published Study Room policy (`https://www.metmuseum.org/research/study-collections`).
   - Error paths: requesting fewer than 14 days ahead (`LEAD_TIME_TOO_SHORT`), requesting a Wednesday, weekend, August date, or museum holiday (`STUDY_ROOM_CLOSED`), exceeding 5 objects (`OBJECT_LIMIT_EXCEEDED`), requesting an artwork currently on external loan (`OBJECT_ON_LOAN`), or cancelling an already completed appointment (`APPOINTMENT_FINALIZED`).

### Published Museum Rules vs. CuratorFolio App Rules

Every policy carries explicit effective dates across `2025-01-01` through `2026-12-31` and is grounded in verified primary sources, or explicitly marked as a CuratorFolio **App rule**:

| Rule | Value | Effective Dates | Source Page | Date Read | Basis |
| :--- | :--- | :--- | :--- | :--- | :--- |
| General admission prices | Adult `$30`, Senior (65+) `$22`, Disability `$22` (Care Partner free in person), Out-of-state Student `$17`, Children `<= 12` free, Members free | `2025-01-01` – `2026-12-31` | `https://www.metmuseum.org/plan-your-visit` | `2026-12-28` | Official Met policy |
| Pay-What-You-Wish eligibility & channel | NY State residents and NY students: online (with NY billing address) or in person (`>= $0.01`); NJ and CT students: **in person only** with valid student ID | `2025-01-01` – `2026-12-31` | `https://www.metmuseum.org/plan-your-visit` | `2026-12-28` | Official Met policy |
| Non-refundable, non-transferable tickets | Admission tickets cannot be transferred, refunded, or exchanged after purchase | `2025-01-01` – `2026-12-31` | `https://www.metmuseum.org/policies/ticketing-and-admission-policies` | `2026-12-29` | Official Met policy |
| Same-day dual-location entry | Admission tickets include same-day entry to both Fifth Avenue and The Cloisters plus special exhibitions | `2025-01-01` – `2026-12-31` | `https://www.metmuseum.org/plan-your-visit` | `2026-12-28` | Official Met policy |
| Site & holiday closures | Both Fifth Avenue and The Cloisters are closed Wednesdays, Thanksgiving Day (`2025-11-27`, `2026-11-26`), December 25, and January 1; Fifth Avenue is also closed the first Monday in May (`2025-05-05`, `2026-05-04`) | `2025-01-01` – `2026-12-31` | `https://www.metmuseum.org/plan-your-visit` | `2026-12-29` | Official Met policy |
| Membership tiers & annual fees (historical baseline vs. current verified page) | Archived Nov 1, 2024 join page: Individual `$110`, Dual `$210`; verified current `2026-12-28` join page: Global `$90` (outside 200 miles, 1+1 guest), Individual `$120` (1+1 guest), Dual `$220` (2+2 guests, up to 9 with children `<= 17`), Family `$230` (2+2 guests + studio mornings), Enthusiast `$600` (2+4 guests). Historical seeded 2025 invoices use the archived `$110`/`$210` rates; active 2026 enrollments/renewals use the verified `2026-12-28` schedule | `2025-01-01` – `2025-12-31` (`$110`/`$210` archived) / `2026-01-01` – `2026-12-31` (current schedule) | `https://web.archive.org/web/20241101020128/https://engage.metmuseum.org/members/join/` & `https://www.metmuseum.org/join-and-give/membership` | `2026-12-28` | Official Met policy (dated) |
| Drawings & Prints Study Room schedule & advance notice | Open Monday, Tuesday, Thursday, and Friday; closed Wednesdays, weekends, holidays, and the month of August; minimum `14 calendar days` (two weeks) advance appointment notice required | `2025-01-01` – `2026-12-31` | `https://www.metmuseum.org/research/study-collections` | `2026-12-29` | Official Met policy |
| Timed arrival-slot intervals, Member Preview slot caps & Study Room object cap | Hourly bookable arrival slots, finite Member Preview per-slot capacities, and max `5` collection objects per Study Room request | `2025-01-01` – `2026-12-31` | N/A | `2026-12-29` | **App rule** — establishes deterministic capacity and multi-object scheduling boundaries |

**Personal-agent value and reuse across distinct tasks:** Museum visits combine residency/student eligibility, non-refundable ticket commitments, dual-site holiday closures, guest-count budgets, and curatorial study-room schedules:
- Planning a Saturday family visit when a visiting cousin is a New Jersey university student: recognizing NJ students cannot book `$0.01` Pay-What-You-Wish online, avoiding an unrefundable wrong-category purchase, and comparing fixed `$17` online vs. upgrading an Individual membership (`1` guest) to Dual (`2` guests) before a Member Preview weekend.
- Detecting via `curatorfolio.gallery.status_changed` that Gallery `822` (housing Van Gogh's *Wheat Field with Cypresses*, ID `436535`) closed for climate maintenance the morning of a guest tour, checking Calendar for an open afternoon, swapping in Gallery `638` (*The Harvesters*, ID `435809`), and emailing the updated itinerary.
- Preparing a researcher's Drawings & Prints Study Room request 16 days ahead for Tuesday `2026-11-24` (avoiding Wednesday closure and Thursday Thanksgiving `2026-11-26`), requesting off-view CC0 works on paper (`335537` Van Gogh *Wheat Field* and `336228` Dürer *Melencolia I*), and handling curatorial approval delivered via `curatorfolio.study.decided` and Mail.

**Overlap check (verified 29 December 2026 against `proposals/proposal-list.md`):** Open proposal `#453` (`gallerypass`, Portland Art Museum) already covers single-venue timed entry, membership levels, guest limits, and closures. CuratorFolio (`app_id: "curatorfolio"`) uses a distinct name, App ID, tool prefix, event prefix, and file name, and adds distinct multi-object workflows absent from `#453`: dual-venue Fifth Avenue and The Cloisters site/holiday schedules, NY/NJ/CT Pay-What-You-Wish channel rules, 60 real CC0 artwork records with per-artwork images and gallery-closure tracking, saved artwork itineraries with archiving, and curatorial Drawings & Prints Study Room appointment requests.

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail (`examples/apps/mail`, `app_id: "mail"`, version `1.3.0`, `contract_revision: "0.4.0"`, optional delivered integration):** Receives plain-text notifications from `curatorfolio` (timed-ticket confirmations, membership renewal/upgrade receipts, gallery-closure alerts affecting saved itineraries, and Study Room adjudication notices) via the shared Messaging router (`channel: "channel.email"`, `envelope: "cloudevents/1.0"`, `event_type: "org.pale.mail.notification.v1"`, `schema_id: "urn:pale:email-message:2"`, `payload_schema_id: "urn:pale:email-payload:1"`, `mcp_tool: "env.apply_event"`, `operation: "mail.receive_notification"`, `content.asset_ids: []`). Runs completely standalone when Mail is not enabled.
  - **Calendar (`examples/apps/calendar`, `app_id: "calendar"`, version `1.3.0`, optional separate Agent tool use only):** Calendar has no messaging receiver; `curatorfolio` does not publish to Calendar. An Agent may independently call `calendar.list`, `calendar.freebusy`, `calendar.create`, or `calendar.update` to coordinate timed visits, Member Preview mornings, and Study Room appointments.
  - **Contacts / Notes / Tasks:** None required in v1.
- **Other apps and websites (required):** None required.

### Integration details

- **Operations and access (required):**
  - **Agent MCP tools (`service.cjs --role agent`, `tools.json`):**
    - Reads (never mutate state): `curatorfolio.artwork.search`, `curatorfolio.artwork.get`, `curatorfolio.exhibition.list`, `curatorfolio.gallery.status`, `curatorfolio.membership.get`, `curatorfolio.ticket.list`, `curatorfolio.preview.list`, `curatorfolio.itinerary.list`, `curatorfolio.study.list`.
    - Writes (all require `expected_version` and `request_id`): `curatorfolio.ticket.book`, `curatorfolio.membership.enroll_or_upgrade`, `curatorfolio.membership.set_autorenew`, `curatorfolio.preview.reserve`, `curatorfolio.preview.cancel`, `curatorfolio.itinerary.create`, `curatorfolio.itinerary.update`, `curatorfolio.itinerary.archive`, `curatorfolio.itinerary.delete`, `curatorfolio.study.request`, `curatorfolio.study.cancel`.
  - **Agent Web GUI (`pale.web` v1 via `runtime/web/server.cjs`):** Independent CuratorFolio interface (Overview & Hours, CC0 Collection Browser with 1 photo per artwork, Exhibitions & Previews, Timed Tickets, Membership & Guest Passes, My Itineraries, Study Room) calling only Agent MCP tools via `/api/call` with CSRF protection, zero Infra controls, and double-click guards on non-refundable ticket purchase, upgrade, archive, and cancellation confirmation dialogs.
  - **Infra MCP operations (`service.cjs --role infra`):** `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`.
  - **Reviewer view (`gui/src/view.js`):** Read-only host reviewer projection separate from the CUA Web GUI.
- **State and lifecycle (required):**
  - **Isolation:** Strictly isolated by `(run_id, app_id)` in shared PALE Core (`core_api_version: "1.2.0"`), bound to one visitor account (`fixtures/binding.json` `owner_person_id`).
  - **Commit evidence & concurrency:** Every write returns `{ status: "committed", version, receipt, ... }` (or `duplicate: true` on `request_id` replay) and rejects stale `expected_version` with `version_conflict`. Reads never mutate state; clock-driven transitions (`ticket_order` -> `expired`, `preview_reservation` -> `expired`, `membership` -> `expired`, approved `study_appointment` -> `completed` after viewing slot end) derive deterministically from `ctx.virtual_now` in `America/New_York`.
  - **Reset boundary:** `reset_scope: "app_instance"` restores only `curatorfolio` state and assets to baseline without affecting Mail or Calendar.
- **Events and notifications (required):**
  - **Messaging direction:** Send-only (`publishes` on `channel.email`; `receives: []`).
  - **Accepted external events (`env.apply_event`, 4 handlers; explicit UTC offsets; domain selectors):**
    1. `curatorfolio.gallery.status_changed`: Closes or reopens a museum gallery (`gallery_number`) or places an `object_id` on external loan.
       Example: `{"event_id":"evt-cf-gal-1","at":"2026-11-14T08:30:00-05:00","operation":"curatorfolio.gallery.status_changed","payload":{"gallery_number":"822","status":"closed","reason":"Climate system maintenance","reopen_date":"2026-11-22"}}`
       Effect: Updates gallery/artwork availability, flags impacted saved itineraries, and sends a `channel.email` alert if an itinerary or upcoming visit includes that gallery. Unknown gallery numbers record `no_matching_gallery` in `event_outcomes[]`.
    2. `curatorfolio.exhibition.capacity_updated`: Updates remaining capacity or adds a Member Preview slot for an exhibition (`exhibition_id`).
       Example: `{"event_id":"evt-cf-exh-1","at":"2026-11-15T10:00:00-05:00","operation":"curatorfolio.exhibition.capacity_updated","payload":{"exhibition_id":"exh-2026-01","slot_id":"prev-2026-11-21-0900","remaining_spots":4}}`
       Effect: Updates slot inventory in place; unknown IDs record `no_matching_exhibition` in `event_outcomes[]`.
    3. `curatorfolio.membership.renewal_processed`: Processes annual renewal on the renewal date for the account's active membership when `auto_renew` is `true` (extending `expires_on` by 1 year and recording the billing receipt); if `auto_renew` is `false`, records `autorenew_disabled` in `event_outcomes[]` without extending.
       Example: `{"event_id":"evt-cf-ren-1","at":"2026-11-30T09:00:00-05:00","operation":"curatorfolio.membership.renewal_processed","payload":{"account_id":"acct-maya","billing_date":"2026-11-30"}}`
       Effect: Extends `expires_on` by 1 year when `auto_renew === true` and sends a `channel.email` renewal receipt.
    4. `curatorfolio.study.decided`: Adjudicates an open Study Room appointment (`status === "requested"`), matching dynamically via **`match_by`** (`{"visit_date": "2026-11-24", "object_id": 335537}` or `{"visit_date": "2026-11-24"}`) so prewritten events decide Agent-submitted requests without knowing generated IDs.
       Example: `{"event_id":"evt-cf-study-1","at":"2026-11-10T15:00:00-05:00","operation":"curatorfolio.study.decided","payload":{"match_by":{"visit_date":"2026-11-24","object_id":335537},"decision":"approved","room_assignment":"Drawings and Prints Study Room","note":"Approved for 14:00 viewing of Wheat Field (335537)."}}`
       Effect: Transitions matched appointment to `approved`/`declined` and sends a `channel.email` notice. No-match records `no_matching_appointment` in `event_outcomes[]`; multiple matches resolve to the earliest submitted open request (`submitted_at` ascending, tie-break `appointment_id` ascending) and record `multiple_match_policy: "oldest_open"` in `event_outcomes[]`.
  - **Virtual-time rules:** All date/time checks (`14-day` study-room notice, Wednesday/August/holiday closures, membership expiry, ticket expiry, preview-slot expiry, approved study-room completion) use `ctx.virtual_now` in `America/New_York`; never `Date.now()`.
  - **Example outbound Mail payload (`urn:pale:email-payload:1`):**
    `{"channel":"channel.email","recipient":{"kind":"person_ref","id":"person-maya"},"source_object":{"app_id":"curatorfolio","account_id":"acct-maya","object_type":"study_appointment","object_id":"sty-201"},"content":{"title":"CuratorFolio Study Room Approved (#sty-201)","body":{"format":"text/plain","text":"Your Drawings and Prints Study Room request for Tuesday 2026-11-24 (object 335537, Wheat Field) has been approved for 14:00."},"asset_ids":[]},"extensions":[]}`
- **Shared data and dependencies (required):**
  - **Shared IDs:** Reuses `fixtures/binding.json` (`account_id`, `owner_person_id`, `people[]`).
  - **Media & assets (one verified CC0 image per seeded artwork: 60 artworks -> 60 compact local GUI thumbnails `~10–14 KiB` each, `<= 900 KiB` total, plus 1 verified Wikimedia Commons exterior venue photo):**
    - Verified real CC0 artwork photographs (`isPublicDomain: true`, CC0 1.0 Universal, verified via `https://collectionapi.metmuseum.org/public/collection/v1/objects/{id}` on `2026-12-28` and `2026-12-29`), including:
      - ID `436535` — *Wheat Field with Cypresses*, Vincent van Gogh (Gallery `822`, European Paintings).
      - ID `436121` — *A Woman Seated beside a Vase of Flowers*, Edgar Degas (Gallery `810`, European Paintings).
      - ID `459080` — *Erasmus of Rotterdam*, Hans Holbein the Younger (Gallery `953`, Robert Lehman Collection).
      - ID `11417` — *Washington Crossing the Delaware*, Emanuel Leutze (Gallery `760`, The American Wing).
      - ID `437879` — *Study of a Young Woman*, Johannes Vermeer (Gallery `614`, European Paintings).
      - ID `435809` — *The Harvesters*, Pieter Bruegel the Elder (Gallery `638`, European Paintings).
      - ID `335537` — *Wheat Field*, Vincent van Gogh (Drawings and Prints, reed pen and ink on wove paper, off view — Study Room specimen).
      - ID `336228` — *Melencolia I*, Albrecht Dürer (Drawings and Prints, engraving, off view — Study Room specimen).
    - Every one of the 60 seeded artworks stores its own verified CC0 thumbnail as a local GUI file (`gui/assets/artworks/<object_id>.jpg`), attributed in `NOTICE` and `contribution/assets.catalog.json`, with `ASSET_MISSING` fallback tested via `ctx.assets.read()`.
    - Exterior venue photograph: `File:Metropolitan_Museum_of_Art_(The_Met)_-_Central_Park,_NYC.jpg` (`https://commons.wikimedia.org/wiki/File:Metropolitan_Museum_of_Art_(The_Met)_-_Central_Park,_NYC.jpg`, author `Hugo Schneider`, license `CC BY-SA 2.0`).
  - **Standalone guarantee:** Runs offline with only `apps/curatorfolio/`, pinned PALE runtime (`1.6.0` / `core_api_version: 1.2.0`), and optional `examples/apps/mail` (`1.3.0`).

## 4. Construction plan and effort

### Page-to-Reference-Page Map

| CuratorFolio Page | Reference Page | Notes |
| :--- | :--- | :--- |
| Overview & Hours | `https://www.metmuseum.org/plan-your-visit` | Public visitor hours, admission chart, and dual-venue closure overview under independent CuratorFolio branding (reference screenshots captured in a normal browser) |
| CC0 Collection Browser | `https://www.metmuseum.org/art/collection` | Public collection search, department filter, and gallery status view with 1 local CC0 photo per artwork (`60/60`) |
| Exhibitions & Previews | `https://www.metmuseum.org/exhibitions` | Real 2025–2026 Met exhibitions with source page, date read, and matching CC0 imagery, plus App-rule Member Preview slot capacity |
| Membership & Guest Passes | `https://www.metmuseum.org/join-and-give/membership` | Published five-tier membership comparison, upgrade, and auto-renew toggle |
| Timed Tickets & PWYW Checkout | `N/A` (interactive checkout flow) | Independent visitor booking honoring non-refundable policy and dual-site closures with double-click guards |
| My Itineraries & Study Room | `N/A` (authenticated account workspace) | Saved artwork routes with archive action, closure warnings, and 14-day Drawings & Prints Study Room requests |

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build `apps/curatorfolio/` MCP plugin (`plugin.cjs`, `service.cjs`, `tools.json`, JSON schemas) and independent `pale.web` GUI (`gui/index.html`, `gui/src/app.js`, `gui/src/view.js`) with all 6 views, non-affiliation notice, and confirmation double-click guards. Capture public reference screenshots in a normal browser and run `pale-env:gui-layout-compare`. | All 20 MCP operations pass schema and business tests; headless Chromium verification at `1440px` and `390px` passes with 0 console errors, 0 broken images across all 60 artworks, and ordered `evidence/gui/` captures. | 2.5–3.0 |
| Data and image collection | Collect `60` real CC0 public-domain artworks across `8` real departments (including off-view `Drawings and Prints` works on paper for the Study Room) via `https://collectionapi.metmuseum.org/public/collection/v1/objects/{id}` (`isPublicDomain === true`), downloading and resizing **one local CC0 photograph per artwork (`60/60`, `<= 900 KiB` total)** plus the verified Wikimedia Commons venue photo. Collect real 2025–2026 exhibitions from `https://www.metmuseum.org/exhibitions` with exact source URL, dates, venue, and matching CC0 exhibition image, labeling only synthetic preview slot counts and any date gaps as filled. | `evidence/data/real-data.json` manifest, `pale-env:env-real-data` table, 100% 1-to-1 CC0 image coverage for all 60 artworks and real exhibitions, and per-file license entries in `NOTICE` and `contribution/assets.catalog.json`. | 1.5 |
| Synthetic data and assets | Build `fixtures/minimal.json` (~45 records) and `fixtures/full-window.json` (`>= 240` records covering all 24 months `2025-01-01` – `2026-12-31`): real 2025–2026 exhibitions and 60 CC0 artworks combined with synthetic private visitor history (past ticket orders, historical 2025 `$110`/`$210` and 2026 `$120`/`$220` membership renewals, preview reservations, saved/archived itineraries, and Study Room requests) with zero PII. | `scripts/check_real_data.py` and `examples/coverage-report.cjs` pass with 24/24 months covered and clean `real`/`backfilled`/`synthetic` provenance labels. | 1.0 |
| App integrations | Implement send-only `channel.email` publisher verified against pinned `examples/apps/mail` (`1.3.0`) via `examples/mail-integration.cjs`. | End-to-end delivery verified for ticket booking, membership auto-renewal, gallery-closure alert, and Study Room adjudication, including retry deduplication, unauthorized-recipient rejection, and `stop_run: true` on `unknown_outcome`. | 0.5–1.0 |
| Dynamic event acceptance | Verify prewritten `curatorfolio.study.decided` (`match_by` visit_date/object_id), `curatorfolio.gallery.status_changed`, and `curatorfolio.membership.renewal_processed` reach Agent-created Study Room requests, itineraries, and auto-renewing memberships, including no-match and `oldest_open` multiple-match App-state outcomes. | Dedicated `node:test` cases passing 100% against persisted snapshots and Core audit logs. | 0.5 |
| Validation and reset | Complete `tests/business.test.cjs` covering all 5 workflows, non-refundable ticket enforcement, dual-site/holiday/August closures, residency/PWYW rules, membership tier quotas, virtual-time transitions, version conflicts, idempotency, `ASSET_MISSING`, and `env.reset` isolation; run `cli.cjs verify` standalone and `--with examples/apps/mail`. | 100% pass on `cli.cjs verify`, `tests/business.test.cjs`, GUI audit, and `env-real-data`, indexed with exact `package_sha256`. | 1.0–1.5 |

- **Milestones, owners and dependencies (required):**
  1. **M1 — Design approval (Owner: `@Hoyant-Su`, waiting on `/approve-plan`):** Confirm CuratorFolio scope, distinct naming from `#453`, published vs. app rules, 60/60 CC0 artwork + real 2025–2026 exhibition plan, and dynamic selectors.
  2. **M2 — CC0 collection, 60/60 images & real 2025–2026 exhibitions capture (Days 1–2 after approval):** Fetch all 60 verified CC0 artworks + 60 resized thumbnails and real 2025–2026 exhibition pages, and generate `env-real-data` manifest.
  3. **M3 — Core MCP plugin, fixtures & Mail integration (Days 3–5):** Implement all 20 operations, 4 event handlers, 24-month evaluation dataset, and Mail integration checks.
  4. **M4 — Web GUI, Chromium verification & submission (Days 6–8):** Build `pale.web` GUI, verify desktop/mobile layouts and `cli.cjs verify`, and submit via `/submit-implementation`.
  5. **Platform dependencies:** None blocking v1 (Core `1.2.0`, `pale.web`, and `examples/apps/mail` `1.3.0` already exist on `main`).
- **Resources and total effort (required):** Total 7.0–8.5 person-days by `@Hoyant-Su`. Cost: `$0` (zero-auth Met Open Access API & Wikimedia Commons). Footprint: `<= 2 MiB` committed package (`<= 900 KiB` for all 60 local CC0 artwork images + venue photo). Compute: CPU-only Node.js (`>= 18`).
- **Scope boundary and open questions (required):**
  - **Excluded/deferred from v1:** Real payment card processing, museum-store retail e-commerce, group-tour bus permitting (`>= 15` visitors), and Calendar push delivery.
  - **Open questions:** Confirm whether 60 artworks with 100% 1-to-1 local CC0 thumbnails across 8 departments (including off-view Drawings & Prints) is the preferred size for the collection browser.
- **License and external dependencies (required):**
  - **Code:** MIT.
  - **Public collection data & artwork images:** CC0 1.0 Universal via The Metropolitan Museum of Art Open Access Collection API (`https://collectionapi.metmuseum.org/public/collection/v1/`), restricted strictly to records where `isPublicDomain === true`.
  - **Venue photo:** Wikimedia Commons `CC BY-SA 2.0` (`Hugo Schneider`), attributed in `NOTICE` and `contribution/assets.catalog.json`.
  - **Runtime dependencies:** Pinned PALE runtime (`1.6.0` / `core_api_version: 1.2.0`) and optional `examples/apps/mail` (`1.3.0`); zero network calls at run time.
