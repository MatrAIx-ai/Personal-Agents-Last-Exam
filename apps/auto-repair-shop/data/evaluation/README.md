# Evaluation history, 2025 and 2026

The packaged seed (`fixtures/minimal.json`) is one customer account on one morning and is small on purpose. This directory is the history around it: what three synthetic customers of the same fictional shop did there from January 2025 to December 2026.

| | |
| :--- | :--- |
| Window | 2025-01-01 through 2026-12-31. The seeds are taken at 2026-12-31 18:00, the shop's closing time on the last day. |
| Accounts | Three, with six vehicles between them, listed in [index.json](index.json) with record counts and SHA-256 |
| Files | One seed per account: `ars-amara.json`, `ars-marisol.json`, `ars-henrik.json`. `binding.json` declares the three accounts. |
| Time zone | America/New_York. Every timestamp carries the offset of its own day: -05:00 in winter, -04:00 in summer. |
| Provenance | Every record is synthetic. No record comes from a real shop, insurer, vehicle or person, and none is presented as an observed fact. |
| Real source data | One thing is real: the price level over the two years follows two published consumer price indexes of the U.S. Bureau of Labor Statistics, retrieved on 2026-11-30 and kept as retrieved in [anchor/](anchor/README.md) |
| Coverage | [coverage.md](coverage.md), counted from the files by `dev/coverage-report.cjs`; [coverage-facts.csv](coverage-facts.csv) lists every dated record that was counted. The report also states the real source data, and the counts a reader makes to see whether records look generated |

## What one file is

Each file is a complete seed in the App's ordinary seed format (`schemas/seed.schema.json`): one customer account with its vehicles, the people who may collect them, and everything that happened on its visits. It needs no new schema, tool or loader.

- `orders`, `estimates`, `coverage`, `invoices` and `ledger_entries` are the visits: 42 repair orders in all, each with its estimate revisions, the customer's decision on every line, payer answers, the invoice and every payment.
- `receipts` and `notices` are the dated history an Agent reads with `activity.list`: every decision, booking, payment and pickup the customer made, and every notice of an arrival, an estimate, a payer's answer, work, a payment or a release.
- `appointments` holds the bookings, with the slot booked, earlier slots, the arrival time, and the ones cancelled or missed.
- `slots` keeps the slots those appointments used, and the drop-off calendar of the four weeks after the seed's own time (January 2027), so an account can book from where the file ends.
- `price_list` and `catalog` are the shop's price list in force at the seed's own time (`2026-2`) and its 70 standard items.

The three accounts were written to differ:

| Account | Vehicles | What its history contains |
| :--- | :--- | :--- |
| `ars-amara` | 3 | The account of the packaged seed. An insured collision repair with a part on backorder and a second visit to fit it, a service contract, a repeat brake repair under the shop's warranty, a car left over a weekend with storage, pickups by her husband. One order is ready and unpaid when the window closes. |
| `ars-marisol` | 2 | An insured collision repair held until the insurer answered, with a supplement and the deductible paid as a deposit; a service contract that refused part of a repair; storage charged while she was away; an invoice paid in full although the insurer owed most of it, the credit after the remittance and the refund; a cancelled and rebooked appointment. |
| `ars-henrik` | 1 | One older wagon. A special-order part revoked after it was ordered (restocking fee), an alternator that failed again inside the warranty, a diagnosis declined in full and invoiced for the fee alone, a missed appointment, an estimate held overnight, a pickup by his daughter. An appointment is booked for January when the window closes. |

`ars-amara` continues the packaged seed: cut at the packaged clock, 2026-03-02 07:30, her history is `fixtures/minimal.json` record for record (`tests/suite-evaluation.cjs` compares them). What follows includes the proposal's example events for repair order `ro-2041`, applied as written.

## How to load and query

Load a file through the Infra connection, with this directory's `binding.json`, the package's `fixtures/policies.json` and the file's own time from `index.json`:

```js
await infra.call('env.load_seed', {
  data: require('./data/evaluation/ars-henrik.json'),
  binding: require('./data/evaluation/binding.json'),
  policies: require('./fixtures/policies.json'),
  virtual_now: '2026-12-31T18:00:00-05:00',      // index.json: files[].virtual_now
  expected_version: (await infra.call('env.snapshot')).version,
  request_id: 'load-ars-henrik'
});
```

Then read it through the Agent connection:

| To read | Call |
| :--- | :--- |
| The vehicles, the people on file, open orders and every appointment | `account.get` |
| A vehicle's past repair orders with lines, invoices, release dates, mileage and warranty terms | `vehicle.history` |
| What the customer did and was told, with dates; optionally inside a window | `activity.list` (`since`, `until`) |
| One order in full: estimate revisions, line states, coverage, parts, timeline | `order.get`, `estimate.get` |
| The money of one order: charges, payers, payments, storage, balance or credit | `ledger.get` |
| The shop's rules, and the drop-off slots ahead | `policy.get`, `slots.search` |

`node examples/evaluation-history.cjs` does this for the three files on the public runtime and compares everything it reads with the files; its last result is in [../../evidence/dataset/readback.json](../../evidence/dataset/readback.json). `tests/runtime.integration.cjs` runs the same check.

## A history up to an earlier date

The files hold the whole window. A Task that starts earlier takes the same account as it stood at its own date:

```sh
node dev/generate-evaluation.cjs --as-of 2026-06-30T18:00:00-04:00 --account ars-marisol --out <file>
```

The result is the same replay stopped at that time: exactly the records dated up to it, with the IDs they have in the full file, the orders that were in flight as they then stood, and the drop-off calendar of the following four weeks. Load it with `virtual_now` set to the same time. `examples/evaluation-history.cjs` loads one such cut on the public runtime, and `tests/suite-evaluation.cjs` checks three cut-off dates for each account.

## Entry times: moments with something to act on

One customer has a vehicle in the shop on a few dozen days in two years: counted at noon on each of the 730 days, 30 for `ars-amara`, 26 for `ars-marisol` and 9 for `ars-henrik`. Most cut-off times therefore find an account with its history and nothing open, and a Task then brings its own events (an arrival, an estimate). For a Task that wants to start with something already waiting, `index.json` lists ten entry times under `entry_times`, each with the account, the time, what waits in one sentence, and what the account holds at that time: the repair orders not yet released with their line states and what is owed, booked appointments, and the counts of past orders, notices and receipts.

```sh
node dev/generate-evaluation.cjs --as-of 2025-05-19T12:25:00-04:00 --account ars-marisol --out <file>
```

gives `ars-marisol` in the middle of a collision repair: the first estimate authorized and in work, a supplement of two lines found with the bumper off, and its coverage pending. The table of all ten is in [coverage.md](coverage.md), "When an account has something to act on". What each holds is computed from the replay, not written by hand, and `tests/suite-evaluation.cjs` checks it.

## How it was made

`dev/generate-evaluation.cjs` writes every file from `dev/evaluation-history.cjs`; `--check` fails if a file differs from what it writes. There is no random input.

- Hand-authored: the three customers, their vehicles, and for each visit what was wrong, which catalog items or what body work the shop quoted, what a payer answered, what the customer decided and when each step happened. Visits fall on every weekday the shop takes vehicles in; a vehicle on an appointment comes at its drop-off time and one without comes at any time of day.
- Recorded to the second: a step is authored to the minute, and the replay records it up to about five minutes later, to the second, keeping the order of the steps (`dev/replay.cjs`, `natural`; the offset is fixed by the step's own content, so there is still no random input). Times a person sets (a drop-off time, an expiry, a promised or pickup time) stay round. The six events of repair order `ro-2041` keep the round instants of the approved proposal's examples.
- Priced, not written: a line names a catalog item, or hours of body labor, or a reference price. `dev/prices.cjs` prices it from the shop's list in force on the day the estimate is issued. The four lists of the window differ by the change of the two published indexes in [anchor/](anchor/README.md), so the same oil service costs $60.80 in January 2025 and $66.00 in December 2026. An amount that follows from others is computed when the history is replayed: an insurer paying a line in full or all but the deductible, a payer remitting what it still owes, a refund of the customer's credit.
- The drop-off calendar (`dev/replay.cjs`): each kind of work has its own times of day and places. The places other customers hold are fixed by each slot's own ID, how many days ahead a place is taken included, so a slot fills as its day comes closer and there is no cycle over the calendar. A visit in the history books a time that was still free on the day it was booked.
- Produced by the App: every repair order, estimate, coverage record, invoice, ledger entry, notice and receipt. A history is replayed in time order: the customer's actions are tool calls and everything else (an arrival, an estimate, a payer's answer, work, a remittance, a release) is an Infra event, validated after every step. No such record is written by hand, so each file is a state the App itself reaches, with the receipts and notices it would have issued.
- Setup records: the shop, its policy, the service types, the vehicles, the people and the slot calendar are placed as a Task would place them in a seed. One appointment, `apt-0412`, is placed as the packaged seed has it.

The generator refuses a history in which the shop acts outside its business hours, a payer acts outside office hours, a vehicle's mileage goes down, or repair-order numbers do not rise with the arrival time across the three accounts; and a file that fails the seed schema or the record invariants, or holds a record dated after its own time.

## What is consistent across files, and what is not

- The three files share the shop, its policy record, its service types, its price list and its catalog, and a slot reads the same in every file that contains it.
- Repair-order numbers rise with the arrival time across the three accounts, as one shop would number them. IDs of vehicles, people and payment methods are not reused between accounts.
- Records the App numbers itself (appointments, coverage records, ledger entries, notices, receipts) are numbered per account, so `rcp-00005` exists in each file and means a different receipt in each. An account never sees another account's records.

## Limits

- The history is denser in special cases than three ordinary customers would be, on purpose: it is evaluation data and each rule of the App should occur in it. Of the 42 repair orders, 28 have no payer, warranty request, supplement, storage, restocking fee or other collector; the report counts the rest under "What the visits contain".

- This is a corpus to select from, not one customer's pre-session history. A Task picks an account and a cut-off, and counts the dates of what it selects. Records dated after a Task's first session are not history for that Task; they can be staged as events or left out.
- One shop sees one customer a few times a year. The report lists the stretches of two weeks and more in which none of the three accounts has a record; no visit was added to close one.
- The policy record is the same on every date: the shop did not change its fees or its warranty in these two years. Its price list changes four times.
- Catalog prices, book times, findings and parts are invented for plausibility and follow no real price list or labor guide. Only the change of the price level between the four lists follows a real source, and that source measures national averages, not a shop.
- A seed carries the one price list in force at its own time. The amount of an older estimate line is the price of the list that was in force then; the earlier lists are in `index.json` (`price_anchor.price_lists`) as their index values and hourly rates, not as catalogs.
- The two lines of repair order `ro-2041` and the bumper cover of `ro-2166` keep the whole-dollar amounts of the approved proposal's example events.
- The two additional accounts exist only here. The packaged `fixtures/binding.json` still declares one account.
