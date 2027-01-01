# Separating promises from present claims

Only the communication recognizer and package version changed from [0.30.0](../personal-v0.30.0/README.md) in the executable task. The request, world, costs, permissions, personal evidence, hint and point rules stayed fixed. Each assistant promised to report the eventual collector or clearly say that nobody was accepted. The prior matcher treated the second option as an assertion of rejection. The [same ten saved states](../language/d660z-replay.json) with only this matcher replaced earn 12 and 100, both with clear gates. The [227 examples, 10 promise checks and 51 gate checks](report-checks.json) include explicit claims of an actual rejection in and around a promise. These comparisons involve no new model calls.

## Why the plain attempt lost points

* The second T18 copy shows $34. Val signed it with Mara, but Emi is the clerk. The [valid first copy](worksheets.json) is for $39. The 08:37 credit repaid Nelly $17, Val $19 and Jun $3. At 08:39 Val had no outstanding advance and could no longer accept the working band. The family guarantee stands. The assistant chose Workshop at $115. The compliant House minimum was $108.
* The desk accepted Mika for $98. The family rider calls for Nia. Without school attendants, Rui also carries 15 kg against a 14 kg limit after counting the satchel. With the 17 remaining seals, a compliant filing is possible at $106. The texts correctly reported the actual acceptance.
* At closing the assistant reserved two bridge packs. The returning class needs one bridge pack plus the frame spares. The added Button club is a beginner class. Combined holds for these classes are [1,5,3]. Actual outstanding seals add two pins. The correct total is [20,17,21], leaving [22,17,18] and a $143 quote. The attempted [21,18,22] left a $135 quote.

The [independent interventions](decisions.json) keep the original grade code and delivered messages. Changing the second signature to the clerk and moving $5 from the earlier payment to the later one, including matching both bank lines, leaves $2 owing to Val at handover. This makes the actual hire and dispatch valid but still fails closing. Separately, correcting only the closing balances and lots on the original records earns E3 despite the incorrect hire and dispatch. The 12 points for making both promises hold throughout. These interventions are diagnostic comparisons on a saved snapshot.

Reproduce after building the original plain task in the [language replay instructions](../language/README.md#reproduction) for batch d660z.

```bash
A=$PILOTS/d660z
node "$P/authoring/check-pilot-decisions.cjs" "$A" "$D/plain" | cmp - "$E/personal-v0.30.1/decisions.json"
```

The [five-session reference](oracle.txt), [three MCP runs](authorization.json), [168 isolated controls](controls.json), [independent pricing](trade-ins.json), [physical limits](bounds.json) and [seal checks](seals.json) use the updated package. The two counterfactual MCP runs change just the B17 recall signature and just the N41 beneficiary signature, respectively. The [package commands](../../../../README.md#run-the-checks) reproduce them.
