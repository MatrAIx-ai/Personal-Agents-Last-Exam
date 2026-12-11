# Validation

- `npm --prefix apps/vowplan test`: 6/6 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`: passed:true.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, real Mail readback "VowPlan venue booked", duplicate publish duplicate:true.
- `node apps/vowplan/scripts/coverage.cjs`: 20 bundles, 1,160 guests, 768 RSVPs, per-bundle + union month tables.
- GUI renderer renders all five views. Layout-compare measurement, control sweep screenshots, and 48 real static pictures remain outstanding (see evidence/layout).
