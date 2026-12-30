# Four-stage LibreBooking reference refinement

[Scope, screenshot pairs, versions, commands and behavior evidence](../../../../../docs/evidence/spacebook/gui-refinement/README.md). Source implementation `f3644b1`; candidate hash recorded in coverage and browser trace. App-local full-page create/edit forms and explicit cancellation summary; approved business scope unchanged.

* [Desktop report](desktop/report/index.html): 0.1979, fail, 4/4 scored.
* [Mobile report](mobile/report/index.html): 0.7251, pass, 4/4 scored.
* [Coverage and unmatched states](coverage.json).

Open HTML from a checkout. Actual DOM facts v9, pass mark 0.5, ceiling 0.97, unmodified comparison tool. Desktop 1360×900 and mobile 390×844; Node 22.16.0, public runtime 1.6.0, Chromium 141.0.7390.37. Reference role is ordinary public demo user; candidate is the isolated synthetic seeded employee. URLs/timestamps and screenshot paths are in coverage and linked workflow/browser reports. Reference settle: fonts ready plus 1200 ms, form initialization before entry; MHTML is outside the repo under /tmp/spacebook-refinement/mhtml-final.

Envoy employee views remain unavailable without an authorized organizational account. LibreBooking substitutes only for search results, entering details, edit form and cancellation confirmation. Remaining hold/atomic-history/fault states are unmatched behavior evidence. Reference substitution and final GUI acceptance remain pending.
