# Delivery, settlement and material-claim presentation

Real Chrome 158.0.8127.108 against the historical Ruth account and the running Mendline Host. All records are synthetic fixtures.

Receipt cards distinguish the booked window, booking creation, actual collection and actual household delivery. Missing originals are labeled as missing at that particular delivery, with navigation to the same repair’s material claims. Financial records show actual line items, totals and settlement timestamps independently of physical delivery. Reopened claims retain both recovery receipts and their distinct claim cycles, IDs and timestamps; current resolution evidence is separate from historical delivery exceptions.

`presentation.json` records five passing check groups from `node apps/mendline/tests/receipt-presentation-browser.cjs`: exact timestamps and monetary totals against MCP records; unresolved material claims despite settled charges; two recovery cycles and reachable reopening; read-only browsing, reload, responsive fit and no browser errors. Fresh authenticated contexts were used at 320, 390, 768 and 1440 pixels. All four screenshots in `screenshots/` were visually inspected. This is desktop Chrome at narrow widths, not physical-device or screen-reader testing.

`business-browser.json` records all 23 passing checks from `node apps/mendline/tests/browser.cjs`, including actual claim reopening, separate recovery receipts, refund authorization versus settlement, exact-scope consent, expired quotes, cancellation and reassessment. These active flows are distinct from the historical presentation captures.

This evidence does not complete the original-platform layout comparison or establish reviewer acceptance.

## Keyboard follow-up

The presentation replay now uses only Tab and Enter after initial route loading to expand receipt references, financial record references and claim history; navigate from delivery to the same repair’s claims; and reach the reopening input and submit button. It checks a visible focus outline and viewport visibility for each disclosure, both recovery IDs, and the historical reopened entry. No click or programmatic focus is used for these actions. Reopening is not submitted in this read-only check; the separate business replay covers the actual state mutation. Final records must remain byte-equal to the initial business read. The four screenshots remain the preceding 390/1440 presentation capture; this follow-up does not regenerate or claim new screenshots.
