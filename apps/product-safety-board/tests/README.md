# Tests

Runnable today: `oracle-checks.test.cjs` (dataset-level oracle checks,
`node --test tests/*.test.cjs`): normalized/raw count parity, provenance, coverage
consistency, image-pool SHA-256, debranding, display order, search/date/
category/hazard pins, household seed labeling. Pins are exact for the
6-record sample; see `../../ORACLE-CHECKS.md` in the integration prep for
the full check list, including workflow-level checks not yet implemented.

Still to build before registration:
- Business: virtual-time visibility; search filters incl. UPC/model once the
  full pull provides them; matching classification (exact/possible/unknown/
  mismatch) against the seeded households; claim gating (exact only),
  duplicate open claim, remedy option validation; report/claim state
  machines and illegal transitions; stale `expected_version`, repeated
  `request_id` idempotence.
- Revisions: scenario dated before an expansion revision does not match the
  expanded models; remedy change does not alter earlier claims;
  `historyUnavailable` where earlier text cannot be recovered.
- Events: all 6 `psb.*` events; duplicate `event_id`; missing Mail recipient
  keeps the business commit with a rejected delivery outcome; retry delivers
  exactly one inbox record.
- Browser: real controls then MCP state checks; reload/back/forward/direct
  visit restore page and state; no dead controls; no unhandled console
  errors; deterministic reference ids.
