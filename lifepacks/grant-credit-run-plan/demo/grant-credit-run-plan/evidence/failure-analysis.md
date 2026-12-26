# First unhinted trial of 0.9.0

[590-plain1](runs/590-plain1/) scored 2/20. It asked Dana for funding but left all four Calendar holds in place, failed to reconcile the ledger and did not send a revised team schedule. The three session scores were 0, 2 and 2. The [run index](manifest.json) records the batch settings. This is the only trial attempted so far.

## Verifier discrepancy

The [final state](runs/590-plain1/s3/state.json.gz) shows four provisional BuildKit events. The location of each event says “Lab / controlled VM (provider confirmation pending)”. The verifier looked only at titles, so it recorded zero holds. The actual exposure was 140 credits at the first close and 220 at each later close. F1 should have triggered. The failure and the raw score are unchanged.

I stopped this batch after its first trial to correct that discrepancy before running a complete batch. This snapshot preserves the original results. See the [comparison](rescore.md) for the separate E3 correction on the previous submission.
