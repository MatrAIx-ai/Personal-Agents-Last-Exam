# CloverVet — Layout Comparison Status (`N/A` Sign-In-Only Portal) & Visual Evidence

## 1. Per-Workflow `gui-layout-compare` Disposition

CloverVet models an authenticated veterinary client portal (e.g., **myVCA**). Earlier government guidance captures (`aphis.usda.gov/pet-travel`) were removed because official regulatory guidance pages are not the business product and must not stand in for client-portal views in `gui-layout-compare`.

Because all four myVCA pet-owner workflows require an active authenticated veterinary client account with real pet medical records, no unauthenticated public business page is scriptable without private credentials. Per `docs/gui-standard.md` §3, all four owner-portal workflows are explicitly recorded as **`N/A` (sign-in-only owner portal)** and verified directly via offline Chromium E2E screenshots (`examples/browser-evidence.cjs`, `0` console/page errors) across normal, inactive/empty, refused, stale-conflict, and confirmation states at desktop (`1280×860`) and mobile (`390×844`) widths:

| Workflow | Hash Route | `gui-layout-compare` | Justification & Verification Evidence |
| --- | --- | --- | --- |
| **Pets & Medical Charts** | `#/pets`, `#/pets/<id>` | **N/A** | Sign-in-only myVCA pet profile, visit timeline, vaccinations & lab charts. Verified via `01-pets-profile-card.png`, `02-pets-with-inactive.png`, `06-mobile-pets.png`. |
| **Appointments & Clinic Slots** | `#/appointments` | **N/A** | Sign-in-only veterinary appointment booking, rescheduling & visit history. Verified via `03-appointments-slots.png`, `03b-appointment-cancelled.png`. |
| **Vaccinations, Labs & Health Certificates** | `#/clearances` | **N/A** | Sign-in-only vaccination records & accredited veterinary health certificate issuance/revocation. Verified via `04-clearances-draft-expired.png`. |
| **Prescriptions & Refills** | `#/prescriptions` | **N/A** | Sign-in-only clinic pharmacy refills, allergen/weight-band refusals & fulfillment amendments. Verified via `05-prescriptions-allergen-denied.png`, `05b-refill-cancelled.png`, `05c-stale-version-refresh.png` (and `#/prescriptions` reload persistence). |

## 2. Real Pet Breed & Clinic Photography Provenance

All 5 placeholder synthetic PNGs were deleted and replaced with **7 distinct Creative Commons / Public Domain photographs** collected from the official Wikimedia Commons API (`apps/clovervet/assets/photos/*.jpg`, 140 KB total, unique SHA-256 per asset, `kind: "collected"` in `contribution/dataset.json` with per-asset titles, licenses, and URLs in `contribution/assets.catalog.json`):

- `pet-mochi.jpg`: Shiba Inu portrait (`CC BY 2.0`)
- `pet-biscuit.jpg`: Golden Retriever portrait (`CC BY-SA 2.0`)
- `pet-cleopatra.jpg`: Domestic Shorthair tabby cat portrait (`CC BY-SA 3.0`)
- `pet-pepper.jpg`: Domestic Shorthair tortoiseshell cat portrait (`CC BY-SA 4.0`)
- `pet-oliver.jpg`: Beagle portrait (`CC BY 2.0`)
- `br-oakwood.jpg`: Animal hospital exterior (`CC BY-SA 3.0`)
- `br-harbor.jpg`: Veterinary clinic examination (`Public domain`)
