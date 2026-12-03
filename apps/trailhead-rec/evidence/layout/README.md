# Trailhead Parks & Recreation — Layout Comparison & Visual Provenance

## 1. Reference Capture Metadata

All three reference screens were captured live on **2026-12-03** at **`1440×900`** (full-page screenshots in `apps/trailhead-rec/evidence/ref-01..03*.png`) from the public unauthenticated **Seattle Parks and Recreation ActiveNet** business product (no login required, zero private/personal data masked):

| View | Trailhead Route | Live Reference URL | Full-Page Height | `gui-layout-compare` Score | Status |
| --- | --- | --- | ---: | ---: | --- |
| `activity-search` | `#/programs` | `https://anc.apm.activecommunities.com/seattle/activity/search?viewMode=list` | 4,484 px | **0.65** (`similarity 0.630`) | **pass** |
| `activity-detail` | `#/programs/prg-swim-l3-sat` | `https://anc.apm.activecommunities.com/seattle/activity/search/detail/95298?onlineSiteId=0&from_original_cui=true` | 1,945 px | **0.53** (`similarity 0.510`) | **pass** |
| `facility-search` | `#/courts` | `https://anc.apm.activecommunities.com/seattle/reservation/search?resourceType=0&equipmentQty=0` | 4,457 px | **0.52** (`similarity 0.505`) | **pass** |
| `enrollments` | `#/enrollments` | **N/A** (sign-in-only household state) | — | N/A | Verified via offline E2E screenshots (`03`, `04`) |
| `household` | `#/household` | **N/A** (sign-in-only household roster & passes) | — | N/A | Verified via offline E2E screenshot (`02`) |

- **Overall `gui-layout-compare` result**: **`average 0.57 over 3 page(s), pass mark 0.50 -> pass`** (full output in [`layout-compare.txt`](./layout-compare.txt) and [`report/index.html`](./report/index.html)).
- **Captured against**: `apps/trailhead-rec` (branch `env/trailhead-rec`, commit following `bca49882` with ActiveNet-aligned GUI, hash routing, and real Wikimedia Commons facility & activity photographs).

## 2. Real Facility & Activity Photography Provenance

All 6 placeholder synthetic `map-*.png` / `badge-*.png` files were deleted and replaced with **11 real Creative Commons / Public Domain photographs** collected from the official Wikimedia Commons API (`apps/trailhead-rec/assets/photos/*.jpg`, 273 KB total ready bundle, unique SHA-256 per asset, full titles/licenses/URLs recorded in `contribution/assets.catalog.json` and `contribution/dataset.json` under `kind: "collected"`). Every program card, activity detail hero, and facility card renders a real photograph via CSP-compliant `blob:` URLs.
