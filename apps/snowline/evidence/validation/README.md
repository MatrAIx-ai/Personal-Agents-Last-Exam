# Validation

Commands (Node 24, runtime 1.6.0 / Core 1.2.0 / Mail 1.3.0):
- `cd apps/snowline && npm test` — business tests (pass purchase/change/cancel
  and refund policy, lesson covering-pass/capacity/lift rules, atomic rental
  move refusal, lift events, warning exactly-once Mail and at_risk clearing,
  month filter/pagination, dataset counts/provenance, GUI escaping).
- `node examples/run.cjs` — ordered walkthrough with the warning Mail.
- `node scripts/coverage.cjs` — dataset coverage counts.
- `npm run app:verify -- --app apps/snowline --with examples/apps/mail` —
  public-runtime MCP verification (read + write cases, scenario event).
- `node apps/snowline/examples/mail-demo.cjs` — real Mail delivery + duplicate.
- `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/snowline`
  — real-share report by kind/month, leak scan, drawn examples.

Results are recorded in `evidence/README.md` at the submitted commit.
Not run: layout comparison against live reference pages (see
`evidence/layout/README.md`); Web Host browser control sweep (controls are
exercised through the render/control code and candidate screenshots; a
Playwright sweep remains follow-up).
