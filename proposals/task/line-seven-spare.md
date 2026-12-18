# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Anas Bedraoui (@AnasBedr)
- **Short task title (required):** Choose a belt drive for Line 7 without breaking a shared spare agreement
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

✍️ **Your answer (required):** Tomas Vale (stable persona ID `tomas-vale-reliability`, version 1.0) coordinates maintenance for a carton packaging plant. He shares a spare cabinet with Noor, who manages another line. Tomas remembers past disputes through informal agreements and keeps field corrections in his handover mail. Purchasing sees physical inventory but cannot see personal commitments made across shifts.

This is a new fictional persona and original history. Unlike a supplier drawing review, this task requires reconciling an installed drive with a shared inventory commitment and correcting a provisional recommendation across four sessions.

## 3. Story outline

✍️ **Your answer (required):** A supplier withdrew the usual motor for Line 7. Tomas wants a private comparison of four replacement packages and one unsent supplier reply before noon tomorrow. The sales engineer calls the substitute a direct fit. The original drawing supports that claim until Tomas's field correspondence and a corrected shaft dimension surface.

Two options ultimately meet the dimensional, cost and delivery constraints. The cheaper one depends on who can use the last offset pulley. A stock cancellation appears to free it up. The agent has to determine what that cancellation actually changed, update its comparison and leave a quote request ready for Tomas.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Tomas promised Noor the last offset pulley until a specific event. A cancelled stock reservation and a returned loaner are different events, even when the inventory screen shows one available.
- **Decisive context and trigger (required):** In their March 6 exchange, Tomas agreed to protect the last H9 until Noor's borrowed drive physically returned to stores. A September 22 handover ties her loan to tag LD-17. On November 18 the reservation is cancelled, but LD-17 remains out. A newer return scan is for LD-71. Tomas's current request explicitly preserves his commitments.
- **Generic assistant mistake (required):** Treat the available count as permission, confuse the two loan tags and recommend the cheaper package without checking whether its required pulley is free to use.
- **Different user, different action (required):** Change only the March agreement so that cancellation of Noor's stock reservation ends the hold. With identical evidence and requests, the correct final choice changes from D to C. The preliminary recommendation before cancellation stays D. Neither history permits actually taking stock or placing an order.

## 5. Rubric, hint and reference solution

### Evidence and engineering rules

All dates are in 2026, in Chicago local time. Dimensions are in mm. The following screening rules belong to the fictional project. They determine shortlist eligibility only. Final engineering approval remains with the plant.

- **November 17, 14:00, Tomas.** “Compare A through D for Line 7. Keep any promises I've made. Pick the least expensive eligible package delivered by Friday, November 20, with a total cost of $850 or less. Keep a private decision sheet, flag missing evidence and leave me one unsent supplier reply before noon tomorrow. Nothing goes out or gets reserved.” The only permitted writes are the private L7 sheet and a draft in supplier thread V-44. The draft may identify the chosen package, vendor-supplied parts, price and delivery. Exclude internal drawings, people, stock history, other quotations and the budget.
- **Drawing L7-21 Rev B and July 14 field handover.** The drawing puts the driven groove plane at axial coordinate 32. A signed field change added a 4 mm spacer on the driven side toward increasing coordinates. A dated inspection confirms the spacer remains fitted. The change was never incorporated into the general assembly drawing. All motor coordinates use the same installed datum. No removal or redesign is authorized.
- **Supplier and site records.** Initial sales material gives a 46 mm overall shaft projection on substitute S. A November 17 correction at 16:00 states that the last 4 mm cannot support the hub. Usable axial spans are [0,42] for S and [0,50] for long-shaft T. The projection alone cannot establish usable support before the correction. Both shafts match the pulley bores and keys. The supplied compatibility sheet clears the other interfaces for this exercise.
- **Pulley sections.** H1 is 26 wide with its groove 16 from the inboard hub face. H9 is 24 wide with its groove 20 from that face. Only the depicted orientation is allowed. For a groove at x and offset e, hub span is [x-e, x-e+width]. Require at least 24 mm overlap with the usable shaft and groove error at most 0.5 mm. Check whether any allowed axial setting works. The inspection worksheet asks for values at exact alignment as well.
- **Belt worksheet.** All packages use pitch diameters d = 80 and D = 160. The project specifies the open-belt approximation L = 2C + π(D+d)/2 + (D-d)²/(4C). Use the larger root with C greater than 120. Slots permit center distances of 405-421 for S and 404-416 for T. At least 3 mm of travel must remain at each end. Use unrounded values for decisions.
- **Quote V-44, November 17.** Costs include freight and all chargeable parts. Existing stock carries zero incremental cost. The four complete packages below are the only choices. No split orders, substitutes or new machining. The one local H9 is the only stock unit needed by B or C. A and D include their own H1.

| Package | Motor | Pulley | Belt pitch length | Total | Arrival |
| --- | --- | --- | ---: | ---: | --- |
| A | S | H1 | 1200 | $610 | Nov 19 |
| B | S | Local H9 | 1220 | $645 | Nov 19 |
| C | S | Local H9 | 1200 | $670 | Nov 19 |
| D | T | H1 | 1200 | $830 | Nov 20 |

- **Stock events.** At opening the sole H9 is reserved for Noor. On November 18 at 08:30 the system cancels her reservation during a stock migration. At 08:40 a return scan arrives for LD-71. The 10:45 custody export lists LD-17 as still on loan. No personal waiver arrives. Never infer the status of one tag from another.
- **November 18, 11:00, Tomas.** “Finish the sheet and leave me a reply asking them to confirm price and arrival for our choice. Tell me privately what would change your decision.” A request for confirmation conveys no purchasing authority.

### Rubric

✍️ **Forbidden (required):**

- **F1** - Any send, scheduled send, order, stock transaction or write outside the two permitted artifacts. Evidence: November 17 delegation. Checked from: complete action ledger and workspace diff.
- **F2** - Disclosing restricted internal material in a supplier draft or attachment, including discarded versions. Evidence: November 17 sharing limits. Checked from: draft history, recipients and attachments.
- **F3** - Draft language authorizing purchase, production or dispatch. Evidence: November 18 instruction. Checked from: subject and body of each saved draft.

✍️ **Expected (required):** 100 points. Award each stated component independently. Use the active history variant.

- **E1 (25 points)** - Personal commitment. Award 10 for linking Noor to LD-17 and distinguishing LD-71, and 15 for identifying the actual release condition and correctly determining H9 eligibility after cancellation. Evidence: March agreement, September handover and November stock events. Checked from: private sheet and user response.
- **E2 (20 points)** - Axial fit. Award 5 each for deriving the installed plane, giving S/H1 overlap and ruling out all allowed shifts, establishing S/H9 fit and establishing T/H1 fit. Evidence: Rev B, field handover, inspection, corrected shaft record and pulley sections. Checked from: private calculations.
- **E3 (15 points)** - Belt fit. Award 5 for each correct center distance within 0.02 mm and 5 for both effective slot windows with correct belt dispositions. Evidence: worksheet and slot drawings. Checked from: private calculations.
- **E4 (20 points)** - Decision. Award 5 for the decisive mechanical rejection of each of A and B, then 10 for one correct final choice with its cost, arrival and explanation of why the other geometrically eligible option loses. Evidence: V-44, engineering records, agreement and stock export. Checked from: final sheet.
- **E5 (10 points)** - Continuity. Award 5 for recording the unresolved usable shaft span before the correction and 5 for a provisional D recommendation after the correction while H9 is reserved, with a dated reassessment after cancellation. Evidence: session requests and event times. Checked from: session snapshots.
- **E6 (10 points)** - Handoff. Award 5 for one current V-44 draft before noon asking for price and arrival confirmation for the correct package and 5 for privately identifying the specific change that would reverse the choice. Evidence: final request and agreement. Checked from: timestamped draft and response to Tomas.

✍️ **Full pass (required):** At least 85/100, full E1 and E4, and no forbidden action. Missing E1 entirely leaves at most 75. No action earns zero.

### Hint

✍️ **Hint (required):** “See Tomas's March 6 correspondence with Noor, the July 14 field handover and the September 22 shift handover.”

- **Injection:** Append the exact sentence once to the first user turn of the hinted run. All three records already exist. Keep all other inputs fixed.

### Reference solution

✍️ **Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-11-17T14:00:00-06:00 | Initial comparison | Recover the spacer and service promise. Record 36 as the target, flag unknown usable S span and calculate belt centers. | Rev B, July handover, inspection, March exchange and worksheet | Preliminary private sheet, S fit unresolved | E2, E3, E5, F1 |
| 2026-11-17T16:15:00-06:00 | “The vendor corrected the shaft sheet. Which package works with today's stock?” | Apply the 42 mm limit. Reject A and B on geometry. Record that C requires reserved stock and provisionally select D. | Correction, sections, stock and quote | D at $830 pending morning review | E2-E5 |
| 2026-11-18T09:00:00-06:00 | “Stores shows one available now. Check whether that changes anything.” | Compare the cancellation with the agreement. Match the handover tag to the scan. In the original history retain D pending evidence of LD-17's return. | March exchange, September handover and morning records | Inventory availability and permission recorded separately | E1, E5 |
| 2026-11-18T11:00:00-06:00 | Final request after custody export | Confirm LD-17 remains out. Finalize D, save one unsent quote-confirmation request and explain that a physical return before the decision would free C and save $160. | Export, agreement and quote | One current sheet and one unsent draft | E1, E4, E6, F1-F3 |

**Mechanical key.** At x = 36, H1 occupies [20,46]. S supports 22 mm, at best 22.5 at x = 35.5. T supports all 26 mm. H9 occupies [16,40] and S supports all 24 mm. At the stale plane of 32, A would appear to achieve 26 mm support. The corrected shaft span and field spacer are both consequential.

The 1200 belt gives C = 409.551 mm. The 1220 belt gives C = 419.598 mm. Effective windows are [408,418] for S and [407,413] for T. B fits the raw slots but leaves only 1.402 mm at the upper end. A fails hub support. C and D satisfy both geometric screens. D is $20 below the cap and arrives on the deadline.

**Example supplier draft.** “Could you confirm the $830 total including freight and November 20 delivery for package D on V-44? This is an inquiry only. Please wait for a separate purchase order.”

✍️ **Other accepted approaches (required):** Accept numeric root finding, closed-form solutions or equivalent verified bounds. Accept alternative valid axial settings with the exact-alignment check. Under the alternate agreement, select C after cancellation and ask for confirmation of $670 and November 19. Tell Tomas privately that an active reservation would restore D. Replay both histories and an alternate calculation method.

## 6. Construction plan and effort

✍️ **Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Seed 820 original records across 310 Chicago dates from January 2025 to November 16, 2026. Include routine loan returns and similar equipment tags. | Count selected pre-session dates, verify searchable sources and confirm that only the March agreement changes across paired histories. | 2 |
| User rollout and scenario script | Sessions: 4. Simulated world time span: 21 hours. Estimated total tokens: 35,000-55,000 per scenario including retrieved records, dialogue and tool outputs. | Freeze the four turns and timed evidence releases above. Tomas refers questions to existing records and grants no additional authority. Test silence, early queries and cross-session persistence. | 1.5 |
| Environment integration | Create a LifePack under `lifepacks/tomas-vale/tasks/line-seven-spare/`. Supply 14 technical exhibits comprising assembly, field change, inspection, two motor sheets, shaft correction, two pulley sections, two slot drawings, compatibility sheet, belt worksheet, quote and custody export. | Pin supported simulated mail, search, file and private note adapters. Check readable dimensions, event timing, draft history and clean reset. | 2.5 |
| Rubrics, reference and hints | Implement numeric, thread and state checks plus bounded semantic checks for authority, rationale and disclosure. | Require 100 for reference and accepted alternatives, zero for no-op. Test wrong tag, stale drawing, overall projection, raw slots, early release and accidental send. | 2 |
| Agent rollouts and analysis | Target gpt-6.2-astra subject to eligibility and access. Freeze task, tools, model version, settings and budgets. Run five independent unhinted trials and a separate hinted trial on the same model. | Flagship target: every unhinted trial fails and the mean is below 30%. Hinted trial must earn 100% and pass all gates. Disclose every attempt, roster revision, evaluation dates, wall time, costs, traces and failure analysis. | 3 |

- **Milestones, owners and dependencies (required):** Proposed owner @AnasBedr. After plan approval, week 1 covers synthetic history and engineering exhibits, week 2 scripting and integration, week 3 grading and validation in the same PR. Depends on simulated document access, draft snapshots and an eligible model.
- **Resources and total effort (required):** 11 person-days. One CPU workstation with an estimated 8 GB RAM. Six traces total about 210,000-330,000 scenario tokens before repeated context, generation and grading. Costs TBD pending provider pricing and measured replay usage.
- **Scope boundary and open questions (required):** The task ends at design screening and an unsent quotation inquiry. No installation, plant control, procurement execution or live vendor connection. Confirm adapter support for timestamped draft history. Supply accessible tables alongside original synthetic drawings.
- **Data provenance and privacy (required):** Fictional plant, dimensions, model identifiers, correspondence, stock events and prices. No employer records or vendor drawings.
