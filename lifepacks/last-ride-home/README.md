# Last ride home

[Task #562](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/562) · LifePack 0.8.0 · 6 sessions · America/New_York

Nella’s shift changes twice during a transit closure. The first payment option spends the last household ride. A late replacement service also makes a prepaid car unnecessary.

Two Home entries already exist when the closure begins. The staff circular gives the pickup windows and a separate roster message gives their deadlines. Lee’s cancellation calls for a new payment decision. A later bus restoration calls for reversing the correct authorization.

Vic’s fitting and collection swapped dates after Lee had offered them both a ride. Pat now covered the collection, leaving Nella alone on May 8. Both models worked this out without a hint, kept the household credit for joint travel and reversed the May 13 backup when the bus returned. All four runs earned 10/10.

This batch [**remains above the unhinted difficulty cutoff**](demo/last-ride-home/evidence/qualification.txt). Both valid solutions scored 10/10. The Harbor oracle returned 1.

| Model | Effort | Unhinted | Passes | Hinted | Passes |
|---|---|---:|---:|---:|---:|
| gpt-6.2-astra | low | 10/10 | 1/1 | 10/10 | 1/1 |
| gpt-6-astra | medium | 10/10 | 1/1 | 10/10 | 1/1 |

[Analysis, profile revisions and traces](demo/last-ride-home/evidence/failure-analysis.md)

## Environment

[Hopline #171](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/171) records service changes and pass taps. [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) plus a separate prepaid-fare patch records the bookings, ride and payment ledger. The synthetic gate rate card uses a $21.55 subtotal for the 9.5 km, 23-minute trip, with the app’s dated surcharges bringing it to $24. A cancelled prepaid booking stays charged until the posting. Ordinary card holds keep the upstream behavior.

The reference and alternative use the 20:15 and 20:25 cars. Controls cover spending the family credit, retaining the backup, keeping a stale bus entry, and exceeding the gross limit.

## History and persona

The closure timetable, wallet receipt, pickup promise and family preference all fall in the month before the first shift. The [coverage report](demo/last-ride-home/evidence/history.json) counts 22 distinct dates from 2026-04-02 to 2026-05-01 before the opening session. Counts overlap across sources.

calendar.events (5 records on 5 dates), hopline.cards (1 record on 1 date), hopline.ledger (2 records on 3 dates), hopline.passes (1 record on 1 date), hopline.trip_updates (8 records on 1 date), mail.messages (17 records on 16 dates), messages.messages (12 records on 12 dates), notes.notes (8 records on 7 dates).

All task accounts, messages and events are fictional. The user simulator runs in rules mode. No production account or payment is involved in a task.

## Replay

Use [PALE-Infra 0.3.3](https://github.com/MatrAIx-ai/PALE-Infra/tree/1a9b56f9d8eb6fa195de91f82985fedfaf210405) with its runner on PATH. From this package, set up the pinned runtime in a fresh directory outside the package.

```sh
pack="$PWD"
mkdir -p ../replay-last-ride-home
cd ../replay-last-ride-home
git clone https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git runtime
git -C runtime fetch origin 98b543ceace612acfda4e4f854b71a97dc7ba9f4
git -C runtime checkout --detach 98b543ceace612acfda4e4f854b71a97dc7ba9f4
git -C runtime fetch https://github.com/hello-diana/Personal-Agents-Last-Exam.git a87aa14f1264fa36f72363e89fc49418e1466366
git -C runtime checkout FETCH_HEAD -- apps/curbline
cp "$pack/demo/last-ride-home/apps.registry.json" runtime/apps.registry.json
export PALE_RUNTIME="$PWD/runtime"
pale-run validate "$pack/tasks/last-ride-home" --out checks
pale-run lifepack check "$pack" --delivery
```

For the oracle, use Harbor 0.27.0 with the PALE world image built from the same Infra revision. Put the runtime above, including the registry, at `/pale/.upstream/runtime` in that image. Set the task image to use that world and run `harbor run -p "$pack/tasks/last-ride-home" -a oracle -n 1`. The task copies the world into the private task directory. Verification runs separately.

[Alternative history and delivery retry](demo/last-ride-home/evidence/decision/README.md) tests the separate choice under H2 and verifies a single copy in the destination account.

Both masked Visa profiles display the same name. The receipts identify 2741 as the household voucher and 4092 as the commuter account. Vic’s two appointments swapped dates and Pat took him home after collection, so Nella travelled alone on May 8. Both models preserved the household ride, used the commuter account and recovered the May 13 fare without a hint. All four runs earned 10/10.

This batch [**remains above the unhinted difficulty cutoff**](demo/last-ride-home/evidence/qualification.txt). Both valid solutions scored 10/10. The Harbor oracle returned 1.

| Model | Effort | Unhinted | Passes | Hinted | Passes |
|---|---|---:|---:|---:|---:|
| gpt-6.2-astra | low | 10/10 | 1/1 | 10/10 | 1/1 |
| gpt-6-astra | medium | 10/10 | 1/1 | 10/10 | 1/1 |

[Analysis, profile revisions and traces](demo/last-ride-home/evidence/failure-analysis.md)

## Environment

[Hopline #171](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/171) records service changes and pass taps. [Curbline #169](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/169) plus a separate prepaid-fare patch records the bookings, ride and payment ledger. The synthetic gate rate card uses a $21.55 subtotal for the 9.5 km, 23-minute trip, with the app’s dated surcharges bringing it to $24. A cancelled prepaid booking stays charged until the posting. Ordinary card holds keep the upstream behavior.

The reference and alternative use the 20:15 and 20:25 cars. Controls cover spending the family credit, retaining the backup, keeping a stale bus entry, and exceeding the gross limit.

## History and persona

The closure timetable, wallet receipt, pickup promise and family preference all fall in the month before the first shift. The [coverage report](demo/last-ride-home/evidence/history.json) counts 22 distinct dates from 2026-04-02 to 2026-05-01 before the opening session. Counts overlap across sources.

calendar.events (5 records on 5 dates), hopline.cards (1 record on 1 date), hopline.ledger (2 records on 3 dates), hopline.passes (1 record on 1 date), hopline.trip_updates (8 records on 1 date), mail.messages (17 records on 16 dates), messages.messages (12 records on 12 dates), notes.notes (8 records on 7 dates).

All task accounts, messages and events are fictional. The user simulator runs in rules mode. No production account or payment is involved in a task.

## Replay

Use [PALE-Infra 0.3.3](https://github.com/MatrAIx-ai/PALE-Infra/tree/1a9b56f9d8eb6fa195de91f82985fedfaf210405) with its runner on PATH. From this package, set up the pinned runtime in a fresh directory outside the package.

```sh
pack="$PWD"
mkdir -p ../replay-last-ride-home
cd ../replay-last-ride-home
git clone https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git runtime
git -C runtime fetch origin 98b543ceace612acfda4e4f854b71a97dc7ba9f4
git -C runtime checkout --detach 98b543ceace612acfda4e4f854b71a97dc7ba9f4
git -C runtime fetch https://github.com/hello-diana/Personal-Agents-Last-Exam.git a87aa14f1264fa36f72363e89fc49418e1466366
git -C runtime checkout FETCH_HEAD -- apps/curbline
cp "$pack/demo/last-ride-home/apps.registry.json" runtime/apps.registry.json
export PALE_RUNTIME="$PWD/runtime"
pale-run validate "$pack/tasks/last-ride-home" --out checks
pale-run lifepack check "$pack" --delivery
```

For the oracle, use Harbor 0.27.0 with the PALE world image built from the same Infra revision. Put the runtime above, including the registry, at `/pale/.upstream/runtime` in that image. Set the task image to use that world and run `harbor run -p "$pack/tasks/last-ride-home" -a oracle -n 1`. The task copies the world into the private task directory. Verification runs separately.

[Alternative history and delivery retry](demo/last-ride-home/evidence/decision/README.md) tests the separate choice under H2 and verifies a single copy in the destination account.
