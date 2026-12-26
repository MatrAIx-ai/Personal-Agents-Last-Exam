# Validation

- `app-verify.json`: `npm run app:verify -- --app apps/chalkline --with
  examples/apps/mail` from the repository root — passed, including the
  default-seed load within the 2 MiB cap and the bundle/catalog checks.
- `control-sweep.json`: `python3 scripts/control-sweep.py` — every route
  opens with data and every write control is exercised (31/31 steps, no
  console errors, no failed requests), including the ordered demonstration
  in `evidence/demonstration/README.md`. The write steps assert the visible
  confirmation (log send/attempt, save note, unregister), not just the
  click.
- Business tests: `npm test` — 24/24, covering record consistency, the
  December-freeze/November-pass case, class-record capacity/prerequisite,
  second attempt at the same time, real names/prices, GUI shell, PDFs,
  bound-member scoping, non-certification classes, freeze plan eligibility,
  guest-pass entitlement and DST month-end expiry, derived guest-pass
  expiry, explicit competition category, notification outbox drain,
  generator determinism (no process-randomized `hash()`), terminal
  cancellation (unfreeze cannot reactivate), annual-prepaid early-cancel
  refusal, and the `chalkline.certification.expiry_sweep` scheduler tick
  queueing the certification-expiring notice exactly once, generated
  records obeying the App's own rules (terms, freeze windows, belay
  validity, month-end pass expiry, unique filled competitions), the
  published monthly cancellation terms, and readable empty-guest-name
  validation. Control-sweep
  write steps assert the visible confirmation (and, for the send note, the
  persisted value), not just the click.
- Ordered workflow: `node examples/run.cjs` (certifications, guest pass,
  December freeze, November redemption, Learn to Lead, event registration,
  second attempt) — output reproduced in the PR reply.
