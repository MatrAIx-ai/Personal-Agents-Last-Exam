# CloverVet — Visual Comparison & Browser Walkthrough Evidence

- **Offline walkthrough**: `CHROME_PATH=/path/to/chrome node apps/clovervet/examples/browser-evidence.cjs` (`HeadlessChrome/153.0.8010.12` against PALE's shared Web Host `runtime/web/server.cjs`, default 24-month seed `fixtures/full-window.json`, clock `2026-11-18T12:00:00+00:00` UTC, `0` page/runtime errors, zero external network requests).
- **Live public reference capture**: `CHROME_PATH=/path/to/chrome node apps/clovervet/examples/capture-references.cjs` (captured 2026-12-01 UTC at `1280×820`).

## 1. Public Reference Captures & Layout Comparison (USDA APHIS Pet Travel)

Quantitative layout comparison (`pale-env:gui-layout-compare`, `1336×950`, facts v9): **[layout 0.71 -> pass](layout/report/index.html)** (open `apps/clovervet/evidence/layout/report/index.html` from a local checkout; full commands and facts in [`layout/README.md`](layout/README.md) and [`layout/layout-compare.txt`](layout/layout-compare.txt)).

| Workflow | Public Reference Capture | CloverVet Implemented View | Layout | Notes |
|---|---|---|---|---|
| **Pet Travel & Health Certificate Requirements** | ![USDA APHIS Pet Travel](ref-01-aphis-pet-travel.png)<br>*Source: `https://www.aphis.usda.gov/pet-travel` (2026-12-01 UTC)* | ![CloverVet Vaccinations, Labs & Clearances](04-clearances-draft-expired.png)<br>*1280×820 desktop via PALE Web Host* | **0.89** | Top bar `197 vs 197` (100%), 3-across card grid (`3×297×360` vs `3×332×416`), content width `845 vs 927` (91%). Higher picture share (`27%` vs `14%`) is intentional so each certificate/vaccine/lab card displays a status header graphic. |
| **Interstate State-to-State Travel Guidance** | ![USDA APHIS State-to-State Pet Travel](ref-02-aphis-state-to-state.png)<br>*Source: `https://www.aphis.usda.gov/pet-travel/state-to-state` (2026-12-01 UTC)* | ![CloverVet Pet Profile & Clinical Ledger](01-pets-profile-card.png)<br>*1280×820 desktop via PALE Web Host* | **0.52** | Top bar `197 vs 197` (100%), content width `884 vs 895` (99%), picture share `2% vs 4%` (71%). Worst row (`list row width 878`, `height 224`, `cells 4`) reflects 4 intentional stacked clinical ledger sections (Vaccinations, Labs, Certificates, Prescriptions). |
| **Authenticated Clinic Portal (Appointments & Refills)** | *N/A — behind private myVCA clinic login* | `03-appointments-slots.png`, `05-prescriptions-allergen-denied.png` | **N/A** | Private myVCA pet-owner views require an authenticated VCA clinic client account that we do not hold. |

*Note on myVCA:* Private myVCA pet-owner views require an authenticated VCA clinic client account that we do not hold, and we do not fabricate or scrape private patient accounts. `01-pets-profile-card.png` through `05c-stale-version-refresh.png` implement the pet-centric chart, appointment management, and refill workflows over PALE's shared Host layout.

## 2. Ordered Workflow Sequences (Real Offline Chromium Session)

1. **My Pets — Pet-Centric Chart & Card (`01-pets-profile-card.png`)**: Renders Mochi's bundled `card-mochi-vax.png` via CSP-safe `blob:` URL, inline profile editor (`clovervet.pet.update`), full vaccination record, and lab results beside the pet. Zero raw internal IDs, error codes, or `virtual_now` strings.
2. **Inactive Pets Reachable (`02-pets-with-inactive.png`)**: Toggling `Show inactive pets` displays `Pepper` (`Transferred`) and `Oliver` (`Deceased`).
3. **Appointments Sequence — Start → Cancel (`03-appointments-slots.png` → `03b-appointment-cancelled.png`)**: Shows scheduled/completed visits (including 2025–2026 full-window household history) and open Fear-Free / Cat-Only slots with `Reschedule appointment`, `Cancel appointment`, and `Book` controls; cancelling Mochi's scheduled visit commits cleanly (`Cancel appointment saved.`).
4. **Vaccinations, Labs & Clearances (`04-clearances-draft-expired.png`)**: Displays certificates, vaccination ledger, and lab panels with filter tabs (`All`, `Certificates`, `Vaccines`, `Labs`), `Re-check eligibility`, `Revoke certificate`, and `New certificate` (`clovervet.clearance.issue`).
5. **Prescriptions Sequence — Safety Denial → Cancel Refill → Stale Version Conflict**:
   - `05-prescriptions-allergen-denied.png`: Requesting a refill on `HeartGuard Beef Chew 11-22kg` for Mochi surfaces a human-readable banner (`Formulation allergens (Beef Protein) conflict with Mochi allergies.`) with zero raw codes or IDs.
   - `05b-refill-cancelled.png`: Selecting `HydroBalance Soy-Free Kibble 8lb` exposes `Amend refill` (clinic pickup / home delivery) and `Cancel refill`; cancelling the active refill commits cleanly (`Cancel refill request saved.`).
   - `05c-stale-version-refresh.png`: After a concurrent write advances the run version, attempting a UI write displays a clean human-readable conflict banner (`Records were updated in another session. The portal has been refreshed—please review and try again.`) and reloads fresh state.
6. **Mobile Responsive Layout (`06-mobile-pets.png`)**: Verified at `390×844` with zero console/page errors.
