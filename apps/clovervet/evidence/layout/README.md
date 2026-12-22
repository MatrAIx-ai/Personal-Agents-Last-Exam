# CloverVet — `gui-layout-compare` Report & Per-Workflow Disposition

## 1. Measured Public Business Workflow (`#/appointments`)

- **Tool**: `skills/env/skills/gui-layout-compare` (`1440×900`, facts v9, settle time `1500 ms` reference / `600 ms` candidate, `HeadlessChrome/153.0.8010.12`, PALE shared Web Host `runtime/web/server.cjs`, synthetic run `cv-layout-run`).
- **Reference page**: **VCA Animal Hospitals — Book A Vet Appointment** (`https://vcahospitals.com/book-an-appointment`), saved from a live desktop browser session as an MHTML single-file archive on `2026-12-14` UTC (`file://vca_book_an_appointment.mhtml`, kept outside the repository per `SKILL.md`). The earlier Vetco Clinics (`vetcoclinics.com`) pair has been completely removed from `reference.json`, `candidate.json`, `report/`, and `evidence/`.
- **Candidate page**: CloverVet `#/appointments` (`http://127.0.0.1:4317/#/appointments`, default 24-month seed `fixtures/full-window.json`).
- **Commands**:
  - Facts capture: evaluated `FACTS` (v9) from `skills/env/skills/gui-layout-compare/scripts/layout_facts.py` at `1440×900` against `file://vca_book_an_appointment.mhtml` (`reference.json`) and live `#/appointments` (`candidate.json`).
  - Comparison & report: `python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/clovervet/evidence/layout/reference.json apps/clovervet/evidence/layout/candidate.json --title "CloverVet and VCA Animal Hospitals" > apps/clovervet/evidence/layout/layout-compare.txt`
- **Score & By-Eye Assessment**: **`appointments: 0.43`** (`similarity 0.420`, ceiling `0.97`, pass mark `0.50`):
  - **Content starts at**: `150 vs 113` (`75%`)
  - **Content width**: `1033 vs 1115` (`93%`)
  - **Structural parity**: `side: 0`, `columns: 1`, `cards: null`, `rows: null` on both pages.
  - **Why the two `0%` rows occur**:
    1. `top bar height: 100 vs -` (`0%`) — CloverVet uses a semantic `<header>` element (styled white with dark-green accents and a subtle bottom hairline to match VCA's white top bar visually), whereas VCA's saved MHTML renders its top bar in non-`<header>` containers that `layout_facts` reports as `top: 0`.
    2. `picture share: 9% vs -` (`0%`) — VCA's offline MHTML capture did not inline its external hero/icon images (`pictures: 0`), whereas CloverVet intentionally renders the real Wikimedia clinic examination photograph (`br-oakwood.jpg`, `9%` share) beside the booking controls.
- **Committed artifacts**:
  - [`reference.json`](reference.json)
  - [`candidate.json`](candidate.json)
  - [`layout-compare.txt`](layout-compare.txt)
  - [`report/index.html`](report/index.html) and `report/shots/` (side-by-side VCA & CloverVet captures at `1440×900`).

## 2. Unmeasured Authenticated Owner-Portal Workflows (`N/A`)

The remaining three CloverVet views model private, signed-in veterinary client records that have no unauthenticated public business counterpart without private credentials. They are explicitly left **unmeasured (`N/A`)** in `gui-layout-compare` and verified offline via `examples/browser-evidence.cjs` (`0` console/page errors):

| Workflow | Hash Route | `gui-layout-compare` | Per-Workflow N/A Justification & Offline Verification |
| --- | --- | --- | --- |
| **Clinic Appointments & Open Slot Booking** | `#/appointments` | **0.43** *(see explanation above)* | Measured against live-session VCA Animal Hospitals `book-an-appointment` MHTML (`report/index.html`); content alignment `75%` / `93%`; booking & visit management verified via `03-appointments-slots.png` & `03b-appointment-cancelled.png`. |
| **Household Pet Health Charts** | `#/pets`, `#/pets/<id>` | **N/A** (unmeasured) | Private pet profiles, clinical vitals, inline weight/notes edits, and per-pet visit/vaccine timelines exist only inside authenticated clinic portals (e.g., myVCA). Verified offline via `01-pets-profile-card.png`, `02-pets-with-inactive.png`, `06-mobile-pets.png`, and `#/pets/pet-pepper` deep link. |
| **Vaccinations, Labs & Health Certificates** | `#/clearances` | **N/A** (unmeasured) | Authenticated immunization ledgers, lab validity dates, and accredited veterinary health certificate issuance/revocation require a signed-in client account. Verified offline via `04-clearances-draft-expired.png` + `history.back()`/`history.forward()`. |
| **Clinic Pharmacy & Prescription Refills** | `#/prescriptions` | **N/A** (unmeasured) | Authenticated pet pharmacy refill requests, allergen/weight-band refusals, and refill amendments require a signed-in patient account. Verified offline via `05-prescriptions-allergen-denied.png`, `05b-refill-cancelled.png`, `05c-stale-version-refresh.png`, and `Page.reload()` persistence. |

## 3. Bundled Photography Attribution (Proposal Media Scope Update)

Replacing the proposal's initial `<50 KiB` synthetic placeholder PNGs per `docs/gui-standard.md` §2, CloverVet bundles **7 Wikimedia Commons photographs** (`apps/clovervet/assets/photos/*.jpg`, ~138 KB total, unique SHA-256 per file, `kind: "collected"` in `contribution/dataset.json`):

- `pet-mochi.jpg` — Shiba Inu portrait, **Jason Hargrove** (`CC BY 2.0`)
- `pet-biscuit.jpg` — Golden Retriever portrait, **Pete Markham** (`CC BY-SA 2.0`)
- `pet-cleopatra.jpg` — Domestic Shorthair cat portrait, **350z33** (`CC BY-SA 3.0`)
- `pet-pepper.jpg` — Domestic Shorthair tortoiseshell cat portrait, **Ctran6553** (`CC BY-SA 4.0`)
- `pet-oliver.jpg` — Beagle portrait, **Ruth Ellison** (`CC BY 2.0`)
- `br-oakwood.jpg` — Veterinary stethoscope examination, **Veterinarian Pet Alliance** (`CC BY 4.0`)
- `br-harbor.jpg` — Veterinary clinic examination, **Petty Officer 2nd Class Eric C. Tretter (U.S. Navy)** (`Public domain`)
