# VowPlan wedding planning portal

Resettable one-wedding Environment app (approved proposal #345, commit 079ca4a): venue hold / prepared-confirmation booking (agent prepares; only the user confirm control in vp-venue-list/vp-vendor-list sends *.book with the prepared-confirmation ID/version; unconfirmed/stale/mismatched calls are refused), guests/RSVPs with dietary needs, budget ledger, timeline. Vendor cancellation releases its budget commitment and marks the timeline item needs-review. Mail 1.3.0 pinned; complete urn:pale:email-message:2 wire messages. Fictional data only; 20 one-wedding seed bundles under dataset/seeds/.

Run: `npm test`, `node examples/run.cjs`, `node scripts/coverage.cjs`, `node examples/mail-demo.cjs`. In a PALE checkout: `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`.
