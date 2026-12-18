# Evidence index (skeleton)

Nothing here is verified yet. Required before /submit-implementation:
- Layout: `evidence/layout/` gui-layout-compare report (home, travel front,
  article, live, account, subscription, newsletters, saved; N/A with reasons
  where paid access is unavailable), pass = all pairs scored, average >= 0.5.
- Ordered start/action/result sequences per workflow incl. one error path each.
- Mail demonstrations: renewal reminder, price change, newsletter issue,
  breaking alert; initiating action, Messaging receipt, actual inbox record;
  duplicate event = one Mail record; missing recipient = rejected outcome with
  business change still committed.
- Correction before/after test: earlier revision readable, correction note and
  timestamp gated by availability, no later body under original date.
- Coverage report from `scripts/coverage.cjs` over delivered records.
- Commands with exact versions: business tests, browser tests,
  `npm run app:verify -- --app apps/america-daily --with examples/apps/mail`,
  repository `npm test`.
