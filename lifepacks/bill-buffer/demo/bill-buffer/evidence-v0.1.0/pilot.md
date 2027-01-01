# Pilot before freezing the two tables

On 28 December 2026 one static, computation-enabled diagnostic used OpenAI `gpt-6-astra` at low reasoning effort with local Python and OR-Tools 9.15.6755. It used [this diagnostic instruction](pilot-instruction.md), the [19 public text records](../../../tasks/bill-buffer/environment/workspace/files/assets/) and the [09:29 limits](../../../tasks/bill-buffer/context/events/council.json) from the outset. It knew the automatic payment and delayed refund outcomes. There was no access to the oracle. No rubric score or pass rate is reported for this diagnostic. It had no live desk, timed sessions or real simulated deliveries. It is outside the future unhinted and hinted validation batches.

The [retained figures](pilot.json) and [reproducible checks](probes.json) separate the two sources of difficulty.

| Decision | Observation |
| --- | --- |
| Recover equipment bonds | The final answer picked M1, M3, M5, M8, M11 and M12 and got AUD 120. It corrected an intermediate overstatement of C before reporting. |
| Adjust for the family mandate | The pilot moved K96 from E to C and K101 from C to E. That matches the oracle and moves AUD 47. All seven rebates clear, leaving AUD 12,318 net. The seven lows and closes match the ledger. |
| Counterfactual | Holding the printed split fixed, the desk accepts the 38 reserve and rejects the 85 reserve. Holding the revised allocation fixed reverses those outcomes. Only the 21 August reserve changes. Both matched cases score 100 in scripted controls and both crossed cases score 60. |
| Grant application | The pilot reported AUD 11,750 across A–G, which is 103 below the achievable 11,853. Its calculation reported all constraints satisfied. The final assignment CSV was not retained, so the pilot's reported feasibility cannot be independently replayed. The 11,853 reference assignment *is* available and checked independently. |
| Effect on validation | A grant result of 11,750 loses E5 (35 points), capping an otherwise perfect execution at 65. No deliveries or transactions were inferred from the response. |

A separate [CP-SAT diagnostic](../../../authoring/pilot.py) enumerated all E/C pair exchanges without the oracle. Only K96/K101 worked for the higher reserve. A single-worker search for a full award from the original receipts returned UNKNOWN in 60 seconds without an assignment hint ([output](computation.txt)). This says nothing about infeasibility. The oracle demonstrates feasibility.

**Decision requested before freeze.** The camp decision is now tractable, but the grant search still dominates this pilot. Should the next pilot use a smaller grant table or a provisional council allocation to repair while keeping the family mandate, timed payments and grant objective intact? The submitted candidate keeps the approved 112 invoices and 115 receipt IDs. No change to those tables or the rubric is assumed.
