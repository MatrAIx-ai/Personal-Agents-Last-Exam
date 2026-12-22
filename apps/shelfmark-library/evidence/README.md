# ShelfMark Public Library (`apps/shelfmark-library`) — Delivery Evidence Index

Captured completely offline via `npm run test:browser` (`node apps/shelfmark-library/examples/browser-evidence.cjs`) using real Chromium (`0` page errors, `0` console/CSP errors, `env.reset` HTTP `403`) on the **delivered full-window dataset** (`fixtures/full-window.json`, **516 records — 312 real public records = 60.5% real** loaded via Infra `env.load_seed`, default fixture clock `2026-11-18T09:00:00+00:00` UTC).

## 1. Side-by-Side Reference Comparison & Quantitative Layout Score

Measured via `gui-layout-compare` (`1280×900`, `facts_version: 9`) against **Boston Public Library (BPL)** (`bpl.bibliocommons.com` and `bpl.libcal.com`): **[layout 0.69 -> pass](layout/report/index.html)** (full facts and breakdown in [`layout/README.md`](layout/README.md) and [`layout/layout-compare.txt`](layout/layout-compare.txt)).

| Workflow | Original BPL Business Page | ShelfMark Implemented (`fixtures/full-window.json`) | Layout Score |
|---|---|---|---:|
| **Catalog Search, Covers, Facets & Hold Placement (`#/catalog`)** | Live `https://bpl.bibliocommons.com/v2/search?query=science&searchType=smart` (paired in [`layout/report/index.html`](layout/report/index.html)) | ![ShelfMark Catalog Full Window](screenshots/01-catalog-full-window.png)<br>*White canvas, crimson `#b5121b` navigation bar, dynamic left filter cards (Availability, Format, Branch Location) with counts, `"1 to 20 of 300"` pagination, 300 local real Open Library / publisher / Wikimedia Commons cover and item photographs (`132×192`, served from `assets/covers/` via `pale.web` `public: "assets"`), verified English ISBN-13s, real Open Library `published_year` & `format`, source-backed descriptions, and row-level `Place Hold`* | **0.88** |
| **LibCal Space × 30-Minute Time-Slot Grid (`#/rooms`)** | Live `https://bpl.libcal.com/spaces` (paired in [`layout/report/index.html`](layout/report/index.html)) | ![ShelfMark LibCal Slot Grid](screenshots/05-rooms-slot-grid.png)<br>*Breadcrumb, Location and Category selects, date-range header with `< Prev` / `Go To Date` / `Next >`, reservation rules banner, room × 30-minute square grid with clickable green Available and red Booked squares, legend, and separate My Bookings tab* | **0.50** |
| **My Borrowing — Checked Out & Holds (`#/borrowing`)** | **N/A (cannot be captured):** `https://bpl.bibliocommons.com/v2/checkedout` and `https://bpl.bibliocommons.com/v2/holds` both return `HTTP 302` redirecting to `https://bpl.bibliocommons.com/user/login?destination=%2Fv2%2Fcheckedout` and `...%2Fv2%2Fholds`, requiring a private BPL library card barcode and PIN. Omitted from layout scoring per `docs/gui-standard.md` §3 rather than substituting a help/FAQ page. | `screenshots/03-borrowing-current-full-window.png` through `03e-borrowing-history-returned.png` | **N/A** |
| **Fines & Fees (`#/fines`)** | **N/A (cannot be captured):** `https://bpl.bibliocommons.com/v2/fines` returns `HTTP 302` redirecting to `https://bpl.bibliocommons.com/user/login?destination=%2Fv2%2Ffines`, requiring a private BPL library card barcode and PIN. Omitted from layout scoring per `docs/gui-standard.md` §3 rather than substituting an FAQ page. | `screenshots/04-fines-appeal-dialog.png` through `04c-fines-paid-receipt.png` | **N/A** |

*Navigation & persistence checks:* Direct hash routes (`#/catalog`, `#/borrowing`, `#/fines`, `#/rooms`), unknown address `#/nowhere` (`Page Not Found` view), full page reload (`Page.reload()`), browser Back/Forward (`history.back()` / `history.forward()`), and `390×844` mobile layout (`scrollWidth <= 390`, zero sideways scroll) are verified automatically in `examples/browser-evidence.cjs` with `0` page errors and `0` console/CSP errors.

## 2. Ordered Write-Workflow Sequences (Start → Action → Result)

All screenshots below were captured on the **delivered 516-record `fixtures/full-window.json` dataset**:

1. **Catalog & Empty Search State** (`01-catalog-full-window.png`, `01b-catalog-empty-state.png`)
2. **Place Hold Sequence** (`02-hold-place-dialog.png`, `02b-hold-placed-result.png`) — verifies select shows & submits the exact chosen branch and displays the real returned queue position.
3. **My Borrowing** (`03-borrowing-current-full-window.png` through `03e-borrowing-history-returned.png`) — Current vs. History, Pause/Resume/Cancel Hold, Renew Loan showing exact new due date.
4. **Fines & Fees** (`04-fines-appeal-dialog.png`, `04b-fines-pay-preview.png`, `04c-fines-paid-receipt.png`) — Appeal Fine with empty default textarea submitting `evidence_note` end-to-end, plus Payment Preview & human-readable confirmation without raw internal receipt IDs.
5. **LibCal-Style Room & Pass Booking Grid** (`05-rooms-slot-grid.png` through `05d-rooms-cancel-dialog.png`)
6. **Mobile Responsive Layout (`390×844`)** (`06-mobile-390px.png`) — zero horizontal overflow, readable tabs, usable cardholder select.

## 3. Dataset Realism, Real Share & Zero Future Leakage

Run `node apps/shelfmark-library/examples/coverage-report.cjs` for reproducible SHA-256 hashes, `real_share_overall`, `real_share_by_record_kind`, and `real_share_by_month` across `2025-01`..`2026-12`:

- **`fixtures/full-window.json` (`516` records — `312` real public = `60.5%` real):**
  - `branches`: `4/4 (100% real)` — real Boston Public Library branches (Central Library in Copley Square, West End, Brighton, East Boston) with real addresses, hours, and published BPL circulation/hold/fine rules (`bpl.org/locations/...`).
  - `rooms`: `8/8 (100% real)` — real BPL LibCal study spaces and BPL Museum Pass reservation slots (`bpl.libcal.com/spaces`, `bpl.org/museum-passes/`).
  - `titles`: `300/300 (100% real)` — 279 real English-edition Open Library books with verified `9780`/`9781` ISBN-13s and Open Library work URLs, 12 real BPL Museum Passes with published BPL terms (`bpl.org/museum-passes/`), and 9 real BPL Library of Things kits with published 14-day/0-renewal BPL terms (`bpl.org/library-of-things/`), spanning all 24 months `2025-01`..`2026-12`.
  - `managed_cards (3)`, `loans (109)`, `holds (45)`, `fines (13)`, `room_bookings (34)`: `0/204 (synthetic)` — kept synthetic because real patron borrowing, hold, fine, and reservation histories are private personal records.
- **`fixtures/minimal.json` (`54` records — `34` real public = `63.0%` real):** `branches 4/4 (100%)`, `rooms 6/6 (100%)`, `titles 24/24 (100%)`, private patron records `0/20 (synthetic)`.
- **Zero future leakage:** Every patron checkout, return, hold placement, fine assessment/payment, and booking `created_at` is strictly `<= 2026-11-18T09:00:00+00:00`.

## 4. Per-Picture Attribution (`assets/covers/ttl-901.jpg`–`ttl-940.jpg`, `ttl-1001.jpg`–`ttl-1260.jpg`)

All 300 catalog titles have real, distinct local cover or item photographs under `assets/covers/` (zero code-drawn fallback boxes, zero duplicate hashes). The 24 minimal-seed images (`ttl-901`–`ttl-924`) are bundled in `contribution/assets.catalog.json` (within the 64-asset / 1 MiB `local-reference-v1` MCP bundle profile), and all 300 full-window images (270 Open Library book covers, 9 publisher ISBN-13 covers via Bookshop/Ingram, and 21 watermark-free Wikimedia Commons CC0/CC-BY/CC-BY-SA/Public Domain photographs for all 12 museum passes and all 9 Library of Things kits) are recorded per asset with exact author, license, file page, image URL, dimensions, byte size, and SHA-256 in `contribution/assets.catalog.full-window.json`. `ttl-919` uses a watermark-free City of Boston Archives photograph (`CC BY 2.0`).

| Title ID | Image / Subject | Author / Source | Exact License | File Page / Source URL |
|---|---|---|---|---|
| `ttl-901` | The Sea Around Us (ISBN `9780190906764`) | Rachel Carson (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/books/OL27268586M (cover: https://covers.openlibrary.org/b/id/125545-M.jpg) |
| `ttl-902` | The Soul of an Octopus (ISBN `9781471149382`) | Sy Montgomery (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL17316715W (cover: https://covers.openlibrary.org/b/id/10665428-M.jpg) |
| `ttl-903` | The Death and Life of Great American Cities (ISBN `9780679644330`) | Jane Jacobs (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL93641W (cover: https://covers.openlibrary.org/b/id/5540237-M.jpg) |
| `ttl-904` | Make : Electronics : Learning by Discovery (ISBN `9781680456875`) | Charles Platt (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL25287884W (cover: https://covers.openlibrary.org/b/id/15225605-M.jpg) |
| `ttl-905` | Flour Water Salt Yeast (ISBN `9781607742739`) | Ken Forkish (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL16626586W (cover: https://covers.openlibrary.org/b/id/8163031-M.jpg) |
| `ttl-906` | Braiding Sweetgrass (ISBN `9781571313560`) | Robin Wall Kimmerer (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/books/OL26434282M (cover: https://covers.openlibrary.org/b/id/7281575-M.jpg) |
| `ttl-907` | Introduction to linear algebra (ISBN `9780980232721`) | Gilbert Strang (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL3285486W (cover: https://covers.openlibrary.org/b/id/725050-M.jpg) |
| `ttl-908` | Longitude (ISBN `9781857025026`) | Dava Sobel (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL265465W (cover: https://covers.openlibrary.org/b/id/13654-M.jpg) |
| `ttl-909` | Square Foot Gardening (ISBN `9781591862024`) | Mel Bartholomew (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL5116332W (cover: https://covers.openlibrary.org/b/id/4363570-M.jpg) |
| `ttl-910` | The Psychology of Money (ISBN `9781804090114`) | Morgan Housel (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL21640039W (cover: https://covers.openlibrary.org/b/id/10389354-M.jpg) |
| `ttl-911` | Everyday Watercolor Flowers (ISBN `9780399582219`) | Jenna Rainey (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL21199713W (cover: https://covers.openlibrary.org/b/id/13969706-M.jpg) |
| `ttl-912` | An Immense World (ISBN `9781529112115`) | Ed Yong (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL25815646W (cover: https://covers.openlibrary.org/b/id/12835209-M.jpg) |
| `ttl-913` | Exhalation (ISBN `9781529014495`) | Ted Chiang (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL20149336W (cover: https://covers.openlibrary.org/b/id/8793546-M.jpg) |
| `ttl-914` | Nightwatch (ISBN `9780788164071`) | Terence Dickinson (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL124102W (cover: https://covers.openlibrary.org/b/id/549713-M.jpg) |
| `ttl-915` | The complete manual of woodworking (ISBN `9780394564883`) | Albert Jackson (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL4803653W (cover: https://covers.openlibrary.org/b/id/253824-M.jpg) |
| `ttl-916` | How to archive family keepsakes (ISBN `9781440322235`) | Denise May Levenick (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL19962283W (cover: https://covers.openlibrary.org/b/id/9633868-M.jpg) |
| `ttl-917` | Madrigal's magic key to Spanish (ISBN `9780385051200`) | Margarita Madrigal (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL3489140W (cover: https://covers.openlibrary.org/b/id/6608655-M.jpg) |
| `ttl-918` | Getting to yes (ISBN `9780395631249`) | Roger Drummer Fisher (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL1837566W (cover: https://covers.openlibrary.org/b/id/96165-M.jpg) |
| `ttl-919` | `File:Museum of Science, Boston (8610210550).jpg` | City of Boston Archives from West Roxbury, United States | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Museum_of_Science,_Boston_(8610210550).jpg |
| `ttl-920` | `File:2018 Museum of Fine Arts Boston Huntington Avenue entrance.jpg` | Beyond My Ken | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:2018_Museum_of_Fine_Arts_Boston_Huntington_Avenue_entrance.jpg |
| `ttl-921` | `File:P3-Kill-a-watt.jpg` | Porkrind | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:P3-Kill-a-watt.jpg |
| `ttl-922` | `File:Flir E8-Thermal imaging camera-Thermographic camera-01ASD.jpg` | Asurnipal | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Flir_E8-Thermal_imaging_camera-Thermographic_camera-01ASD.jpg |
| `ttl-923` | `File:Birding with binoculars takes practice! (6555452191).jpg` | Pacific Southwest Region USFWS from Sacramento, US | Public domain | https://commons.wikimedia.org/wiki/File:Birding_with_binoculars_takes_practice!_(6555452191).jpg |
| `ttl-924` | Legal Research (ISBN `9780873375252`) | Stephen Elias (book cover via Open Library) | Open Library cover thumbnail (CC0 catalog metadata) | https://openlibrary.org/works/OL66161W (cover: https://covers.openlibrary.org/b/id/663503-M.jpg) |
| `ttl-925` | `File:New England Aquarium and Boston Harborwalk, P1000065.JPG` (New England Aquarium Pass) | NewtonCourt | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:New_England_Aquarium_and_Boston_Harborwalk,_P1000065.JPG |
| `ttl-926` | `File:Isabella Stewart Gardner Museum Boston November 2016 002.jpg` (Isabella Stewart Gardner Museum Pass) | King of Hearts | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Isabella_Stewart_Gardner_Museum_Boston_November_2016_002.jpg |
| `ttl-927` | `File:ICA (36339).jpg` (Institute of Contemporary Art, Boston (ICA) Pass) | Rhododendrites | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:ICA_(36339).jpg |
| `ttl-928` | `File:Boston Childrens Museum.jpg` (Boston Children's Museum Pass) | HouseOfScandal at English Wikipedia | Public domain | https://commons.wikimedia.org/wiki/File:Boston_Childrens_Museum.jpg |
| `ttl-929` | `File:USS Constitution Museum.jpg` (USS Constitution Museum Pass) | Goyaz | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:USS_Constitution_Museum.jpg |
| `ttl-930` | `File:Franklyn Park Zoo Entrance.jpg` (Franklin Park Zoo Pass) | Freddy eduardo | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Franklyn_Park_Zoo_Entrance.jpg |
| `ttl-931` | `File:Harvard Art Museums, February 2022.jpg` (Harvard Art Museums Pass) | Sdkb | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Harvard_Art_Museums,_February_2022.jpg |
| `ttl-932` | `File:JFK library Stitch Crop.jpg` (John F. Kennedy Presidential Library & Museum Pass) | Fcb981, this edit (cropped to pano, corrected distortion) by mixpix 18:33, 28 December 2007 (UTC) | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:JFK_library_Stitch_Crop.jpg |
| `ttl-933` | `File:The Paul Revere House (926711833).jpg` (Paul Revere House Pass) | Rob Young from United Kingdom | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:The_Paul_Revere_House_(926711833).jpg |
| `ttl-934` | `File:Folly - Tower Hill Botanic Garden.JPG` (New England Botanic Garden at Tower Hill Pass) | Daderot | Public domain | https://commons.wikimedia.org/wiki/File:Folly_-_Tower_Hill_Botanic_Garden.JPG |
| `ttl-935` | `File:Portable DVD player.jpg` (Portable Blu-Ray/DVD Player) | Mk2010 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Portable_DVD_player.jpg |
| `ttl-936` | `File:Handy recorder H4N.jpg` (Oral History Backpack) | Ludovic Péron | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Handy_recorder_H4N.jpg |
| `ttl-937` | `File:Fishing rod & reel, Mahamaya Lake (01).jpg` (Fishing Pole Kit) | Moheen Reeyad | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Fishing_rod_%26_reel,_Mahamaya_Lake_(01).jpg |
| `ttl-938` | `File:Husqvarna 3600 C226.jpg` (Sewing Machine) | Petri Krohn | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Husqvarna_3600_C226.jpg |
| `ttl-939` | `File:Meade LightBridge Mini 114.jpg` (Orion StarBlast 4.5 Telescope Bag Kit) | Morn | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Meade_LightBridge_Mini_114.jpg |
| `ttl-940` | `File:3 ukes.jpg` (Ukulele Kit) | Emma dusepo | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:3_ukes.jpg |
| `ttl-1001`–`ttl-1260` | 260 real English-edition book, eBook, and audiobook covers | Per-title author / publisher cover via Open Library (251) or Bookshop/Ingram ISBN-13 (9) | Bibliographic cover thumbnail for identification | Per-asset file page, cover URL, and SHA-256 recorded in `contribution/assets.catalog.full-window.json` |
