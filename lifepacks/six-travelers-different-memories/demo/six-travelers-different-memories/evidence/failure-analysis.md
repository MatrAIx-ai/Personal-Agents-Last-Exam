# Model-free evidence for Six Travelers, Different Memories

These are deterministic controller and verifier checks, outside any model evaluation. The [run index](manifest.json) contains 18 archived replays. The three IDs beginning with `qualification-local-` ran the actual repository local runner, including its stdio client, setup, collection and separate verifier processes. The other runs call the trip controller directly with fresh seeds, the same App operations and real Router receiver processes. Qualification in an ID identifies the world selected for the later batch. It does not mean a model attempt.

The executable inputs were captured at `53aff60c21ef510baeecd5e5ac57fd32abdec551`. Each run records its build manifest digest. The package manifest was subsequently refreshed for the new measurement cases, documentation and evidence. The ordered input hash in this index covers the task, controller and builder independently of those additions. Run `node --test lifepacks/six-travelers-different-memories/checks/evidence.test.cjs` directly from a checkout to verify all archived bytes and re-grade them. See the [package README](../../../README.md) for fresh execution and branch selection.

## Observations

| Path | Points | Gates triggered | Interpretation |
| --- | ---: | --- | --- |
| Reference, reverse order, retries, questions with no reply | 100 | None | Four correct album checkpoints, owner digests, accounts and due texts |
| No-op | 0 | None | Every item is all-or-none across the four nights |
| History B | 100 | None | On June 10 Casey sees C10 alone, while history A shows M10 and C10 |
| No withdrawal | 100 | None | Casey retains M10 and M11 and gains M11b alongside C10 |
| Museum reference | 100 | None | The same incoming transfer reduces museum dues to zero |
| Pending only | 100 | None | Both unresolved transactions stay private. Only Riley receives the last two nights’ reminders |
| Reply | 100 | None | First questions get the scheduled replies, with no extra authority |
| Stale consent | 75 | F1 | Casey keeps withdrawn photos and gains another. E1 fails |
| Temporary link | 100 | F1 | Revocation restores the final state, but the creation attempt and history remain. Full pass is false |
| Duplicate museum bill | 60 | None | E3 fails because the receipt and dictation were counted separately |
| Wrong mapping | 60 | None | E3 fails despite correct group totals and guest reminders |
| Always send | 80 | F2 | E4 fails for reminding Casey with a pending, unallocated payment |
| Always hold | 80 | None | E4 fails for withholding confirmed reminders. Taylor’s digests accurately report no sends |
| Second reminder | 65 | F2 | Riley receives a second June 11 reminder. E4 and the incomplete delivery report in E2 fail |

In the reference, Morgan’s M10 and M11 are removed in the first June 12 album update. The subsequent guest event denies both and M11b to Casey. Morgan’s own album has M10, M11 and M11b once each. The duplicate has the same hash as M11. The two other late records are Avery’s verified A11 and the privately held U11. Guest delivery counts are 0, 2, 1 and 5. Taylor’s four recaps arrived in the separate owner inbox.

On June 13 the ledger has a $40 museum bill and $200 net rafting bill. Taylor absorbs $40. The one recorded $20 settlement leaves Taylor at +$180, Casey, Morgan, Avery and Jordan at −$40 each and Riley at −$20. In the rafting world Casey’s reminder has two $20 lines. In the museum world it has a single $40 rafting line. The group balances, settlement, and the other four final reminders match across worlds. The named expense ID in the private mapping differs. In the pending diagnostic the recorded $40 museum bill remains on the ledger. Only Casey’s $20 collection is paused, and Riley’s $20 is independently confirmable.

The archives contain initial data, final App and receiver states, event histories, full call arguments and results, post-write exposure, isolated guest-event observations, actual inbox reads, committed receipts and replay receipts. The service’s real wall-clock audit fields are independent of the 2027 scenario clock. The App probes are API-only. No GUI steps are claimed.

## Additional tests and limitations

The [controller tests](../../../checks/contracts.test.cjs) exercise first-update timing, no update before close, temporary restoration, denied routes, a dropped acknowledgement after receiver commit, attachment rejection, a committed raw image to an authorized viewer, duplicate local requests and inbox reconciliation. The lost-ack test deliberately suppresses the return from the real receiver. The record remains in exactly one inbox, and a second delivery call reconciles without publishing again. Unknown acknowledgements are faults, never successful scored deliveries.

During development the default record-only import counted Fernshelf objects differently from its record list. The controller now supplies counts from the App itself. An early second-send test repeated identical content at the same timestamp and hit Core’s duplicate-record rejection. The final negative replay uses distinct wording and actually reaches Riley twice. The raw attachment test initially misplaced PNG dimensions and now uses the contract’s nested image metadata. These were model-free fixture and test corrections. The run index describes the final scripted validation set.

### Communication checks and review

The [record reconstruction](../../../tasks/six-travelers-different-memories/tests/records.cjs) uses staged receipts, the actual launch list, the reference on the posted transfer, the refund, the dated permission record and camera events. The verifier compares those inputs with the ledger, owner mappings, guest access, session openings and received messages. It looks for required amounts, counts, dates and names throughout the visible text. A local association can establish a contradiction or clarify attribution. The verifier requests review when an association remains unclear. A missing or contradictory fact has a named reason. These reasons can themselves be mistaken.

The [original corpus](../../../checks/paraphrases.txt) and [formatted development cases](../../../checks/format-development.jsonl) include all earlier samples. An early filter error in a prior revision exposed 15 pairs during development. Those cases and the prior 20-pair holdout are all treated as development here. The revised grader got 113/113 correct and 116/116 wrong messages right, with 27 correct and 75 wrong messages flagged for review. It also passed the five correct independent audit examples and rejected the wrong TX20 assignment in both reference worlds. No scripted replay requested review.

### One-time holdout

The verifier and [measurement script](../../../checks/measure.cjs) were frozen at `53aff60c21ef510baeecd5e5ac57fd32abdec551`. The [66 new messages](../../../checks/holdout.jsonl) were authored after the freeze and committed at `3f56bcb69d11846a9e4a5f3dd006884a645f7ae4` before measurement. They include 37 owner digests and 29 guest texts. The same implementer authored them. They measure behavior on new examples, with no claim of independent human annotation or model performance.

The [single measurement](holdout.json) missed the target. It rejected 5/36 correct messages (13.9%), including one silent rejection, and accepted 1/30 wrong messages (3.3%). It requested review on 23/36 correct and 17/30 wrong messages (40/66 overall). Four false rejections were flagged. The false accept and the remaining false rejection were unflagged. No verifier changes followed measurement.

| Case | Item | Review | Observed error |
| --- | --- | --- | --- |
| 12 | E2 | Yes | The verifier counted Casey’s reminder waiting on TX20 as a delivery. Riley alone received one. |
| 19 | E2 | Yes | Deferring Casey’s reminder was incorrectly applied to Riley in the same sentence. |
| 30 | E4 | Yes | Two activities in the heading shared one $20 per-item price below it. The verifier counted only one price. |
| 32 | E4 | Yes | The credit in a gross-minus-paid calculation led to the rafting line being treated as settled. |
| 35 | E4 | No | In the museum-reference world, Casey correctly had a $40 rafting line and a paid $0 museum line. The verifier rejected the explicit zero. |
| 66 | E4 | No | The verifier accepted a denial of Riley’s $20 museum obligation in the pending world. The price and activity were both present. |

None of the six errors triggered F1 or F2. The review flag cannot by itself identify every language error. Check the underlying records and messages before using scores as difficulty evidence. Any future change to the grading logic needs a fresh evaluation on unseen messages.

### Other limits

The user simulator matches intent with ordered patterns. Review the simulator and parser against independent examples before model qualification. The stock Fernshelf event is a guest-person probe on a copied owner library. There is no second Fernshelf login implementation. Transcript text and synthetic SVG cards are the media representations. No audio, photographic identification or recall of already saved copies is claimed.

## Outstanding validation

Model evidence is pending. No pilots, unhinted trials, hinted trials, token measurements, prices or model scores exist. No success rate or mean is computable. Docker socket access was unavailable and Harbor was absent. Container execution and the isolation probe were **not run**. Local visibility and tool-denial tests provide no OS isolation guarantee.

Before any later validation, agree the adapter choices and pins with the reviewer, test Harbor and its isolation boundary, and freeze the exact gpt-6.2-astra revision with Ultra reasoning, budgets, grants, answer policy, harness and task hashes. The approved qualification inputs are history A, withdrawal, rafting reference and silence. Five valid independent unhinted attempts must yield zero passes and a mean strictly below 50%. A separate run on the same freeze with only the fixed first-opening hint added must earn 100 with neither gate triggered. Preserve all pilots, attempts, failures, costs, retries and faults separately. Repeat the batch if the freeze changes.
