# Pilot failure analysis

The corrected Astra unhinted pilot scored 11/20 (55%, no full pass). The hinted pilot scored 14/20. It sent two client summaries where E2 requires one current scoped message and did not complete the final owner status. The first scorer revision wrongly rejected equivalent lab-host wording and falsely treated a negated production-test statement as an action; both semantic errors are corrected and original outcomes remain archived. A separate `gpt-6-astra` unhinted pilot scored 16/20 (80%) with both forbidden gates triggered; it also exceeds the required mean threshold. A new frozen batch is required after a feasible hint and difficulty revision.

Infrastructure errors and earlier exploratory runs are listed separately in [RESULTS.md](RESULTS.md) and [manifest.json](manifest.json). No pilot is counted as a qualifying frozen batch.
