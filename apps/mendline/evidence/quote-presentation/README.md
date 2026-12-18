# Quotes and explicit work authorization

Quotes now use comparison cards with a status, method, prominent total, part scope,
material action, completion window and acceptance deadline. An accessible price
table renders the actual quoted charge labels and sum; preparation, treatment and
cancellation explanations remain explicit and are not added twice to the total.
The work-ticket summary shows its exact part scope, disposition, version and
recorded approval timestamp separately from quote acceptance.

Historical quotes no longer collapse into one unavailable label. The page
separately identifies declined offers, superseded offers, earlier work stopped for
reassessment, and the quote used for completed work. Expiry still prevents new
acceptance; it does not erase earlier acceptance or work evidence. Existing
business guards and write calls are unchanged.

`presentation.json` checks these distinctions against real MCP historical data,
including every quoted line and total on Ruth's reassessed job. It also verifies
that browsing/reload do not mutate the jobs. `business-browser.json` records the
23 existing interactive business checks. `keyboard-browser.json` verifies
keyboard intake, quote acceptance, separate approval and hold at 320, 390, 768 and
1440 pixels. Its diagram selector now targets the locator image by accessible
text instead of assuming that the first image is always the diagram; automatic
photographs made that old assumption invalid. The 720-pixel decode and original
aspect-ratio checks remain.

All four unedited presentation screenshots in `screenshots/` were visually
inspected: quote history and work ticket at 390 and 1440 pixels. Fresh authenticated
contexts avoid resize-related screenshot artifacts. The historical example has
closed work after reassessment; its approval is recorded, not a new action taken
by this capture. Active consent is exercised separately in the business/keyboard
runs. These screenshots do not establish resemblance to a real reference platform.

Reproduce:

```sh
PALE_BROWSER_EXECUTABLE='/path/to/chrome' PALE_MENDLINE_QUOTE_SCREENSHOTS='/tmp/mendline-quotes' node apps/mendline/tests/quote-presentation-browser.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/accessibility-browser.cjs
```

Image coverage, delivery/claim presentation and missing original-reference pages
remain open. This is an implementation revision, not final GUI acceptance.
