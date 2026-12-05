# ShelfMark Public Library (`apps/shelfmark-library`) — Delivery Evidence Index

Captured completely offline via `npm run test:browser` (`node apps/shelfmark-library/examples/browser-evidence.cjs`) using real Chromium (`0` console/page errors, `env.reset` HTTP `403`) on the **delivered full-window dataset** (`fixtures/full-window.json`, 238 records loaded via Infra `env.load_seed`, default fixture clock `2026-11-18T09:00:00+00:00` UTC).

## 1. Side-by-Side Reference Comparison & Quantitative Layout Score

Measured via `gui-layout-compare` (`1336×800`, `facts_version: 9`) against **Boston Public Library (BPL)** (`bpl.bibliocommons.com` and `bpl.libcal.com`): **[layout 0.81 -> pass](layout/report/index.html)** (full facts and breakdown in [`layout/README.md`](layout/README.md) and [`layout/layout-compare.txt`](layout/layout-compare.txt)).

| Workflow | Original BPL Business Page | ShelfMark Implemented (`fixtures/full-window.json`) | Layout Score |
|---|---|---|---:|
| **Catalog Search, Covers, Facets & Hold Placement (`#/catalog`)** | Live `https://bpl.bibliocommons.com/v2/search?query=science&searchType=smart` (paired in [`layout/report/index.html`](layout/report/index.html)) | ![ShelfMark Catalog Full Window](screenshots/01-catalog-full-window.png)<br>*White canvas, crimson `#b5121b` navigation bar, left filter cards (Availability, Format, Branch Location) with counts, 24 real Open Library / Wikimedia Commons photographs (`132×192`), real ISBN-13s, real book descriptions, subjects, and row-level `Place Hold`* | **0.86** |
| **Branch Locations & Room Time-Slot Availability Grid (`#/rooms`)** | Live `https://bpl.libcal.com/spaces` (paired in [`layout/report/index.html`](layout/report/index.html)) | ![ShelfMark LibCal Slot Grid](screenshots/05-rooms-slot-grid.png)<br>*Branch cards, date selector, clickable daily time-slot availability buttons per room, and separate My Bookings tab* | **0.77** |
| **My Borrowing — Checked Out & Holds (`#/borrowing`)** | **N/A (cannot be captured):** `https://bpl.bibliocommons.com/v2/checkedout` and `https://bpl.bibliocommons.com/v2/holds` both return `HTTP 302` redirecting to `https://bpl.bibliocommons.com/user/login?destination=%2Fv2%2Fcheckedout` and `...%2Fv2%2Fholds`, requiring a private BPL library card barcode and PIN. Omitted from layout scoring per `docs/gui-standard.md` §3 rather than substituting a help/FAQ page. | `screenshots/03-borrowing-current-full-window.png` through `03e-borrowing-history-returned.png` | **N/A** |
| **Fines & Fees (`#/fines`)** | **N/A (cannot be captured):** `https://bpl.bibliocommons.com/v2/fines` returns `HTTP 302` redirecting to `https://bpl.bibliocommons.com/user/login?destination=%2Fv2%2Ffines`, requiring a private BPL library card barcode and PIN. Omitted from layout scoring per `docs/gui-standard.md` §3 rather than substituting an FAQ page. | `screenshots/04-fines-appeal-dialog.png` through `04c-fines-paid-receipt.png` | **N/A** |

*Navigation & persistence checks:* Direct hash routes (`#/catalog`, `#/borrowing`, `#/fines`, `#/rooms`), full page reload (`Page.reload()`), and browser Back/Forward (`history.back()` / `history.forward()`) are verified automatically in `examples/browser-evidence.cjs` with `0` console/page errors.

## 2. Ordered Write-Workflow Sequences (Start → Action → Result)

All screenshots below were captured on the **delivered 238-record `fixtures/full-window.json` dataset**:

1. **Catalog & Empty Search State**
   - `screenshots/01-catalog-full-window.png` — Catalog results with 24 real covers/photos, facets with counts, `All Catalog Items` / `Available Now` toggles, and row-level `Place Hold`.
   - `screenshots/01b-catalog-empty-state.png` — Empty search state (`No matching titles found`).
2. **Place Hold Sequence (`start → dialog → result`)**
   - `screenshots/02-hold-place-dialog.png` — Row-level `Place Hold` opens modal with Library Card & Pickup Branch selectors.
   - `screenshots/02b-hold-placed-result.png` — Confirmed hold placement.
3. **My Borrowing (Current vs. History Split + Pause / Cancel Hold)**
   - `screenshots/03-borrowing-current-full-window.png` — Concise `Current` list separated from `History` with due-soon and ready-for-pickup summary badges and human-readable dates on every row.
   - `screenshots/03b-hold-pause-dialog.png` → `screenshots/03c-hold-paused-state.png` — Pause Hold dialog → confirmed `Paused` state with `Resume Hold` button.
   - `screenshots/03d-hold-cancel-dialog.png` — Cancel Hold confirmation modal.
   - `screenshots/03e-borrowing-history-returned.png` — Returned loan history hiding `"blocks renewal"` and showing full branch names (zero raw `br-*` IDs).
4. **Fines & Fees (Appeal + Payment Preview + Payment Receipt)**
   - `screenshots/04-fines-appeal-dialog.png` — Appeal / Dispute Fine modal.
   - `screenshots/04b-fines-pay-preview.png` → `screenshots/04c-fines-paid-receipt.png` — Payment preview modal showing card unblock status → confirmed payment with persisted receipt ID in status bar.
5. **LibCal-Style Room & Pass Booking Sequence**
   - `screenshots/05-rooms-slot-grid.png` → `screenshots/05b-rooms-book-dialog.png` — Daily time-slot bar → click slot → Reserve modal pre-filled with room/date/time.
   - `screenshots/05c-rooms-my-bookings.png` → `screenshots/05d-rooms-cancel-dialog.png` — Separate `My Bookings` view (Upcoming vs. collapsed Past Booking History) → Cancel Reservation confirmation dialog.
6. **Mobile Responsive Layout (`390×844`)**
   - `screenshots/06-mobile-390px.png` — All four navigation items (`Catalog`, `Borrowing`, `Fines`, `Rooms`) visible within `390px`, zero clipping.

## 3. Dataset Realism & Zero Future Leakage (`fixtures/full-window.json`)

- **238 total records** (`loans: 109`, `holds: 45`, `fines: 13`, `room_bookings: 34`, plus 37 static catalog/branch/room/card records) covering 24/24 months (`2025-01` through `2026-12`).
- **Real catalog data:** 19 books with real ISBN-13s, subjects, authentic publisher/catalog descriptions (zero template descriptions), and verified English-edition Open Library photographic covers; 2 museum passes and 3 Library of Things kits with real Wikimedia Commons photographs (`assets/covers/ttl-901.jpg`–`ttl-924.jpg`).
- **Causal integrity:** Historical `checked_out` holds link to matching loans; all 12 historical overdue fines link via `loan_id` to genuinely late-returned loans at `$0.25/day` (or `$0.50/day` for equipment); 22/34 room bookings are normally completed (`confirmed`, `end_at < clock`) with realistic cancellations and no-shows recording full multi-entry `history`.
- **Zero future leakage:** Every checkout, return, hold placement, fine assessment/payment, and booking `created_at` is strictly `<= 2026-11-18T09:00:00+00:00` (and Leo's `blocked_fines` card has zero checkouts after `2026-10-28`). Two realistic advance reservations created on Nov 14 & Nov 16 are scheduled for Dec 2026.
