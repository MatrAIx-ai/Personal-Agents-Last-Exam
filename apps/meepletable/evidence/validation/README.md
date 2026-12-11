# Validation

Integrated onto approved commit 8ad6b9c. Verified 2026-12-10: `npm --prefix apps/meepletable test` 6/6 pass; `npm run app:verify -- --app apps/meepletable --with examples/apps/mail` passed:true (all checks); `node apps/meepletable/examples/mail-demo.cjs` PASS with real Mail readback "MeepleTable game held" and duplicate publish duplicate:true; coverage script reports proposal counts and 24-month coverage; GUI renderer renders all 5 views. NOT yet run: layout compare, GUI control sweep/screenshots. Real picture/box-art collection pending (see assets/README.md).
