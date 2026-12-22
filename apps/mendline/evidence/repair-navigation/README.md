# Distinguishable historical repair requests

The sidebar previously displayed only textile name and status, making repeated
visits look identical. Each entry now includes a stable customer-facing repair
reference and Eastern request timestamp, with newest requests first. The same
reference appears on the repair card and detail heading. Search accepts textile
names, references, source job IDs and request text; status filtering and an empty
result message support narrowing and recovering the list. Sidebar filters survive
selection and route changes within the page session. They are not saved across a
full reload. Existing main-list date/name sorting remains available.

`browser-routes.json` records real Chrome checks against all 30 Ruth jobs: unique
labels, actual chronological ordering, repeated quilt visits, reference lookup,
status filtering, empty-result recovery, keyboard selection, selected highlighting,
and routes with reload/back/forward. The separate `business-browser.json` retains
23 end-to-end business checks, including cancellation/reopening and quote expiry.

The three screenshots are unedited viewport captures from separate authenticated
browser contexts at 390, 768 and 1440 pixels. Fresh contexts avoid compositor
duplication observed after resizing the same browser page. These are local
implementation evidence, not paired original-site layout comparisons. Search
matches request text as well as names: a jacket request mentioning a quilt is an
intentional match. References distinguish the separate visits.

Reproduce from the repository root:

```sh
PALE_BROWSER_EXECUTABLE='/path/to/chrome' PALE_MENDLINE_LIST_SCREENSHOTS='/tmp/mendline-navigation' node apps/mendline/tests/browser-routes.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
```

This addresses the review's indistinguishable sidebar entries. Remaining image
coverage, reference-layout comparison and other implementation review requirements
are still open; no final acceptance is inferred from these checks.
