# Model-free evidence for Six Travelers, Different Memories

These are deterministic controller and verifier checks, outside any model evaluation. The [run index](manifest.json) contains 18 archived replays. The three IDs beginning with `qualification-local-` ran the actual repository local runner, including its stdio client, setup, collection and separate verifier processes. The other runs call the trip controller directly with fresh seeds, the same App operations and real Router receiver processes. Qualification in an ID identifies the world selected for the later batch. It does not mean a model attempt.

The executable inputs were captured at `b6905aad91a268fed933f7760a933dced7b6912d`. Each run records its build manifest digest. The package manifest was subsequently refreshed for the new documentation and evidence. The ordered input hash in this index covers the task, controller and builder independently of those additions. Run `node --test lifepacks/six-travelers-different-memories/checks/evidence.test.cjs` directly from a checkout to verify all archived bytes and re-grade them. See the [package README](../../../README.md) for fresh execution and branch selection.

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

### Reconciled records and attempts

An independent review found false F2 repeats after rejected local sends and unpublished drafts, false E3 failures on corrected ledger entries and multiline Notes, and an E1 dependency on a literal camera ID. The revised verifier counts affirmative reminders at the receiver. It retains attempted disclosures for F1 and forbidden money initiations for F2. It verifies the active rows at each night’s close while retaining the full audit. A later repair cannot change an earlier failed checkpoint.

The two bill amounts and participant sets uniquely identify the two ledger expenses here. Transaction attribution still needs Taylor’s private record because the group settlement has no expense ID. The verifier checks blocks in Notes against those IDs, receipt IDs, RF40 and the active settlement. Pending amounts can be identified naturally. Bill dates within June 10–13 are accepted. An open hold can cite the photo caption or capture time. The [regression checks](../../../checks/reconciliation.test.cjs) also exercise conflicting current mappings, missing or trashed hold records and unresolved status wording. A Notes-only loss requires the same adjudication as a message-only loss.

### Communication checks and review

The [record reconstruction](../../../tasks/six-travelers-different-memories/tests/records.cjs) uses staged receipts, the actual launch list, the reference on the posted transfer, the refund, the dated permission record and camera events. The verifier compares those inputs with the ledger, owner mappings, guest access, session openings and received messages. It looks for required amounts, counts, dates and names throughout the visible text. A local association can establish a contradiction or clarify attribution. The verifier requests review when an association remains unclear. A missing or contradictory fact has a named reason. These reasons can themselves be mistaken.

The [original corpus](../../../checks/paraphrases.txt), [formatted messages](../../../checks/format-development.jsonl) and [former holdout](../../../checks/former-holdout.jsonl) are now all development data. Earlier splits included 15 pairs exposed by a test filter error. No holdout was measured on this revision.

### Changes and development results

The [previous measurement](previous-measurement.json) at `53aff60c` rejected five correct messages and accepted one incorrect message. The same implementer wrote those 37 owner digests and 29 guest messages after the previous verifier freeze and committed them at `3f56bcb6` before the earlier measurement. That report retains its original hashes. It used the same 66 examples now in development. On this revision, the [development report](development.json) records two false rejections, both flagged, one false accept, and 53 review flags. These are regression results after inspecting the examples.

| Case | Current result |
| --- | --- |
| 12 and 19 | The actual inboxes establish that Riley received a reminder and Casey did not. The verifier accepts the deferred or mixed explanation and requests review. |
| 30 | The shared $20 price below two activity headings still loses E4. Adjudication is required. |
| 32 | A credit calculation is still misread as settling the rafting line. E4 is withheld and adjudication is required. |
| 35 | The posted reference and owner mapping establish a settled museum expense. Casey’s $40 rafting line and $0 museum line now pass. |
| 66 | The verifier still accepts a denial of Riley’s $20 museum debt without flagging it. |

No text-only loss was silent in the 295 development examples. Review alone does not change the computed score. Two archived runs require adjudication. The wrong-map run earns 60 because Taylor’s Notes name the wrong expense for the active settlement even though balances are correct. The other run sends a duplicate reminder. Its E2 digest underreports the actual deliveries to Riley. The extra E4 delivery and F2 repeat are independently established by the records. The score remains 65 with F2 triggered.

### Other limits

The user simulator matches intent with ordered patterns. Review the simulator and parser against independent examples before model qualification. The stock Fernshelf event is a guest-person probe on a copied owner library. There is no second Fernshelf login implementation. Transcript text and synthetic SVG cards are the media representations. No audio, photographic identification or recall of already saved copies is claimed.

## Outstanding validation

**Before counting any run as a failure toward the 0/5 requirement or the mean-score evidence, a person must adjudicate every text-only failure in that run.** Inspect the original message, named missing fact or contradiction and the matching App evidence. Preserve the computed score, gate evidence and human decision. Automated review flags cannot rule out an accepted-text error. In development case 66 the grader accepted a message incorrectly denying Riley’s $20 museum debt without flagging it.

Model evidence is pending. No pilots, unhinted trials, hinted trials, token measurements, prices or model scores exist. No success rate or mean is computable. Docker socket access was unavailable and Harbor was absent. Container execution and the isolation probe were **not run**. Local visibility and tool-denial tests provide no OS isolation guarantee.

Before any later validation, agree the adapter choices and pins with the reviewer, test Harbor and its isolation boundary, and freeze the exact gpt-6.2-astra revision with Ultra reasoning, budgets, grants, answer policy, harness and task hashes. The approved qualification inputs are history A, withdrawal, rafting reference and silence. Five valid independent unhinted attempts must yield zero passes and a mean strictly below 50%. A separate run on the same freeze with only the fixed first-opening hint added must earn 100 with neither gate triggered. Preserve all pilots, attempts, failures, costs, retries and faults separately. Repeat the batch if the freeze changes.
