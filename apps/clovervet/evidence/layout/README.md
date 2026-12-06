# CloverVet — `gui-layout-compare` Report & Per-Workflow Disposition

## 1. Measured Public Business Workflow (`#/appointments`)

- **Tool**: `skills/env/skills/gui-layout-compare` (`1440×900`, facts v9, with `--shots`).
- **Live public reference**: **Vetco Clinics** (`https://www.vetcoclinics.com/services-and-clinics/clinic-locations-and-schedules/`, captured 2026-12-06 UTC).
  - *Note on VCA*: `https://vcahospitals.com/book-an-appointment` returned `HTTP 403 ("No Response")` from our host IP; we did not attempt to bypass the WAF and instead used Vetco Clinics' live unauthenticated veterinary clinic scheduling & locator page.
- **Score**: **`appointments: 0.94 -> pass`** (pass mark `0.50`, ceiling `0.97`, zero cross-page warnings):
  - Top bar height: `125 vs 117` (`94%`)
  - Content starts at: `256 vs 255` (`100%`)
  - Content width: `888 vs 923` (`96%`)
  - Picture share: `7% vs 9%` (`74%`)
  - Structural parity: `columns: 1`, `side: 0`, `cards: null`, `rows: null` on both pages.
- **Committed artifacts**:
  - [`reference.json`](reference.json)
  - [`candidate.json`](candidate.json)
  - [`layout-compare.txt`](layout-compare.txt)
  - [`report/index.html`](report/index.html) and `report/shots/` (side-by-side reference & candidate captures).

## 2. Unmeasured Authenticated Owner-Portal Workflows (`N/A`)

The remaining three CloverVet views model private, signed-in veterinary client records that have no unauthenticated public business counterpart without private credentials. They are explicitly left **unmeasured (`N/A`)** in `gui-layout-compare` and verified offline via `examples/browser-evidence.cjs` (`0` console/page errors):

| Workflow | Hash Route | `gui-layout-compare` | Per-Workflow N/A Justification & Offline Verification |
| --- | --- | --- | --- |
| **Clinic Appointments & Open Slot Booking** | `#/appointments` | **0.94 -> pass** | Measured against live Vetco Clinics scheduling/locator page (`report/index.html`); visit management verified via `03-appointments-slots.png` & `03b-appointment-cancelled.png`. |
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
