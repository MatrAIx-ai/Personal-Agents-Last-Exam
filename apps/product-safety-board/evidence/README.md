# Evidence index (work in progress)

Verified today: dataset-level oracle checks (`node --test tests/`) and the
coverage script (`node scripts/coverage.cjs`) over the 6-record real sample.
Nothing else is verified yet. Required before `/submit-implementation`:
- Layout: `evidence/layout/` gui-layout-compare report (home, recalls list,
  recall detail, news release, warning, report form, alert sign-up; account
  pages redacted; My Products/registration/claims N/A with reason per
  `docs/gui-standard.md` section 3), pass = all expected pairs scored,
  average >= 0.5.
- Ordered start/action/result sequences per workflow incl. one error path
  each (search by model/UPC, save recall, add/register product, recall check,
  mark stop-use, submit report, subscribe, create/submit claim, non-matching
  claim, stale form conflict, reload).
- Mail demonstrations for the four notification kinds (recall alert, news/
  warning alert, report status, claim update): initiating event or GUI
  action, Messaging receipt, actual inbox record; duplicate event = one
  Mail record; missing recipient = rejected outcome with the business change
  still committed.
- Monthly coverage report over the delivered records (window
  2025-01-01..2026-12-31, zero-count months listed as gaps, never filled).
- Commands with exact versions: business tests, browser tests,
  `npm run app:verify -- --app apps/product-safety-board --with examples/apps/mail`,
  repository `npm test`.
