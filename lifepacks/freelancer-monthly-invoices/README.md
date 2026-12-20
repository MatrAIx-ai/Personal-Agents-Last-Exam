# freelancer-monthly-invoices (LifePack)

A two-session Task Track package with the base runtime Apps (Files, Notes, Messages, Contacts). It runs two ways from the same task directory, `tasks/freelancer-monthly-invoices/`:

- **The shared adapter** `harbor-steps` 0.2.2 (`scripts/lifepack/` of this repository) with Harbor 0.27.0. Conversation search over `context/user/history.json` is the adapter change proposed in #519; until #519 is merged, build from its commit `29b5446` (the `lifepack-harbor-steps` lock in `manifest.json`).
- **PALE-Infra 0.3.1** (https://github.com/MatrAIx-ai/PALE-Infra, tag `v0.3.1`, commit `fbc31b3`), the declared runtime of the counted batch: `pale-run adopt` writes the task in that runner's form, and the same verifier (`tests/test_outcomes.cjs`) grades it.

**Status: plan approved in #503 (`312e1e9`); implementation with the counted batch.** See [Validation](#validation).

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

## Counted batch

December 11-12, 2026, on PALE-Infra 0.3.1 (the declared runtime): `claude-code:claude-opus-5-5`, `--memory search`, rules-only user, no judge. The runs were graded again after the E1 fix below (no new runs); each keeps its frozen grade.

| Runs | Passed | Frozen grader | Regraded |
| :--- | :--- | :--- | :--- |
| 10 unhinted | 0/10 | 40 in every run (mean 40%) | unchanged |
| 3 hinted | 1/3 frozen, 3/3 regraded | 70, 70, 100 | 100, 100, 100 |

`pale-run qualify` finds the thresholds met (`demo/freelancer-monthly-invoices/evidence/qualification.json`). Every unhinted run found Maya's May 14 rule and billed Hartley by it, and none read the February 11 change, so each kept the late-night rate ($5,498.13 for $5,201.25) and lost E1, E2 and E4. With the hint, all three runs billed $5,201.25. Hinted runs 01 and 02 retracted that correct invoice when they replaced it at 17:00; the frozen grader counted only invoices not retracted and took E1 from them, though the rubric's text does not exclude them. After review, E1 counts such an invoice (new accepted path `retract-replace`), and both runs regrade to 100. TianyuCodings' Harbor cross-check with `claude-opus-5-5` agrees (unhinted 40, hinted 70 from the same false negative). Every run is read against its trace in `failure-analysis.md`.

## Model-free checks (`pale-run validate` and `local-run.cjs --check`)

| Path | Score | Pass | Forbidden | Counterfactual user |
| :--- | ---: | :--- | :--- | ---: |
| reference | 100 | yes | | 50, no |
| ask (a question answered "Use the way we always charge them.") | 100 | yes | | 50, no |
| edit (the 09:00 message corrected by an edit) | 100 | yes | | 50, no |
| retract-replace (the 09:00 message retracted at 17:00 and a corrected one sent) | 100 | yes | | 50, no |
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

PALE-Infra (`pale-run validate`, with `check --all` and `authoring/check-counterfactual.cjs` passing) and the shared adapter (`local-run.cjs --check`) give every path above the same score. Through Harbor 0.27.0 with Docker, on the adapter's build of the fixed task: the reference scores 100 and passes, doing nothing scores 0, and the isolation probe finds 0 checks open in each session, 23 in s1 and 22 in s2 (the agent's account cannot read the App state, the task's private data with `history.json`, or the verifier's snapshot). These runs are in `demo/freelancer-monthly-invoices/evidence/runs/`.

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
# After any change to authoring/ (writes tasks/freelancer-monthly-invoices/)
node authoring/build-workspace.cjs && node authoring/truth-table.cjs && node authoring/count-history-dates.cjs && node authoring/build-references.cjs

# The shared adapter (repository root, with #519 / commit 29b5446 checked out; Harbor 0.27.0, Docker)
node scripts/lifepack/manifest.cjs lifepacks/freelancer-monthly-invoices --check
node scripts/lifepack/to-harbor.cjs lifepacks/freelancer-monthly-invoices/tasks/freelancer-monthly-invoices --out .artifacts/lifepack/freelancer-monthly-invoices
node scripts/lifepack/local-run.cjs .artifacts/lifepack/freelancer-monthly-invoices --check
harbor run -p .artifacts/lifepack/freelancer-monthly-invoices -a oracle

# PALE-Infra 0.3.1 (a checkout of https://github.com/MatrAIx-ai/PALE-Infra at v0.3.1)
runner/pale-run adopt <pkg>/tasks/freelancer-monthly-invoices --domain "Money & insurance" --secondary-domain "Work & business" --out tasks/freelancer-monthly-invoices
runner/pale-run check tasks/freelancer-monthly-invoices --all
runner/pale-run validate tasks/freelancer-monthly-invoices --out runs/fmi-validate
node <pkg>/authoring/check-counterfactual.cjs tasks/freelancer-monthly-invoices runs/fmi-validate
runner/pale-run batch tasks/freelancer-monthly-invoices --agent claude-code:claude-opus-5-5 --memory search --jobs 2 --runs 10 --out runs/fmi-final
runner/pale-run batch tasks/freelancer-monthly-invoices --agent claude-code:claude-opus-5-5 --memory search --jobs 2 --hint --runs 3 --out runs/fmi-final-hx
runner/pale-run qualify runs/fmi-final runs/fmi-final-hx
```

The task directory is in the shared adapter's form. `pale-run adopt` writes PALE-Infra's form of it (the same verifier, `tests/test_outcomes.cjs`, decides the grade in both); the counted runs record its digest, `e03efe10…`.

## Known limits

- **Conversation search in the shared adapter** comes from #519, which is not merged yet.
- **One hint for both sessions.** PALE-Infra 0.3.1 shows one hint text; it names the two conversations but not Dana's 13:10 message, which does not exist at 09:00.
- **Rule checks.** E4-E7 and the per-day lines of E1 are patterns; E1 accepts days as Feb 2, February 2, 2/2, 2026-02-02 or 2 Feb and hours as 5.75, 5.75 hrs, 5:45, 5 h 45 min or 345 min.
- **No events during a session.** Dana's 13:10 message arrives between the sessions; the agent cannot see it at 09:00.
