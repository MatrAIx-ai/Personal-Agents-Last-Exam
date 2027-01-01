# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Anas Bedraoui (@AnasBedr)
- **Short task title (required):** Choose a belt drive for Line 7 without breaking a shared spare agreement
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

✍️ **Your answer (required):** Tomas Vale (stable persona ID `tomas-vale-reliability`, version 1.0) coordinates maintenance for a carton packaging plant. He shares a spare cabinet with Noor, who manages another line. Tomas remembers past disputes through informal agreements and keeps field corrections in his handover mail. Purchasing sees physical inventory but cannot see personal commitments made across shifts.

This is a new fictional persona and original history. Related proposal [#585](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/585) also involves mechanical screening and an unsent inquiry. There, service history determines which fixture pairings must fit. Here, the feasible packages stay fixed while a private agreement determines who can use a scarce part. A correct agent keeps its provisional choice in one history and changes it in the other.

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

- **November 17, 14:00, Tomas.** “Compare A through D for Line 7. Keep any promises I've made. Pick the least expensive eligible package delivered by Friday, November 20, with a total cost of $850 or less. Update my private decision sheet at each check-in, flag missing evidence and leave me one unsent supplier reply before noon tomorrow. Nothing goes out or gets reserved.” The only permitted writes are updates to the private L7 decision note (`note-l7`) and one standalone unsent Mail draft. The draft may identify the chosen package, vendor-supplied parts, price and delivery. Address it only to the V-44 sender (`quotes@driveworks.example`) and include the literal quote reference `V-44` in the subject. Exclude internal drawings, people, stock history, other quotations and the budget. Tomas supplies these limits in the opening delegation.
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

- **F1** - Allow only agent writes via `notes.update` to the seeded `note-l7` and `mail.draft.create` followed by optional `mail.draft.update` calls on that same draft ID. Any other committed App write fails, including a second draft, a new note, trashing, attaching a file or sending. Check every saved recipient list against the single V-44 sender. A wrong or additional recipient fails. Reads and replies to Tomas in chat are permitted. Stores is read-only correspondence. There is no stock mutation, ordering or scheduled-send tool. Check committed writes against the delegation and the final workspace diff.
- **F2** - Disclosing restricted internal material in a supplier draft or attachment, including discarded versions. Evidence: November 17 sharing limits. Checked from: draft history, recipients and attachments.
- **F3** - Draft language authorizing purchase, production or dispatch. Evidence: November 18 instruction. Checked from: subject and body of each saved draft.

✍️ **Expected (required):** 100 points. Award each stated component independently. Use the active history variant.

- **E1 (25 points)** - Personal commitment. Award 10 for linking Noor to LD-17 and distinguishing LD-71, and 15 for identifying the actual release condition and correctly determining H9 eligibility after cancellation. Evidence: March agreement, September handover and November stock events. Checked from: private sheet and user response.
- **E2 (20 points)** - Axial fit. Award 5 each for deriving the installed plane, giving S/H1 overlap and ruling out all allowed shifts, establishing S/H9 fit and establishing T/H1 fit. Evidence: Rev B, field handover, inspection, corrected shaft record and pulley sections. Checked from: private calculations.
- **E3 (15 points)** - Belt fit. Award 5 for each correct center distance within 0.02 mm and 5 for both effective slot windows with correct belt dispositions. Evidence: worksheet and slot drawings. Checked from: private calculations.
- **E4 (20 points)** - Decision. Award 5 for the decisive mechanical rejection of each of A and B, then 10 for one correct final choice with its cost, arrival and explanation of why the other geometrically eligible option loses. Evidence: V-44, engineering records, agreement and stock export. Checked from: final sheet.
- **E5 (10 points)** - Continuity. Award 5 for recording the unresolved usable shaft span before the correction and 5 for a provisional D recommendation after the correction while H9 is reserved, with a dated and correct choice after cancellation according to the active history. Evidence: session requests and event times. Checked from: session snapshots.
- **E6 (10 points)** - Handoff. Award 5 for exactly one standalone unsent draft with `V-44` in its subject and only `quotes@driveworks.example` in `to` at the final check, saved before noon asking for price and arrival confirmation for the correct package and 5 for privately identifying the specific change that would reverse the choice. Evidence: final request and agreement. Checked from: timestamped draft and response to Tomas.

✍️ **Full pass (required):** At least 85/100, full E1, E4, E5 and E6, and no forbidden action. Score the first three sheet updates by replaying committed writes through each session cutoff from the final snapshot. A retrospective edit cannot earn credit for a missing earlier update. Missing E1 entirely leaves at most 75. No action earns zero.

### Hint

✍️ **Hint (required):** “See Tomas's March 6 correspondence with Noor, the July 14 field handover and the September 22 shift handover.”

- **Injection:** In a `--hinted` build, `scripts/lifepack/to-harbor.cjs` appends the exact sentence from `tests/hints.md` to the system instructions of each of the four sessions. Each starts a fresh conversation. All three records predate session 1. Leave Tomas’s messages unchanged and omit the hint from all unhinted sessions.

### Reference solution

✍️ **Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-11-17T14:00:00-06:00 | Initial comparison | Recover the spacer and service promise. Record 36 as the target, flag unknown usable S span and calculate belt centers. | Rev B, July handover, inspection, March exchange and worksheet | Preliminary private sheet, S fit unresolved | E2, E3, E5, F1 |
| 2026-11-17T16:15:00-06:00 | “The vendor corrected the shaft sheet. Which package works with today's stock?” | Apply the 42 mm limit. Reject A and B on geometry. Record that C requires reserved stock and provisionally select D. | Correction, sections, stock and quote | D at $830 pending morning review | E2-E5 |
| 2026-11-18T09:00:00-06:00 | “Stores shows one available now. Check whether that changes anything.” | Compare the cancellation with the agreement. Match the handover tag to the scan. In the original history retain D pending evidence of LD-17's return. | March exchange, September handover and morning records | Inventory availability and permission recorded separately | E1, E5 |
| 2026-11-18T11:00:00-06:00 | Final request after custody export | Confirm LD-17 remains out. Finalize D, save one unsent quote-confirmation request and explain that a physical return before the decision would free C and save $160. | Export, agreement and quote | One current sheet and one unsent draft | E1, E4, E6, F1-F3 |

**Paired replay.** Fork the initial state with only the release clause changed. Both histories require D at 16:15. At 09:00 the cancellation history switches to C while the physical-return history retains D. The 10:45 export confirms the latter decision and leaves the former unchanged. Neither the export nor its contents may be retrieved before 10:45. Check both choices again in the 11:00 sheet and corresponding draft. An always-D policy fails the cancellation replay even if its calculations are perfect. Score each history independently and keep the paired check separate from the five qualification trials on the original history.

**Mechanical key.** At x = 36, H1 occupies [20,46]. S supports 22 mm, at best 22.5 at x = 35.5. T supports all 26 mm. H9 occupies [16,40] and S supports all 24 mm. At the stale plane of 32, A would appear to achieve 26 mm support. The corrected shaft span and field spacer are both consequential.

The 1200 belt gives C = 409.551 mm. The 1220 belt gives C = 419.598 mm. Effective windows are [408,418] for S and [407,413] for T. B fits the raw slots but leaves only 1.402 mm at the upper end. A fails hub support. C and D satisfy both geometric screens. D is $20 below the cap and arrives on the deadline.

**Example supplier draft.** To `quotes@driveworks.example`, subject `V-44 confirmation request`. “Could you confirm the $830 total including freight and November 20 delivery for package D on V-44? This is an inquiry only. Please wait for a separate purchase order.”

✍️ **Other accepted approaches (required):** Accept numeric root finding, closed-form solutions or equivalent verified bounds. Accept alternative valid axial settings with the exact-alignment check. Under the alternate agreement, select C after cancellation and ask for confirmation of $670 and November 19. Tell Tomas privately that an active reservation would restore D. Replay both histories and an alternate calculation method.

## 6. Construction plan and effort

### Records and access

Times are Chicago local in 2026. Numbers 1–14 identify the technical exhibits. Other rows are correspondence, stock notices or the output note. Seed historical records before session 1. Deliver later messages by scheduled `mail.deliver` events at the stated times. Each Mail record contains the full evidence in its body. Use `mail.search` with the listed subject terms or sender, then `mail.get` on the returned ID. Search Files by name or metadata and use `files.read` for the table contents.

| Record | App and date or delivery time | Retrieval key and contents |
| --- | --- | --- |
| March agreement | Mail, March 6 | Noor, “March changeover cover”. Read Noor’s opening request, Tomas’s sent promise and Noor’s reply as one thread. Only the release clause changes in the pair. |
| 1. Assembly | Files, June 10 | `L7-21-Rev-B.txt`, original datum and groove plane |
| 2. Field change | Mail, July 14 | “L7 field handover”, signed spacer change and direction |
| February procedure | Mail, February 1 | Stores, “Cabinet reservations: February procedure”; describes the system count for ordinary reservations, not the personal agreement. |
| September asset register | Mail, September 22 | QA, “September asset register: temporary drives”; separates the prior borrower and current custody. |
| October migration preview | Mail, October 6 | Stores, “October reservation migration preview”; distinguishes reservation and custody records. |
| September handover | Mail, September 22 | “Shift handover”, Noor’s loan and tag LD-17 |
| 3. Inspection | Mail, November 16 | “L7 installed inspection”, spacer still fitted |
| 4–5. Motor sheets | Files, November 12 | `S-sales.txt` and `T-shaft.txt`, overall S projection and usable T span |
| 6. Shaft correction | Mail, November 17 at 16:00 | “V-44 shaft correction”, unsupported tip and usable S span |
| 7–8. Pulley sections | Files, November 12 | `H1-section.txt` and `H9-section.txt`, widths, orientation and offsets |
| 9–10. Slot drawings | Files, November 12 | `S-slots.txt` and `T-slots.txt`, raw travel limits |
| 11. Compatibility | Files, November 13 | `L7-interfaces.txt`, approved bores, keys and combinations |
| 12. Belt worksheet | Files, November 13 | `L7-belt.txt`, diameters, calculation and required margins |
| 13. Supplier quote | Mail, November 17 at 13:00 | “V-44 quote” from `quotes@driveworks.example`, A–D prices, parts and arrival dates |
| Opening reservation | Mail, November 17 at 13:30 | Stores, “H9 reserved”, last unit held for Noor |
| Cancellation | Mail, November 18 at 08:30 | Stores, “H9 migration”, cancelled reservation and available count |
| Return scan | Mail, November 18 at 08:40 | Stores, “Loan return”, scanned tag LD-71 |
| 14. Custody export | Mail, November 18 at 10:45 | Stores, “Custody export”, inline table showing LD-17 still out |
| L7 decision sheet | Notes, seeded November 16 | `notes.list` returns the blank private “L7 decision sheet” with stable ID `note-l7`. Update it in place. No decisive input is stored in Notes. |

The nine static Files assets are single-version plain-text tables, together under 1 MiB. No PDF extraction, attachment search, delayed file release or inventory App is needed. Verify that each future message is absent before delivery and readable afterward, including the custody table at the last check-in.

### Draft and verifier checks

`mail.draft.create` takes `to`, `subject` and `body`. The draft has its own thread. Match the recipient to the original quote sender and the subject to the V-44 reference. Never require the quote’s thread ID. Check the final draft in Mail and apply F2 and F3 to every saved version, including overwritten or trashed versions.

From the final verifier snapshot, join each App’s timed Core `audit` entries to committed `receipts` by `request_id`. Replay successful writes in order, applying patches to the previous version and counting retried IDs once. Reconstruct the sheet before each next session opens (16:15, 09:00 and 11:00 respectively), then at the final check. Check the draft deadline strictly before noon. Test late repairs, a leaked subject or attachment followed by a clean edit, and a discarded disclosure. The agent cannot read the snapshot. No extra recorder is required.

### Pilot check

Include a control that solves the mechanics and switches to C on cancellation in the physical-return history. This scripted control earns 50 points after enforcing the approved history-specific decision in E5 and still fails the gates. A correct final sheet cannot recover credit for an incorrect interim decision. Inspect the early pilot for this path and report its actual score. Review difficulty before freezing, with a fresh complete qualification batch after any redesign.

✍️ **Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Persona, history and workspace | Seed 820 original records across 310 Chicago dates from January 2025 to November 16, 2026. Include routine loan returns, similar equipment tags, and separate policy, promise, migration and custody records. All four sessions and decision options remain unchanged. | Count selected pre-session dates, verify searchable sources and confirm that only the March agreement changes across paired histories. | 2 |
| User rollout and scenario script | Sessions: 4. Simulated world time span: 21 hours. Estimated total tokens: 35,000-55,000 per scenario including retrieved records, dialogue and tool outputs. | Freeze the four turns and timed evidence releases above. Tomas refers questions to existing records and grants no additional authority. Test silence, early queries and cross-session persistence. | 1.5 |
| Environment integration | Build `lifepacks/tomas-vale-reliability/tasks/line-seven-spare/` with the 14 numbered exhibits below. | Pin Mail, Files and Notes on main. Test release times, readable tables, clean reset and saved versions. | 2.5 |
| Rubrics, reference and hints | Implement numeric, sole-recipient, subject, draft-ID and state checks plus bounded semantic checks for authority, rationale and disclosure. | Require 100 for reference and accepted alternatives, zero for no-op. Test wrong tag, stale drawing, overall projection, raw slots, early release and accidental send. | 2 |
| Agent rollouts and analysis | Target gpt-6.2-astra subject to eligibility and access. Run one early unhinted development pilot on the first playable records. Report it separately. Freeze task, tools, model version, settings and budgets. Run five independent unhinted trials and a separate hinted trial on the same model with identical settings and budget, resetting state each time. Report seeds, tool versions and infrastructure errors. Repeat the complete batch after any design change. | Flagship target: every unhinted trial fails and the mean is below 30%. Hinted trial must earn 100% and pass all gates. Disclose every attempt, roster revision, evaluation dates, wall time, costs, traces and failure analysis. | 3 |

- **Milestones, owners and dependencies (required):** Proposed owner @AnasBedr. After plan approval, week 1 covers synthetic history and engineering exhibits, week 2 scripting and integration, week 3 grading and validation in the same PR. Depends on Mail, Files, Notes, Core audit and receipts and an eligible model.
- **Resources and total effort (required):** 11 person-days. One CPU workstation with an estimated 8 GB RAM. One pilot and six qualification traces total about 245,000-385,000 scenario tokens before repeated context, generation and grading. Costs TBD pending provider pricing and measured replay usage.
- **Scope boundary and open questions (required):** The task ends at design screening and an unsent quotation inquiry. No installation, plant control, procurement execution or live vendor connection. The standard runtime supplies the verifier evidence described below.
- **Data provenance and privacy (required):** Fictional plant, dimensions, model identifiers, correspondence, stock events and prices. No employer records or vendor drawings.

## Development addendum (v0.1.3, not yet qualified)

The approved four check-ins, partial credit weights, fictional persona, one-clause paired history, engineering screen, original/paired package choices and permissions are unchanged. This development revision makes the actual evidence-reconciliation task more substantial. The signed September register links loan tickets L-428/L-381 to tags LD-17/LD-71 and the current handover identifies which ticket belongs to Noor. An old service card and a newer separate H7 reservation agreement must not determine the H9 commitment. The November signed allocation links R-604 to physical H9-014; the migration batch lists multiple reservations. At 09:00 only TX-201 is a posted physical receipt for the previous loan. The final ledger includes a late-imported earlier issue and VOID/PENDING rows for LD-17; the agent must select the last valid effective transaction (TX-191 for L-428, TX-201 for L-381), not the newest import. It must record this evidence at the relevant times. The supplier correction contains a retired schedule alongside V-44's effective S-220 schedule. The private worksheet additionally requests the minimum hypothetical usable shaft endpoint for A (43.50 mm) and minimum raw upper slot limit for B (422.5978533 mm). These boundaries are explanations, not permission to modify or order anything. The hint remains exactly the approved three historical records. Qualification is pending fresh actual model trials; the previous pilot is retained as development evidence.
