# Lyft rider workflow audit

## Evidence and limits

[Lyft's public rider entry](https://ride.lyft.com/) led to the [phone entry page](https://www.lyft.com/ride-with-lyft). The local preview follows its desktop two-column layout, phone field and lower navigation area. It uses a licensed car image, a fixed fictional number and a demo continuation button. It omits marketing navigation, tracking and authentication. No real phone number or verification code is required.

Authenticated layout comparison is **N/A**. No signed-in reference session or live trip was available. The public help articles below describe rider workflows, often in the mobile app. They support behavior checks only. The local screenshots show the simulator, and cannot establish production web layout parity.

## Findings and local changes

| Workflow and public reference | What changed locally | Remaining difference |
| --- | --- | --- |
| [Request a ride](https://help.lyft.com/hc/en-us/all/articles/115013079988-How-to-request-a-ride) | The final pickup review accepts a short note. Editing the pickup or retrying rechecks the chosen product and visibly explains a fallback. A quote alone never books a ride. | Pickup and destination selection snap to provisional locations. No gate messages or real location feeds. Notes are stored on the trip and omitted from downloaded receipts. |
| [Ride types](https://help.lyft.com/hc/en-us/all/articles/115012927427-Lyft-ride-types-overview) and [price estimates](https://help.lyft.com/hc/en-us/all/articles/115013080308-How-to-estimate-the-cost-of-a-Lyft-ride) | The status card uses elapsed virtual time after matching and departure. All six options share eligibility and price calculations with MCP. | Rates, capacity, pickup intervals, option availability and product images are simulator choices. The price responds to local time and supply. Live traffic, GPS and production driver feeds are absent. |
| [Scheduled rides](https://help.lyft.com/hc/en-us/all/articles/115013078668-Scheduled-rides-for-riders) | Schedule from ride selection, find the upcoming ride in history and edit its pickup through the one-hour boundary. Edits leave the original quote intact. Dispatch, cancellation cutoff, month filters and receipts follow the last accepted time. | One unfinished trip per account. The 30-minute minimum, fixed fare on edits and compressed clock are local choices. Airport flight tracking, reminders and pickup guarantees are absent. |
| [Cancellations](https://help.lyft.com/hc/en-us/rider/articles/115012922687-Cancellation-policy-for-passenger) | A retry after failed dispatch or driver cancellation keeps eligible preferences. The UI can return to the active ride from a historical trip. | The flat $5 and fixed time thresholds are simplified. Lyft describes conditional fees involving matching and arrival, particularly for reservations. No no-show adjudication, repeated-cancellation rule or emergency cancellation after pickup. |
| [Tips](https://help.lyft.com/hc/en-us/all/articles/115013081368-How-to-tip-your-driver) | Completed trips accept one optional post-payment tip within 30 days. The simulator applies both the $50 and 200% caps. Receipt lines and history totals agree with MCP. | No default tips, real transfer, cash handling or emailed link. |
| [Receipts](https://help.lyft.com/hc/en-us/all/articles/115012925627-How-to-dispute-a-fare) | Export selected receipts across pages as one printable local report. Guest phone numbers and pickup notes stay out of the report. | No email delivery, fare disputes, lost-item support or external payment reconciliation. |

## Additional workflow checks

| Reference | Local coverage | Remaining difference |
| --- | --- | --- |
| [Stops](https://help.lyft.com/hc/en-us/all/articles/6194237437-Fees-at-stops) | A planned stop adds two directed legs, a waiting phase, an upfront fee explanation and a separate waiting line on the receipt. | One stop before booking with fixed 90-second dwell. No early termination, waivers or adding stops after dispatch. |
| [Pricing and destination changes](https://help.lyft.com/hc/en-us/rider/articles/115012925707) | The city clock and supply affect the preview. During a ride, the new destination requires confirmation of the recalculated total. The original quote is preserved. | Fixed simulation rates. Rerouting uses intersections of frozen paths. It cannot infer current traffic, turn restrictions or closures. |
| [Driver ratings](https://help.lyft.com/hc/en-us/all/articles/115013079948-Driver-and-passenger-rating) | The trip distinguishes automatic five stars from the rider's own rating and feedback. | No driver-side review, aggregate score, support escalation or pairing restriction. |
| Offline tracking | A simulated vehicle follows recorded road geometry. The map and MCP use the same clock and route. Riders can choose a point by dragging and confirming the nearest supported place. | No real driver, device location or arbitrary map address. |

## How to verify

Run the [verification commands](README.md#local-verification) from the repository root. The test reports and screenshots stay under the ignored local directory `.artifacts/lyft/`.

- `tests/business.test.cjs` covers settlement, cancellation boundaries, rejected edits, malformed records, calendar-month changes, tip limits and the ten geography bundles.
- `tests/journey-integration.cjs` checks all ten cities from peak-hour comparison through a planned stop, route revision, completion, rating, receipt and reset.
- `tests/motion.cjs` exercises map drag selection and the automatic driver in an isolated Chicago session.
- `tests/rider.cjs` checks the Chicago desktop and mobile flows, product selection, cross-page exports, receipt privacy, tipping, MCP agreement and reset.
- `tests/booking-integration.cjs` edits and replays a scheduled guest ride in each city. It checks dispatch, the final receipt and deterministic reset.
- `tests/requirements-integration.cjs` checks ride requirements in all ten cities.
- `tests/city-scenarios.cjs` runs completion, free cancellation, paid cancellation and unavailable-then-retry twice per city. Driver cancellation is a separate business test.

The geographic pilot includes 614 provisional places and 37,244 directed routes. It cannot establish legal curb access. All passenger records are synthetic. For asset attribution and data scope see the [credits](gui/credits.txt) and [dated anchors](data/history/reference-anchors.json).
