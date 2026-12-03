# Trailhead Parks & Rec — Offline Browser Walkthrough Evidence

Captured 100% offline via:
```bash
node apps/trailhead-rec/examples/browser-evidence.cjs --chrome /path/to/chrome
```
(`HeadlessChrome/153.0.8010.12` against PALE's shared Web Host `runtime/web/server.cjs`, default 24-month seed `fixtures/full-window.json`, clock `2026-11-18T12:00:00+00:00`, `0` page/runtime errors, zero external network requests).

## Styling, Layout Comparison & Product Architecture
- Quantitative layout comparison (`pale-env:gui-layout-compare`, `1336×950`, facts v9) against live municipal Portland Parks & Recreation pages (`https://www.portland.gov/parks/register` and `https://www.portland.gov/parks/sports`): **[layout 0.61 -> pass](layout/report/index.html)** (`programs-register`: **0.68**, `courts-sports`: **0.53**; open `apps/trailhead-rec/evidence/layout/report/index.html` from a local checkout; full facts and explanations in [`layout/README.md`](layout/README.md) and [`layout/layout-compare.txt`](layout/layout-compare.txt)).
- Uses `CSSStyleSheet.replaceSync` + `document.adoptedStyleSheets` in `gui/src/app.js` (zero inline `<style>` or `style=` attributes, compliant with `style-src 'self'`) to render a forest-green municipal parks & recreation portal with a top utility/brand/navigation header, 2-column seasonal program registration view, 3-across court & reservation cards, availability pills, status badges, and responsive mobile stacking.
- Facility names are read dynamically from the seed via tool payloads (`facility_name` / `facilities`), eliminating hard-coded name mismatches.
- *Note on authenticated resident portals (`N/A`):* Household member editing, credit checkout, and private court-booking management sit behind resident sign-in on CivicRec / ActiveNet portals; those authenticated states are recorded as `N/A`.

## Ordered Workflow Walkthrough
1. **Seasonal Programs (`01-programs-catalog.png`)** — Displays 24-month catalog with real seed facility names (`Riverbend Aquatics Center`, `Pinecrest Outdoor Courts`, `Cedar Ridge Indoor Fieldhouse`, `Meadowbrook Community Gym`), open-seat badges, age bands, refund cutoffs, and credit/pass payment selection.
2. **Household & Passes (`02-household-passes.png`)** — Displays household members, signed waivers, active/expired facility passes, and inline `Save member changes` (`trailhead-rec.household.update_member`) controls.
3. **Enrollments & Waitlist Sequence (`03-enrollments-offer-pending.png` → `04-enrollments-accepted-transfer.png`)** — Shows Leo's pending 24-hour waitlist offer, accepts it cleanly (`Accept waitlist offer completed.`), and exposes program transfer & withdrawal controls with human-readable error banners.
4. **Courts & Bookings (`05-courts-bookings.png`)** — Displays upcoming reservations with local time formatting (matching schedules), `Cancel` / `Reschedule` restricted strictly to upcoming reservations (historical 2025 bookings display `Completed` with no Cancel action), and open slots.
5. **Mobile Responsive Layout (`06-mobile-programs.png`)** — Verified at `390×844` with zero console errors and zero internal-token leaks.
