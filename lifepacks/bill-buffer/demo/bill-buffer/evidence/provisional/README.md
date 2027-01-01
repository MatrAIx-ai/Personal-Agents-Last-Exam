# Bill Buffer · provisional council allocation probe

This local authoring experiment follows [the open design question on #657](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/657#issuecomment-8148108603) at [cfd5a90](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/cfd5a90d17b7b2dc99961bc629d0ef72ea132791/lifepacks/bill-buffer). The proposal, task files, timings, limits and scoring remain unchanged. No table size has been selected.

## Observed result

The Camp Desk rejected the provisional application. No single cross-pool exchange reached the full award. Within the tested class of two disjoint exchanges there was exactly one repair, R104 with R101 and R107 with R92. The repaired application earned AUD 11,853, the sum of the 112 distinct positive receipts among 115 IDs. Filing at 09:29 produced a pending application and a 09:31 decision, payable in January 2027. The wallet balances stayed unchanged.

Replacing a receipt with its reissued copy preserved the result. A separate malformed application including both IDs failed. That application also removed a different receipt, so its rejection does not isolate the duplicate rule. Each observation used a fresh in-memory App instance. See [results and full repaired allocation](result.json).

## Reproduction

Set PACK to the absolute path of the bill-buffer LifePack and run here with Node 22.

```sh
node provisional.cjs draft "$PACK" | node provisional.cjs check "$PACK" | diff - result.json
```

The first process takes the existing reference grant assignment and deliberately exchanges two disjoint pairs across four groups. It passes only the damaged allocation to the second process. The repair search reads the receipt files and released council limits. It checks the actual totals before relying on equality at a full award. With full groups, aggregate minima and maxima are tight, including the two successor measures. The search indexes each possible swap by its change in all constraint totals and looks for a disjoint swap with the complementary change. It then checks the result through the existing App plugin and the task's award transition.

## What remains open

This is a controlled example derived from a known answer. It demonstrates a bounded repair exercise with an independently checked row assignment. It cannot establish that a model can repair it or that the problem has a unique unrestricted solution. The check excludes shared Core, MCP, bank-event ordering, full task grading and agent trials. A model pilot with a provisional allocation and any change to table size await reviewer agreement.

[Recorded output](result.json)
