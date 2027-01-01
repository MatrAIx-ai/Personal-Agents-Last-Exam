# CuratorFolio (`apps/curatorfolio`)

CuratorFolio is an independent simulated art museum visitor, membership, gallery-itinerary, and Drawings and Prints Study Room workspace built for the PALE Environment Track (`core_api_version: "1.2.0"`, contract revision `0.4.0`).

> Disclaimer: CuratorFolio is a simulated museum companion app for research and is not affiliated with or endorsed by The Metropolitan Museum of Art. Public-domain artwork records and photographs are sourced from The Metropolitan Museum of Art Open Access Collection under CC0 1.0 Universal.

## Capabilities

- **20 Agent MCP tools (`tools.json`)**:
  - **9 Read operations**: `curatorfolio.artwork.search`, `curatorfolio.artwork.get`, `curatorfolio.exhibition.list`, `curatorfolio.gallery.status`, `curatorfolio.membership.get`, `curatorfolio.ticket.list`, `curatorfolio.preview.list`, `curatorfolio.itinerary.list`, `curatorfolio.study.list`.
  - **11 Idempotent Write operations**: `curatorfolio.ticket.book`, `curatorfolio.membership.enroll_or_upgrade`, `curatorfolio.membership.set_autorenew`, `curatorfolio.preview.reserve`, `curatorfolio.preview.cancel`, `curatorfolio.itinerary.{create,update,archive,delete}`, `curatorfolio.study.{request,cancel}`.
- **4 Infra event handlers (`schemas/events.schema.json`)**:
  - `curatorfolio.gallery.status_changed`: Closes or reopens galleries or places artworks on external loan, flagging affected saved itineraries.
  - `curatorfolio.exhibition.capacity_updated`: Updates or adds Member Preview slot capacity on real 2025 to 2026 exhibitions.
  - `curatorfolio.membership.renewal_processed`: Processes annual renewal when `auto_renew` is enabled or records `autorenew_disabled`.
  - `curatorfolio.study.decided`: Adjudicates pending Study Room appointments via explicit `appointment_id` or dynamic `match_by` (`visit_date`, `object_id`) with deterministic `oldest_open` tie breaking.
- **60 real CC0 public-domain artworks with 1-to-1 local detail-size photographs (`gui/assets/artworks/<object_id>.jpg`)**: Collected directly from The Metropolitan Museum of Art Open Access Collection API across 8 departments, including off-view Drawings and Prints specimens `335537` and `336228`, alongside 18 real 2025 to 2026 exhibitions across Fifth Avenue and The Cloisters.
- **Published policy fidelity and explicit App rules**:
  - Enforces Wednesday closures, Thanksgiving, December 25, January 1, and First Monday in May Fifth Avenue closure.
  - Enforces online NY resident and NY student Pay-What-You-Wish eligibility while blocking NJ and CT students from online PWYW (`IN_PERSON_ONLY_PWYW`).
  - Displays a disabled Refund / Exchange control on confirmed tickets explaining the official non-refundable, non-transferable, non-exchangeable admission policy.
  - Marks the `2026-01-01` membership rate boundary between archived 2025 invoices and verified 2026 tier fees explicitly as a CuratorFolio App rule.
  - Enforces the Drawings and Prints Study Room 14-day advance notice and Mon/Tue/Thu/Fri non-August non-holiday schedule.
- **Optional Mail integration (`src/publisher.cjs`)**: Send-only `channel.email` CloudEvents publisher verified against `examples/apps/mail` (`1.3.0`).
