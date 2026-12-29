# Reviewer scroll regression evidence (December 27)

Reproduction: original app head `f0b678e6d9d7af2e07eb81f790dbacf0575e06ca` versus the revised app, using actual Chromium 151.0.7922.34 and separate local PALE Runtime 1.6.0/Core 1.2.0 state for each desktop/mobile viewport. No external service was changed.

- Load `data/evaluation-v1.json`; watch `R202611-15` for administrative updates and apply five distinct `civic311.case_admin_updated` events. Scroll to the last reminder and acknowledge it. The revised dashboard updates in place and shows Acknowledged; independent Core reads confirm precisely that one reminder was acknowledged. The scroll delta is 1 CSS px at the document's maximum after replacing the control on each viewport.
- In lookup choose Next cases and scroll to the row `R202610-08`. Opening the case starts at the top. Browser Back restores the exact prior URL, row, and scroll coordinate; Forward returns to the case at the top, and another Back/reload restores the same lookup position.

| Viewport | Before: lookup Back (px) | Fixed: lookup Back (px) | Before: acknowledge (px) | Fixed: acknowledge (px) |
| --- | --- | --- | --- | --- |
| 1280 × 850 | 1669 → 145 | 1669 → 1669 | 806 → 0 | 849 → 848 |
| 390 × 844 | 2704 → 363 | 2704 → 2704 | 1024 → 0 | 1067 → 1066 |

The retry regression also truncates a successful post-commit acknowledgement response and checks the retry preserves the exact request envelope, returns a duplicate receipt (no duplicate mutation), shows Acknowledged and keeps scroll (837→837 desktop, 916→916 mobile).

The screenshots are viewport captures, not mocked or reconstructed. JSON records the numerical scroll measurements, relevant URL, row position and Core-confirmed acknowledgement. The regression test is `tests/scroll-browser.cjs`. Runtime verifier on the final app code (before adding these evidence artifacts): 38/38 checks and 2/2 standalone stages on Node 24.24.0.

Additional regression gates passed: business tests 8/8; independent Core/MCP history, permissions, replay, acknowledgement and reset; existing activity and location browser scripts (both viewports); and the complete existing browser workflow on desktop and mobile (21 numbered captures, 22 supplemental captures, 22 verified coverage groups per viewport, no recorded browser errors). The supplemental retry-marker fix was exercised in the final targeted two-viewport run and the final mobile full workflow.
