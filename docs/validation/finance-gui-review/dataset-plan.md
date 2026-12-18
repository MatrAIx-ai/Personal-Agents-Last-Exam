# Proposed Finance evaluation dataset

## Records and dates

- Add a versioned synthetic customer history for 2025-01-01 through 2026-12-31. Generate dated income, recurring payments, owned-account transfers, whole-share trades, fees and failures. Reconcile opening cash and holdings with the ledger at each scene boundary. Keep account history separate from expected payments and future events.
- Add a separate market-history source for the same window. Record available and observed timestamps for each quote and price bar. If source terms permit reuse, record a public market sample from around November 2026 as a real anchor. Record its URL, collection date, represented dates and hash. Label the generated periods as synthetic. Agree the source and redistribution terms before adding collected data.
- Deliver a loadable evaluation dataset and retain the small runnable scenes as smoke fixtures. Build each scene from records available at its start time. Keep later customer events for the runner to deliver. Check the maximum seed and response sizes with the public runtime.

## Validation

1. Report monthly counts by source and record type in `America/Los_Angeles`. Report real and synthetic counts, deduplicated activity dates, date fields, file hashes and gaps. Count customer transactions independently of market bars.
2. Load each supported seed with `env.load_seed`. Read customer transactions with `finance.transactions.list` and market history with `finance.market.get`. Compare the returned record IDs and values with the input at the same virtual time.
3. Reconcile balances and holdings. Verify that older records stay visible as the clock advances and that future records stay out of the initial scene.

The [current coverage report](history.json) describes the bundled scenes. Please confirm the scope and market source for this dataset milestone.
