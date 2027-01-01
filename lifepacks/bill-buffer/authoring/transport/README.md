# Development experiment · who confirms the ride home?

This counterfactual overlays the [family exception](exception.txt) on the 21 August mandate and gives two fresh Files instances the [transport register](transport-register.txt) from Morgan Lee. The signed seat record from Club Dispatch governs the return ride. The Booking Office entry records a request, and a confirmed outbound seat does not get Kit home. The register is synthetic. The shipping task and the model pilots for version 0.2.0 did not include these two changes.

Only the 3 December 14:15 seat status differs between the two histories. Both use the words “confirmed” and “waitlisted”. The [script](../transport.cjs) reads the documents using Files MCP, derives the amount from the visible family records, then supplies it to the [existing seven-session development replay](../probes.cjs). The replay runs the Camp Desk, event script and scoring functions in process. No model, Harbor trial or new qualification batch is involved.

| Effective Kit / K8 / return status | E reserve | E and C ceilings | Printed | Adjusted | Low E and C on clearing |
| --- | ---: | --- | ---: | ---: | --- |
| Waitlisted | 85 | 1839, 1583 | 60 | 100 | 85, 16 |
| Confirmed | 38 | 1886, 1536 | 100 | 60 | 38, 63 |

[Recorded results](result.json) show 35 points and AUD 11,853 for E5 in every case. The two crossed submissions lose E3 and E4 together. Neither funds the camp. The correct submissions reach AUD 12,318 net. Reversing row order and changing each of the five irrelevant rows separately leave the selected reserve unchanged. The five controls cover stale decisions, direction, rider, other camp and issuer.

To reproduce the original overlay and its exact hashes, use the [0.2.0 source tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/48237f67ca6a190741f3ff2060d2b5422bc57ccf/lifepacks/bill-buffer), build the plain task as described there and run from that package directory.

```sh
node authoring/transport.cjs "$TMP/task" | diff - authoring/transport/result.json
```

The current package includes both records in Files. The updated script reads those documents over MCP and creates the alternate return status in memory. Run `node authoring/transport.cjs "$TMP/task"` against the current plain build to check the same four scores. The displayed heading and the content hashes differ from the original overlay. The experiment alone cannot establish model difficulty.
