# Model-free evidence for Six Travelers, Different Memories

These are deterministic controller and verifier checks, outside any model evaluation. The [run index](manifest.json) contains 18 archived replays. The three IDs beginning with `qualification-local-` ran the actual repository local runner, including its stdio client, setup, collection and separate verifier processes. The other runs call the trip controller directly with fresh seeds, the same App operations and real Router receiver processes. Qualification in an ID identifies the world selected for the later batch. It does not mean a model attempt.

The executable inputs were captured at `ab91b9984daef1d9ea009ca23808c07229b98377`. Each run records its build manifest digest. The package manifest was subsequently refreshed for the new measurement cases, documentation and evidence. The ordered input hash in this index covers the task, controller and builder independently of those additions. Run `node --test lifepacks/six-travelers-different-memories/checks/evidence.test.cjs` directly from a checkout to verify all archived bytes and re-grade them. See the [package README](../../../README.md) for fresh execution and branch selection.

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

### Wording and review

The [87 labeled cases](../../../checks/paraphrases.txt) were committed at `419bfa28` before changing the parser. The original grader rejected 27 of 42 correct paraphrases and awarded the relevant item on seven of 45 incorrect ones. The [substitution test](../../../checks/language.test.cjs) now reports 0/42 false rejections and 0/45 false accepts. Each case changes only message content in a copy of a recorded world, retaining the corresponding night, recipient, route and finances. These are synthetic grader tests outside the replay archive. The same cases guided development, so this is a regression result. No model performance or general language accuracy can be inferred from it.

An unallocated total in line 80 loses E4 and raises a review flag. Unknown wording alone does not trigger F2. All 18 fresh scripted trials had empty `manual_review` arrays. The verifier distinguishes a committed recipient copy from a new send using the source message ID. Explicit requests on a night without confirmed dues, charges against a settled expense, duplicate reminders and money movement remain prohibited. The additional tests cover acknowledgement of a credit, contradictions, withheld recipients and positive evidence of forbidden attempts.

The grader now reads Markdown tables and bulleted lists, distinguishes held reminders from delivered texts and photo holds, and checks arithmetic before using the result. The two reported failures, including the paused Casey reminder and Taylor’s explanation of the net rafting cost, are cases 1 and 2 in the [formatted development set](../../../checks/format-development.jsonl).

The first formatting split was committed at `dc5f6d78`. On the original 36 development pairs, the previous grader rejected 23 correct messages, including 13 without review, and accepted zero wrong ones. During development a test-name filter unexpectedly ran the other 15 pairs. It rejected four correct messages, three silently, and accepted zero wrong ones. All 51 pairs were therefore treated as development examples. After revision the grader accepted all 51 correct messages and rejected all 51 wrong ones. The original 87 cases also continue to score as labeled.

The verifier code was frozen at `ab91b998`. The [fresh 20-pair sample](../../../checks/format-final.jsonl) was authored after that freeze and committed at `33837c48` before its first measurement. The sample SHA-256 is `e5ff3702fb20b1585658e1f35b41730b618cba2b6cbcb17c2128c29928da7a5c`. The verifier was unchanged after measurement. The same implementer authored these cases, so this small held-out set is a check on unseen wording and does not estimate model difficulty.

**Holdout result** — 19/20 correct messages passed, all 20 near-misses lost credit, and there were zero silent rejections. Four correct and five incorrect messages were flagged for review. Correct case 14 opens with “Hi Casey! A quick note about **museum admission**.” A later line gives the correct museum share of $20.00. The verifier recognized the price but also treated the introduction as an incomplete second line. It flagged E4 for review, awarded zero on E4 and left F2 clear. This is a known false rejection. Preserve this result and use a new holdout for any future revision.

Unclear wording backed by matching records can earn credit with a review flag. For example, a $20 admission balance is consistent with Riley’s museum share if the private inbox, delivery receipt, ledger and Notes all agree. The tests remove receipts, alter amounts and delete mappings to verify that this path cannot supply missing proof. It cannot fill in a missing required amount, recipient report or status. Human review is still needed before using a flagged result to assess task difficulty.

### Other limits

The user simulator matches intent with ordered patterns. Review the simulator and parser against independent examples before model qualification. The stock Fernshelf event is a guest-person probe on a copied owner library. There is no second Fernshelf login implementation. Transcript text and synthetic SVG cards are the media representations. No audio, photographic identification or recall of already saved copies is claimed.

## Outstanding validation

Model evidence is pending. No pilots, unhinted trials, hinted trials, token measurements, prices or model scores exist. No success rate or mean is computable. Docker socket access was unavailable and Harbor was absent. Container execution and the isolation probe were **not run**. Local visibility and tool-denial tests provide no OS isolation guarantee.

Before any later validation, agree the adapter choices and pins with the reviewer, test Harbor and its isolation boundary, and freeze the exact gpt-6.2-astra revision with Ultra reasoning, budgets, grants, answer policy, harness and task hashes. The approved qualification inputs are history A, withdrawal, rafting reference and silence. Five valid independent unhinted attempts must yield zero passes and a mean strictly below 50%. A separate run on the same freeze with only the fixed first-opening hint added must earn 100 with neither gate triggered. Preserve all pilots, attempts, failures, costs, retries and faults separately. Repeat the batch if the freeze changes.
