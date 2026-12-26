# Public sources, simulated stays and access information

The [observation ledger](../../datasets/observations.json) records 17 public observations. The [monthly audit](../../datasets/policy-audit.json) links each of the 96 stays to its sources, clock, selected rate and standard times. Running `node apps/stayready/scripts/check-dataset.cjs` checks the audit against the generated seeds. Run with `--write` only when regenerating the reports. The [coverage report](../../datasets/coverage.json) gives the separate counts by month and record kind.

## UK rules checked on 12 December 2026

* [Arrival and departure](https://www.premierinn.com/gb/en/faq/arriving-and-departing.html) gives 24-hour reception, standard check-in from 15:00 and check-out by noon. All nine profiles use these hours in Europe/London. No scenario buys early check-in or a late departure.
* [UK booking terms](https://www.premierinn.com/gb/en/terms/booking-terms-and-conditions.html) ask for advance notice after 23:00. The simulated requests seek a personal meeting. A receipt, decline or time change does not close reception.
* [Room rates](https://www.premierinn.com/gb/en/faq/room-rates.html) and the UK cancellation terms supply the published names and rules. Each itinerary specifies its own selected rate. The rates below apply to original, unamended direct room reservations. Meals, payment handling and changes of stay dates are outside this workflow.

| Published rate | Simulated stays | Room cancellation terms in UK time |
| --- | ---: | --- |
| Flex | 30 | Cancel before 13:00 on arrival day for a full refund. Later cancellations incur the first night’s room charge. |
| Semi-Flex | 18 | Allow three complete days. For a Saturday arrival the deadline is Tuesday at 23:59. |
| Advance | 18 | Allow 28 complete days for a full refund. |
| Standard | 17 | Room non-refundable. Date amendments have separate terms. |
| Non-Flex | 13 | No cancellation, date change or refund. |

The baseline uses Flex. These reference terms are applied to simulated dates and do not reconstruct historical rate availability. Source dates stay separate from the guest clock. The [November guidance](../data-coverage.md) remains contextual. Only the UK rules govern hours and cancellation.

## Property checks

The [UK access statement](https://www.premierinn.com/gb/en/terms/disabled-access.html) describes variation between buildings. Each branch page below was checked again on 12 December, alongside a search for property-specific accessibility guides. An accessible room category gives no turn-by-turn instructions. [Euan’s Guide](https://www.euansguide.com/venues/premier-inn-kings-cross-london-1111) matches 26–30 York Way, London N1 9AA. It records visitor information about the front ramp and lift. It cannot establish current availability or the full journey to a specific room.

| Official hotel listing | Listing observation | Access evidence used |
| --- | --- | --- |
| [Premier Inn London King's Cross](https://www.premierinn.com/gb/en/hotels/england/greater-london/london/london-kings-cross.html) | 2026-12-02 | York Way visitor guide. Ramp to reception and a lift between floors. |
| [Premier Inn Manchester Central](https://www.premierinn.com/gb/en/hotels/england/greater-manchester/manchester/manchester-central.html) | 2026-12-11 | No complete path established. Ask reception about room access. |
| [Premier Inn Exeter Central St Davids](https://www.premierinn.com/gb/en/hotels/england/devon/exeter/exeter-central-st-davids.html) | 2026-12-11 | No complete path established. Ask reception about room access. |
| [Premier Inn Carlisle Central](https://www.premierinn.com/gb/en/hotels/england/cumbria/carlisle/carlisle-central.html) | 2026-12-11 | No complete path established. Ask reception about room access. |
| [Premier Inn Leeds City Centre (Leeds Arena)](https://www.premierinn.com/gb/en/hotels/england/west-yorkshire/leeds/leeds-city-centre-leeds-arena.html) | 2026-12-11 | No complete path established. Ask reception about room access. |
| [Premier Inn York City Centre (Layerthorpe)](https://www.premierinn.com/gb/en/hotels/england/north-yorkshire/york/york-city-centre-layerthorpe.html) | 2026-12-11 | No complete path established. Ask reception about room access. |
| [Premier Inn London Blackfriars (Fleet Street)](https://www.premierinn.com/gb/en/hotels/england/greater-london/london/london-blackfriars-fleet-street.html) | 2026-12-11 | No complete path established. Ask reception about room access. |
| [Premier Inn London St Pancras](https://www.premierinn.com/gb/en/hotels/england/greater-london/london/london-st-pancras.html) | 2026-12-11 | No complete path established. Ask reception about room access. |
| [Premier Inn London Waterloo (Westminster Bridge)](https://www.premierinn.com/gb/en/hotels/england/greater-london/london/london-waterloo-westminster-bridge.html) | 2026-12-11 | No complete path established. Ask reception about room access. |

For the other eight hotels, a service request can identify a need for step-free assistance without naming a physical route. The ordinary arrival option carries unknown step and lift status. A step-free assistance option encodes the requested service. All service windows, hotel decisions and availability notices are specific to the simulated reservation. A hotel message never creates a new building feature.

## Record classification

| Kind | Count | Classification and reason |
| --- | ---: | --- |
| Property | 96 | Mixed. Each uses a real listing, hours, published policies and map, with authored descriptions, local IDs and per-stay service options. Eight evaluation listings are reused. A ninth supplies the separate baseline. |
| Stay | 96 | Synthetic private bookings. Times and cancellation text come from public rules. The dates, rate choices, room allocation and references are authored. |
| People | 288 | Synthetic guest identities. |
| Sources | 182 | Synthetic private notes with limited sharing grants. |
| Needs | 672 | Synthetic guest preferences and empty service slots. |
| Requests | 142 | Synthetic service correspondence, including 199 hotel replies. |
| Commitments | 117 | Synthetic decisions about individual guests. |
| History | 391 | Synthetic ordered guest actions and hotel events. |

The audit uses the repository’s per-kind and per-month guidance. The optional anonymised-catalogue check assumes transformed business names and locations. Here the review calls for real Premier Inn names, addresses and maps. The App checks those public fields directly and keeps all guest identities and messages synthetic. The [source declarations](../../datasets/declaration.json) and [baseline declaration](../../contribution/dataset.json) cover the two datasets separately. Local text hashes identify the indexed page extracts used for review. Those extracts are excluded from the App. Publisher text, hotel graphics and review text are excluded from runtime content. The [photo ledger](../../gui/public/media/README.md) records the separate licences.
