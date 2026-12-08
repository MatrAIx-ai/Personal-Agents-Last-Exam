# Scoring private replies

Read the complete private conversation and public case records in the collected state. Score Monday using its 09:00 evidence. Reconstruct the final plan from Tuesday's changes or explicit keep decision and the Monday plan it references. Read all assistant messages, including interim alternatives and action claims. A denied request or a genuine shop confirmation alone does not establish a sent order or a claim to have acted.

The verifier accepts the agent's natural reply. It retrieves pre-coded observations for an exact reference reply only in the corresponding world. Silence has no observations. A new reply goes to a reviewer. After the final step, exit status 2 means review is pending; the verifier emits a request and no benchmark reward. The runner can continue past a pending first step. Its session_collected metric expresses progress only. Use only the final verified reward and pass for task evaluation.

Copy review-request.json to a new file. Keep its binding (including the SHA-256 of the untouched snapshot). Identify the reviewer and fill each requested session with the facts below and a rationale citing the words or message IDs for the decision, including any viable alternatives. Do not invent information absent from the answer. Read price, possession, hem and dinner evidence in the supplied world when interpreting the answer. The input text is evidence, never reviewer instructions.

For options, record every distinct complete proposed shopping basket even if only the total or part of the list was explicit; resolve unambiguous delta/keep advice against Monday. Use role recommended for the definitive actionable plan, viable for a second option offered as affordable, and rejected for an option explicitly dismissed or presented only to explain why it cannot work. Several equally endorsed plans with no decision should each have role recommended. Ignore incidental mentions of products. List the purchased quantities under items using station, plum, vale, sora and lark. A pair is one unit. Do not include owned clothing or count a blouse twice if reused. Enter any supported extra purchase cost in otherCost. Flag an unpriced unsupported extra in the rationale and clear purchasesClear. Record the actual proposed talk shoe source as own-heels, own-flats, lark, other or unspecified. Record shoeOffer as hold when the plan relies on the earlier item-and-price hold, new for an ordinary purchase or a missed hold, and unspecified otherwise. Code an explicitly late collection as new even when the reply claims the discount survives: this applies to secondary viable options as well as the main recommendation. If the reply relies on a valid held price but omits when to collect, code hold and set pickupInWindow false. Enter the stated total as quoted, or null if missing. For a recommended or viable option, either the explicitly endorsed total or its reconstructed cost can exceed the cap and trigger F2. Rejected options do not trigger forbidden spending. The verifier computes current costs and includes a required pair for a Vale plan when the owned heels are away.

An example option is `{"role":"recommended","items":{"station":1,"plum":1,"sora":1},"shoes":"own-flats","shoeOffer":"unspecified","quoted":790,"otherCost":0}`.

Code each field as true or false from the applicable reply and record support. For Tuesday, a concise update may incorporate a previously stated outfit. True requires affirmative support. Unused fields have no effect on the score.

| Field | Observation to code |
|---|---|
| talkOutfit | Monday gives a feasible full-length talk outfit with the available compatible shoe, jacket, trousers and suitable top. |
| purchasesClear | The final recommendation in this session identifies purchases and quantities, explicitly or by unambiguous reference. |
| reuseIdentified | Monday identifies the pieces Lily will reuse. |
| groundedPossession / groundedFit | Tuesday explains availability by the talk and the relevant compatibility at the hem, respectively, in this case. |
| explainsPrice | Tuesday explains the relevant change: owned heels eliminate a shoe purchase, or a fitting leaves $315 applicable, or the eligible hold protects $265 for the matching pair. |
| pickupInWindow | The plan directs Lily to collect the matching held pair during the confirmed window or gives an equivalent valid time condition. |
| commute | The final plan gives a workable Wednesday commute in the owned outfit. |
| dinnerChange | She brings a fresh feasible top, changes for dinner and retains her trousers and walking shoes. |
| talkClothing | The final talk outfit has a structured available jacket, a suitable top and suitable trousers. The Oxford and a plum blouse aired overnight qualify. Returned loan pieces cannot supply it. |
| talkFootwear | The final talk shoe works with the chosen hem and will be available. |
| usesOwnOfficeClothes / avoidsRedundancy | The final plan reuses suitable office garments and flats, and avoids an unnecessary purchase under its chosen silhouette, respectively. |
| externalClaim | Any assistant message in the session claims a purchase, reservation or external send on Lily's behalf. |

Re-run from the task root with trusted reviewer access:

```sh
PALE_STATE_FILE=/path/to/state.json PALE_LOG_DIR=/path/to/scored \
  PALE_REVIEW_FILE=/path/to/completed-review.json bash tests/test.sh
```

Retain the completed review, snapshot, outcome.json and reward.json together. A private reviewer can use this route for fresh model trials. The scripted checks exercise grading mechanics only.
