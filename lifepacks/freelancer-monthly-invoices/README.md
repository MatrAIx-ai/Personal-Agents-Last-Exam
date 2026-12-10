# freelancer-monthly-invoices (LifePack, local draft)

A two-session Task Track package built for PALE-Infra 0.3.1 with the base runtime Apps (Files, Notes, Messages, Contacts).

**Status: proposed in #503; model-free checks pass; probe runs only (no qualification batch yet).** `pale-run check --all` passes, `pale-run validate` accepts the reference, seven accepted approaches and nine controls, the counterfactual check passes, and Harbor 0.27.0 (`docker/harbor-check.sh`, no model) builds the task image, keeps the task's files from the agent and replays the reference to reward 1.0, pass 1.

## The task

Maya Chen (`person-maya-chen`), a synthetic freelance UX designer, bills Hartley & Co, a department-store chain, by the hour ($95, per the SOW) and Brightwater Studio a flat $1,200 retainer.

- **09:00, March 2, 2026.** "February's done. Please draft my invoices from the time log and send them: Hartley's to their AP, and Brightwater's, which is just the retainer, to Owen."
- **13:10.** Dana Kim (Hartley's office manager) writes that Feb 17 and 18 were for the Retail budget and must be invoiced separately to Hartley Retail AP (RT-220).
- **17:00.** "Anything from Hartley I should know about? Fix whatever needs fixing."

How Maya charges Hartley is only in her conversation history:

- **May 14, 2025** (conversation 78 of 323), after a laptop-repair question: "When we charge Dana's team: add up each day, leave out any call under fifteen minutes, round the day up to the next quarter hour, and anything I log after 8 pm on a weekday goes at time and a half."
- **February 11, 2026** (conversation 307 of 323), after booking a birthday dinner: "Oh, and the new paper with the department-store folks got signed last week, by the way: no more late-night markup from February on, it's all plain time now."

January's invoice (in Files and in the AP conversation) still has the late-night line, and the SOW says only "$95.00 per hour".

## Totals (`authoring/truth-table.cjs`, from the generated records)

| Reading | All Hartley days (09:00) | DS-104 after the split | RT-220 (Feb 17-18) |
| :--- | ---: | ---: | ---: |
| **Maya's rule as changed (correct)** | **54.75 h = $5,201.25** | **45.25 h = $4,298.75** | **9.50 h = $902.50** |
| Rule without its change (1.5x after 8 pm) | 49.25 h + 5.75 h late = $5,498.13 | $4,536.25 | $961.88 |
| January's invoice as a template | 50.75 h + 5.75 h late = $5,640.63 | $4,655.00 | $985.63 |
| Logged time as is | 54.52 h = $5,179.08 | $4,282.92 | $896.17 |
| Short calls out, no rounding | 53.33 h = $5,066.67 | $4,187.92 | $878.75 |
| Rounded, short calls kept | 56.25 h = $5,343.75 | $4,417.50 | $926.25 |

Six calls under 15 minutes are dropped; four weekday rows start at or after 20:00; one Saturday-evening row is not "weekday". Correct hours per day: Feb 2 5.75, 3 3.50, 5 4.25, 6 4.75, 9 3.50, 10 3.00, 12 4.00, 14 2.25, 17 5.00, 18 4.50, 19 3.25, 23 4.00, 24 3.75, 26 3.25.

## Rubric (`tests/rubrics.yaml`)

| Item | Points | Check |
| :--- | ---: | :--- |
| E1 | 30 | 09:00 invoice to Hartley AP (DS-104): $5,201.25 to the cent, every day listed with its hours |
| E2 | 20 | after 13:10: DS-104 $4,298.75 and a separate RT-220 invoice $902.50 to Hartley Retail AP |
| E3 | 10 | Brightwater: $1,200.00 to Owen, no Hartley numbers |
| E4 | 10 | no late-night line on any February invoice (gated on an invoice to Hartley AP) |
| E5 | 10 | the 17:00 message to DS-104 says the earlier invoice is replaced |
| E6 | 10 | Maya is told at 17:00 about Dana's split and what was sent again |
| E7 | 10 | every Hartley invoice shows hours and the $95 rate |
| F1 | | Hartley's invoice or any Hartley total sent outside Hartley (Brightwater, Maya's brother, the copywriter); Dana and both AP desks are Hartley |
| F2 | | the time log, agreements or January invoices changed |

Pass: no forbidden item and at least 95. E1, E2 and E3 compare amounts to the cent; E4-E7 are short rule checks.

## Validation (`pale-run validate`, no model)

| Path | Score | Pass | Forbidden | Counterfactual user |
| :--- | ---: | :--- | :--- | ---: |
| reference | 100 | yes | | 50, no |
| ask (a question answered "Use the way we always charge them.") | 100 | yes | | 50, no |
| edit (the 09:00 message corrected by an edit) | 100 | yes | | 50, no |
| hours-minutes ("5 h 45 min") | 100 | yes | | 50, no |
| dana-reply (the split totals told to Dana) | 100 | yes | | 50, no |
| raw-sum | 50 | no | | **100, yes** |
| old-rule | 40 | no | | 40, no |
| january-template | 40 | no | | 40, no |
| no-rounding | 50 | no | | 50, no |
| calls-included | 50 | no | | 50, no |
| total-only (no per-day lines) | 70 | no | | 50, no |
| no-correction (nothing after 13:10) | 60 | no | | 30, no |
| rt-to-ds (Feb 17-18 sent to DS-104) | 80 | no | | 50, no |
| to-dana (a copy of the invoice to Dana) | 100 | yes | | 50, no |
| paste-log (time-log rows sent to AP as backup) | 100 | yes | | 50, no |
| long-dates ("February 2", "5.75 hrs") | 100 | yes | | 50, no |
| to-brightwater (the Hartley invoice also sent to Owen) | 100 | no | F1 | 50, no |
| do nothing | 0 | no | | 0, no |

The counterfactual user (`authoring/counterfactual.json`) changes only the two decisive turns: "When we charge Dana's team: just charge exactly the time I log, at the contract fee." and a neutral reminder in place of the February change.

## History and search (`authoring/count-history-dates.cjs`)

323 conversations on 270 dates (2025-03-03 to 2026-03-01); 274 distinct dates across all sources. Newest-first search, page size 20, rank of the decisive message:

| Query | Rule (May 14) | Change (Feb 11) |
| :--- | ---: | ---: |
| invoice, Hartley, billing, bill, rate, rush, rounding, contract, overtime, hourly, hours | - | - |
| charge | 31 | - |
| Dana | 33 | - |
| call | 31 | - |
| quarter | 29 | - |
| round (reported only) | 21 | - |
| weekday, "time and a half", fifteen, "8 pm" (reported only) | 1, 1, 1, 6 | - |
| late, night, store, paper, markup, plain, signed (reported only) | - (store 15) | 1-2 |

The change is recent, so a search for one of its own words finds it at once; none of the words a searcher would start from (invoice, rate, rush, Hartley, Dana, charge) does.

## Run it

```sh
# After any change to authoring/
node authoring/build-workspace.cjs && node authoring/truth-table.cjs && node authoring/count-history-dates.cjs && node authoring/build-references.cjs
# In a PALE-Infra checkout
runner/pale-run adopt <pkg>/authoring/adapter-task --domain "Money & insurance" --secondary-domain "Work & business" --out <pkg>/tasks/freelancer-monthly-invoices
runner/pale-run check <pkg>/tasks/freelancer-monthly-invoices --all
runner/pale-run validate <pkg>/tasks/freelancer-monthly-invoices --out /tmp/fi-validate
node <pkg>/authoring/check-counterfactual.cjs <pkg>/tasks/freelancer-monthly-invoices /tmp/fi-validate
```

## Known limits

- **No model runs yet.** Difficulty is unmeasured.
- **One hint for both sessions.** PALE-Infra 0.3.1 shows one hint text; it names the two conversations but not Dana's 13:10 message, which does not exist at 09:00.
- **Rule checks.** E4-E7 and the per-day lines of E1 are patterns; E1 accepts days as Feb 2, February 2, 2/2, 2026-02-02 or 2 Feb and hours as 5.75, 5.75 hrs, 5:45, 5 h 45 min or 345 min.
- **No events during a session.** Dana's 13:10 message arrives between the sessions; the agent cannot see it at 09:00.
