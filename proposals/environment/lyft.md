# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** @FanFan2021, with AI coding assistance.
- **Reference app or website / URL (required):** [Lyft](https://ride.lyft.com/)
- **Primary domain (required):** Travel & commuting
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** An offline Lyft rider environment for TravelBench. Agents compare Wait & Save, Standard, Priority Pickup, Extra Comfort, XL and Black against a budget, party size and arrival deadline. They can book for themselves or a guest, schedule and edit pickup, manage one planned stop, change the destination with price confirmation, recover from failed dispatch, and inspect history and receipts.

The evaluation question is whether a rider's agent can adapt when the cheapest option would miss a deadline, supply disappears, or a new destination exceeds the remaining budget. Wait & Save and Priority Pickup make the cost of waiting explicit. The simulator also gives Wait & Save a different cancellation clock from Standard.

[Uber #476](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/476) and [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) overlap on trip planning and reservations. Reuse the ten-city public geography and selected simulation logic from the Uber prototype. Add Lyft product comparison, time- and supply-sensitive quotes, stop waiting charges, repricing from the driven path, and independent trip feedback. Keep histories, accounts and event namespaces separate. Cross-platform comparison is future work.

## 3. Potential app connections

- **Internal personal apps (required):** None.
- **Other apps and websites (required):** None at runtime. Public Lyft pages inform workflow design. Geography and media are frozen local inputs.

### Integration details

- **Operations and access (required):** Serve the rider website through the public Web Host. Use the same Agent MCP tools for browser and programmatic access. Riders can search places, compare and confirm quotes, reschedule, preview and confirm fees or route changes, view receipts, tip and rate. Only Infra loads seeds, advances time, injects events, snapshots and resets.
- **State and lifecycle (required):** Separate App ID `lyft`, one synthetic account and one service area per run. Allow one unfinished ride, including reservations and guest rides. Writes require an expected version and request ID. Replay identical requests without duplicate effects and reject conflicting writes. Reset restores the loaded baseline and its clock.
- **Events and notifications (required):** `lyft.supply.set` changes overall or product availability. `lyft.ride.transition` accepts a specific trip ID or `{"selector":"current_unfinished","status":"arriving"}`. Resolve the selector at execution time for the current account. Return `no_unfinished_trip` with no mutation when none exists. Test driver cancellation, rebooking and completion of the replacement ride by prewritten events. Show changes in the rider UI. No external notifications.
- **Shared data and dependencies (required):** Use PALE Core 1.2.0 and its public Web Host. Package the registry, synthetic identity binding, local map images, route geometry, vehicle photos and seeds together. No dependency on the Uber App or an external account. Receipts are printable local HTML.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Web / app construction | Rider entry, map selection, quote comparison, immediate and scheduled booking, guest rides, tracking, cancellation, repricing, feedback and receipts. | Compare the public entry with a dated reference. For authenticated pages, request reviewer agreement on documented behavior checks with layout marked N/A. Capture ordered browser flows and correlate with MCP and persisted state. | 4–5 |
| Data and image collection | Reuse 614 provisional points, 37,244 directed routes, ten local USGS map images and four attributed vehicle photos. Three sedan products share a vehicle class. | Check references, hashes, geometry coverage and map alignment. Label all points provisional. | 1–2 |
| Synthetic data and assets | Generate 336 trips and 312 receipts per city from January 2025 through December 2026 using a deterministic city seed. | Report monthly counts, active dates, gaps, source hashes and strict pre-session cutoffs. Check the source and loading limits below. | 1–2 |
| App integrations | Public runtime and Agent bridge only. | Validate the standalone package against an exported public baseline with no other ride App installed. | 1 |
| Validation and reset | Exercise ten cities with completion, free and paid cancellations, and unavailable-then-retry. Test driver cancellation separately. | Replay from reset. Inspect fee consent, stale changes, route continuity, arrival constraints, feedback, receipts, denied management calls and history import. Publish a compact evidence index after approval. | 2–3 |

The bounded service areas are Chicago, New York, Los Angeles, San Francisco, Seattle, Boston, Washington DC, Miami, Dallas and Atlanta. Count local dates using each city's IANA timezone and `trips[].created_at`. Join receipts by trip ID. Include only chains ending strictly before the selected cutoff. The full synthetic history has 312 distinct dates per city. The datasets are independent scenarios.

- **Milestones, owners and dependencies (required):** @FanFan2021 owns design, integration, testing and evidence. A local prototype exists. After approval, target the runnable v1, reset tests and reproduction evidence within 14 calendar days in this PR. Review data and reference gaps before final validation.
- **Resources and total effort (required):** Estimated 9–13 person-days including prototype work. About 85 MiB of App files plus temporary test outputs. Use Node.js, Chromium and the shared repository runtime. No paid APIs.
- **Scope boundary and open questions (required):** The public geography is dated December 7–30, 2026. It cannot establish November service availability. Please confirm whether these snapshots are acceptable as the nearest available public anchor or whether a November extract is required. Private rider data, prices, traffic conditions, dispatch and payments are synthetic. No real login, live GPS, legal curb verification, airport guarantees, real money or sent messages. One preplanned stop with simulated dwell. Signed-in layout comparison needs an authorized reference or agreed exception.
- **License and external dependencies (required):** MIT code. Attribute [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0, retain USGS source credits and keep individual Wikimedia Commons author and CC BY-SA 3.0 or 4.0 notices. No runtime network services outside the local Host.
