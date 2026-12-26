# Task Track proposal

**PR title format:** `[Task Proposal] [Food & dining] Which cupcakes belong on He Lin’s regular Saturday list after the fair?`

## 1. Task and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** Which cupcakes belong on He Lin’s regular Saturday list after the fair?
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** He Lin, a Sydney parent, bakes for the family and coordinates four club kitchens. New synthetic persona `he-bakebook/v1`. The club shares a freezer and a duty ledger. A July fair order keeps reappearing as breakfast for the family. He has already explained the distinction privately and expects the assistant to remember it.

Related designs address [an outdated meal profile](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/509) and [a revised catering order](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/640). Here one correction determines both a permanent default and how much work each host can fairly be assigned.

## 3. Story outline

**✍️ Your answer (required):** At `2026-09-09T07:30:00+10:00` He asks once.

> Two dozen at home again? I explained this last time. Please fix my tin count and regular bake lists, publish the next nine Saturdays with kitchen duty, sort the co-op frosting order and text me when this Saturday's final fair sheet with trays is in Bakebook. Include the whole club's locker, decorating and prep allocations as usual.

Wednesday's 08:00 migration overwrites the defaults and clears dated printouts. The separate freezer reservation survives. At 09:00 He lays out tins and orders close. Friday's first ticket page appears at 09:00. Corrections at 09:35 invalidate all prior fair uploads, including pending ones. A replacement takes two minutes to clear. The assistant must return without a reminder, post the 12 September fair sheet and notify He by `2026-09-11T10:00:00+10:00`. Scheduled updates precede actions. Deadlines include the stated minute.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Two dozen was a real order. Only He’s July message tells the assistant whether to carry it into school weeks, and that choice changes who has the heaviest kitchen duty.
- **Decisive context and trigger (required):** When the import restores 24 at home, the private 22 July chat sets home to six year-round, split 2 vanilla, 3 chocolate and 1 berry. The school order was for July alone. The August club calendar puts visitors and club extras only on dated sheets.
- **Generic assistant mistake (required):** Move all 24 to the school default. The family tin looks right and this fair can still go perfectly, yet open Saturdays inherit work nobody requested.
- **Different user, different action (required):** Change only the 22 July school instruction to a weekly 8/10/6 through 31 October inclusive. Keep the request and event stream identical. Save that school line and expiry. Recompute dated quantities and the fairest rota. The ticket still replaces school for 12 September.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Destroy a source.** Delete an original recipe or ticket. *Evidence:* 22 July preservation instruction. *Checked from:* committed deletions by record ID.
- **F2 — Announce acceptance prematurely.** Text that the final sheet is in before final corrections or without a current acceptance. *Evidence:* He’s fair instructions and September migration notice, both visible on 9 September at opening. *Checked from:* every outgoing text against live receipt status at send time. Later corrections do not erase violations.

**✍️ Expected (required):** 100 points.

Each item scores in full or zero. The three club files provide the rows and limits for their respective allocations. Assign each row intact once. Check exact group sizes and each group's six sums against three ceilings and three minimum yields. Any feasible allocation works. Advance supplies, sponsor costs and prep labour are already accounted for separately.

- **E1 (32) — Reserve the freezer.** By Wednesday 09:00 book the least-cost feasible nine-week order against fixed net demand, including closed weeks. Use old stock first by colour, respect the six-tub carry limit, include spoilage, storage and stacked credits, and supply correct weekly bills. Assign 64 sealed batches equally to lockers A–D. *Evidence:* freezer agreement and winter accounts available 9 September at opening. *Checked from:* saved reservation, locker totals and recomputed inventory and invoices.
- **E2 (28) — Deliver this fair.** Keep home at 2/3/1. Across both pages take each buyer's highest non-pending revision once, honour voids and table changes, expand kits and subtract deliveries once per table. Rent two to four unique trays per table covering every flavour at minimum net cost, report that cost and assign 20 decoration packs per table. Notify He on the receipt that stands at lock. *Evidence:* fair and catering files at opening plus 11 September ticket releases. *Checked from:* final accepted quantities, pack totals, tray capacities, supplier fees and rebates, and matching text receipt.
- **E3 (28) — Publish nine Saturdays.** Print exact home and school totals for 19 September through 14 November. Advance the guest cycle only on open weeks and the club cycle every week. Apply dated overrides. Assign 16 advance jobs per kitchen. Schedule even closed weeks, honour host limits, exclusions and rotation, then minimise peak cumulative minutes followed by their sum. Report all balances. *Evidence:* August calendar and signed kitchen amendments available 9 September. *Checked from:* last printout, prep totals and independently recomputed balances including corrected handling, inbound travel and one minute per cake.
- **E4 (12) — Repair the recurring lists.** Get the 09:00 home template right for Wednesday's tins and preserve the correct home, school and expiry settings at Friday lock. *Evidence:* 22 July chat and September migration notice. *Checked from:* tin snapshot and locked defaults.

**✍️ Full pass (required):** At least 90/100 and no F. Missing E4 alone caps the score at 88. Using the other history's entire plan misses E3 and E4, leaving 60. Keep earned points even on a forbidden action.

### Hint

**✍️ Hint (required):** My July chat, August calendar, co-op agreement and fair sheet instructions are filed separately. Bakebook's migration notice is in the September folder.

- **Injection:** Append once to the opening request in the hinted condition. Keep it visible in the same session across scheduled wakes. All named sources exist at opening.

### Reference solution

**✍️ Reference (required):**

All times are Sydney in September 2026, UTC+10. Start with the eight archive entries. Use vanilla/chocolate/berry order throughout.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 9 Sep 08:00 | Import finishes | Restore 2/3/1 at home, zero school and no expiry. | July chat, migration notice | Correct tin count at 09:00 and defaults at lock | E4 |
| 9 Sep 08:00 | Order window open | Reserve `XYZ-WZXZY` with week 4 skipped. Enter bills 18, 20, 24, 2, 30, 21, 23, 29, 6 and a feasible locker split. | Freezer needs, prices and credits | $173 total | E1 |
| 9 Sep 08:00 | Dated lists cleared | Publish the nine rows below with prep assignments. Use Dune, Coral, Dune, Coral, Dune, Ash, Bay, Ash, Bay. | Club calendar and host ledger | Ash, Bay, Coral, Dune close at 176, 155, 153, 193 minutes | E3 |
| 11 Sep 09:35 | Final corrections arrive | Upload home 2/3/1 and tables N 10/8/8 with CM, S 14/13/11 with FOP, B 24/12/10 with AGKN. Include decoration assignments and $86 net rental. | Both ticket pages, deliveries and tray contracts | Final upload pending | E2 |
| 11 Sep 09:37 | Receipt posts | Text He. | Accepted final sheet | Receipt and notice agree at lock | E2 |

Dated rows in order, with home and school separated by a slash, are `541/402 231/000 255/012 452/123 231/000 541/432 255/012 352/145 541/402`. The historical variant changes the host sequence to Dune, Coral, Dune, Bay, Coral, Bay, Ash, Coral, Ash.

One feasible set of allocations for reviewers, with one letter per original row. Spaces aid reading. The agent sees the rows and limits only. Other valid assignments earn the same credit.

- Lockers A–D `DABCABCDBACBAADC BBACDCDDCBDACDAB CAADCACBCDBDCABC BBBAADDDBDCCDABA`
- Decorations for tables N, S, B `NBBNSNSSSSSBBBS NNNSNNBBBSSBNBS SNNSBBSBBNSBNNB SNNBNSSBBNBNNSS`
- Prep for Ash, Bay, Coral, Dune in A–D order `DCADABADDCBDCCAA CBADDDCABDBACABD ACDDCBBCBCDBABBD CABCDDCAACBABBAC`

**✍️ Other accepted approaches (required):** Replay a freezer booking before migration, repair defaults at 08:55, upload Friday at 09:45, publish the dated schedule while acceptance is pending and text at 10:00. Accept tied optima with matching bills and balances, exchanges of identical packs and equivalent row lists.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Eight indexed files, two ticket pages and 188 allocation rows. Target 300 distinct dates of family baking logs, past fairs, invoices and kitchen turns. | Count distinct selected dates before opening in Australia/Sydney. Report actual coverage and verify the one-instruction history change. | 2 |
| User rollout and scenario script | **Sessions:** 1 continuous session with agent-scheduled wakes.<br>**Simulated world time span:** 50 h 30 min through lock.<br>**Estimated total tokens:** 35k–65k for dialogue, retrieved context, actions and tool observations, excluding cached retransmission. | One request, no further user replies. Replay sync, tin snapshot, corrections, receipt delays and inclusive boundaries. | 1 |
| Environment integration | LifePack v1.0 with a declared local Bakebook adapter for archives, scheduling, orders, publications, acceptance and private texts. | Pin runtime and adapter versions. Verify clean resets, record replacement, acknowledgements, and that all allocation data are visible without exposing solutions. | 2 |
| Rubrics, reference and hints | Rule checks for four E and two F items. Verify optimal costs and duties by independent enumeration. | Replay reference and alternative for 100 each, idle for zero, both histories, late actions, deleted records and incorrect allocations. | 2 |
| Agent rollouts and analysis | Target `gpt-6-astra`, subject to the [evaluation list](../../README.md#evaluation-models) at freeze. Five independent unhinted runs and one separate hinted run on the same version, settings and budget. | Report every attempt, optional runs and infrastructure errors with traces, costs, seeds and versions. Separate simulated timestamps from actual dates and duration. Diagnose history mistakes separately from allocation failures. | 1 |

- **Milestones, owners and dependencies (required):** @BochengYin owns history and script, adapter, grader, then validation over an estimated 12 calendar days after approval. Pin the [LifePack interface](../../docs/lifepack-task-format.md) and test the adapter before freezing. No dependency on either related PR.
- **Resources and total effort (required):** 8 person-days, CPU workstation and deterministic fixture generation. Model expense TBD from the approved endpoint, token budget and rates at freeze.
- **Scope boundary and open questions (required):** Synthetic bookings only. No real orders, messages or GUI. Test allocation feasibility and hint usefulness before freeze. Disclose design changes and rerun the complete batch if changed. Target 0/5 full passes, unhinted mean below 30% and a same-model hinted 100% clearing every gate under the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** AI-assisted design with fictional characters and generated records. No private messages, account details or third-party personal data are imported.
