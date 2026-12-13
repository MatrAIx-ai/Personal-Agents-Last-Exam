# Product Safety Board (work in progress)

Fictional federal consumer product safety agency website mimicking cpsc.gov.
Proposal: PR #422 (plan-approved 2026-12-07, DavidZWZ; v1 due 2026-12-21
15:06 PST). The agency name and seal of cpsc.gov are not used anywhere.

**Status: work in progress, pushed early.** This package contains everything
real that exists now, honestly labeled. It is not yet a runnable v1 and must
not be registered with `/submit-implementation` until the gaps in
`../../GAP-REPORT.md` are closed.

What is real here:
- `dataset/` - 6 real recall records (all RecallDate 2026-12-03) from the
  CPSC Recall Retrieval Web Service, raw monthly file kept verbatim, 13
  firm-supplied photos in a SHA-256-pinned image pool, 6 generated household
  seeds (labeled generated), coverage accounting with gaps stated.
- `gui/index.html` - the standalone single-file frontend (hash-routed,
  debranded at render time, sample data embedded, zero network requests).
- `tests/oracle-checks.test.cjs` - runnable dataset-level oracle checks
  (`node --test tests/*.test.cjs`), `scripts/coverage.cjs` - runnable coverage report.

What is skeleton or missing:
- MCP business logic (`plugin.cjs`, `service.cjs` throw / export nothing;
  the 39 `psb.*` tools in `tools.json` are declared from the approved
  proposal, not implemented).
- Matching/claims, Mail publisher, event handlers, Web Host GUI wiring.
- The full 2025-01-01..2026-12-31 dataset (about 965 records); the full API
  pull is pending an agreed format spec. Current coverage is a 6-record
  dated sample and says so everywhere.

Docs: `../../SPEC.md`, `../../FUNCTIONS.md`, `../../INVENTORY.md`,
`../../GAP-REPORT.md`, `../../PUSH-CHECKLIST.md`.
