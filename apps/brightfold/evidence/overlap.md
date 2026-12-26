# Home-domain overlap check

**Checked 2026-12-02T04:35Z** (2026-12-01 in America/Los_Angeles), through the public GitHub REST API and `raw.githubusercontent.com`. For each neighbouring PR, the check read:

- the current head commit and labels;
- the delivered App's `tools.json` and `schemas/seed.schema.json` at that head.

It then searched the seed schema for the terms garment, detergent, turnaround, custody, invoice, laundry and care. The earlier check, at 2026-11-30T04:51Z, is superseded. Its SHAs are listed in the last column so the drift can be seen.

None of these PRs is merged. Public `main` at `a53babc328865678d04ca6d971ae7e4e0a3273ca` delivers only `apps/contacts`, `files`, `messages`, `notes` and `tasks`, plus the `examples/apps` `calendar`, `mail` and `lyra` (a cinema). No home-services, utilities or inventory App is delivered on `main`. Plan approval and a submitted implementation are not acceptance.

| Area | PR (state, labels) | Head repo, ref, SHA on 2026-12-02 | Delivered code inspected | Finding | Head on 2026-11-30 |
| --- | --- | --- | --- | --- | --- |
| Home services | [#5 Home Repair Slots](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) (open, `plan-approved`, `validation`) | `2018cx/Personal-Agents-Last-Exam`, `propose-home-repair-slots`, `64f6b1d16beef82c9bed2c2e0435ad114a625adc` | [`apps/home-repair-slots/tools.json`](https://github.com/2018cx/Personal-Agents-Last-Exam/blob/64f6b1d16beef82c9bed2c2e0435ad114a625adc/apps/home-repair-slots/tools.json), [`schemas/seed.schema.json`](https://github.com/2018cx/Personal-Agents-Last-Exam/blob/64f6b1d16beef82c9bed2c2e0435ad114a625adc/apps/home-repair-slots/schemas/seed.schema.json) | Still 8 tools: `list_slots`, `get_reservation`, `get_booking`, `select_slot`, `confirm_reservation`, `discard_reservation`, `reschedule_booking`, `cancel_booking`. The seed schema has none of the searched terms. It books a single repair visit, with no quote, garment, care, turnaround, custody or invoice. | `5b448cc50e3f9fae2ce06765cf4c5b0ed2e74c3d` |
| Utilities and home internet | [#170 Homegrid](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170) (open, `plan-approved`, `validation`) | `Oshikaka/Personal-Agents-Last-Exam`, `env/homegrid-utilities`, `8f370a180194d7b2838c1256a089d19e4e410811` | [`apps/homegrid/tools.json`](https://github.com/Oshikaka/Personal-Agents-Last-Exam/blob/8f370a180194d7b2838c1256a089d19e4e410811/apps/homegrid/tools.json), [`schemas/seed.schema.json`](https://github.com/Oshikaka/Personal-Agents-Last-Exam/blob/8f370a180194d7b2838c1256a089d19e4e410811/apps/homegrid/schemas/seed.schema.json) | Still 29 tools: service-order preview and create, appointment windows with capacity (book, reschedule, cancel), bills and payments, outages, equipment returns and notifications. The seed schema has none of the searched terms; utility `bills` are not service invoices. It remains the nearest neighbour for windows with capacity and preview-then-commit writes. | `8b9c31b60e058e616e3247b48cd909c692bda4d1` |
| Home inventory | [#31 Hearth](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/31) (open, `plan-approved`) | `nassimberrada/Personal-Agents-Last-Exam`, `household-simulation`, `a6d67ac95ddaa8e137b4e13a7e9a9b236330cd77` | [`apps/hearth/tools.json`](https://github.com/nassimberrada/Personal-Agents-Last-Exam/blob/a6d67ac95ddaa8e137b4e13a7e9a9b236330cd77/apps/hearth/tools.json), [`schemas/seed.schema.json`](https://github.com/nassimberrada/Personal-Agents-Last-Exam/blob/a6d67ac95ddaa8e137b4e13a7e9a9b236330cd77/apps/hearth/schemas/seed.schema.json) | Unchanged. 13 tools for property and room reads, item placement, storage, disposal, purchases and maintenance. The seed schema has none of the searched terms. Items stay in the home, with no outside service custody. | same |
| Garment repair (new since 11-30) | [#274 Mendline](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/274) (open, `plan-approved`, `validation`; Shopping & groceries + Home & utilities) | `XuanmiaoG/Personal-Agents-Last-Exam`, `environment/mendline-material-aware-repairs`, `c57646ec9c301f97d1278fb1eaf96357e92d006b` | [`apps/mendline/tools.json`](https://github.com/XuanmiaoG/Personal-Agents-Last-Exam/blob/c57646ec9c301f97d1278fb1eaf96357e92d006b/apps/mendline/tools.json), [`schemas/seed.schema.json`](https://github.com/XuanmiaoG/Personal-Agents-Last-Exam/blob/c57646ec9c301f97d1278fb1eaf96357e92d006b/apps/mendline/schemas/seed.schema.json) | 26 tools: textile intake, material-aware repair quotes and tickets, cases, and `return.book` with a free-form `{start, end}` window. The seed has items, jobs, assessment, refund and resolution specs; "invoice" is the only searched term present. No pickup reservation, no window capacity, no cleaning service, detergent or turnaround rule. It is the closest garment-custody neighbour, but it repairs rather than cleans, and its return has no coupled pickup. | not in the earlier check |

Two other Home & utilities PRs found by the same search were not inspected as overlap:

- #342 HarborHome apartment maintenance: proposal only, no label, no App code.
- #278 UnitHarbor storage rental: 27 tools for unit search, reservation, checkout, gate access and payments. Storage units are not a garment service.

A full-text search of PRs for "laundry" returns only #230 (this PR) and #274.

## What BrightFold adds

None of the four delivered seed schemas contains garment, care, detergent, turnaround, custody or laundry. Only Mendline has an invoice, and only Home Repair Slots and Homegrid have reserved windows. BrightFold's delivered code (this directory) adds the following:

- **Two coupled reservations per order.** Return eligibility derives from the pickup window plus a service turnaround and any later provider estimate (`src/terms.cjs`).
- **Garment-care choices.** Detergent is bound to the service, with a saved-preference read that is independent of each order.
- **A custody lifecycle that gates dispatch and the invoice.** Delay and closure release reservations and require rebooking. The event is rejected as a whole when a window is held by a dispatched order (`src/events.cjs`).
- **Stored quotes** bind owner, action, order revision and pricebook revision. They hold no capacity and are consumed on confirmation. Time and care changes keep the accepted price, item and service changes use current rates, and the closure exception survives the cutoff.
- **Exactly one simulated invoice** from the accepted price at delivery, and one fee record per cancellation.

Approval is non-exclusive, and none of these PRs blocks BrightFold.
