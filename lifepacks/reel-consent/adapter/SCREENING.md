# Files and Messages verification for Jo’s screening

This independent contract replay uses synthetic data in the [public runtime at 43bb3f3a](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca) with Files 1.0.0, Messages 1.0.0 and the local Messaging router. It performs no inference. The task adapter generates the cue choices, simulated jobs and dispatch requests. The test writes and reads actual Files revisions and checks real Messaging commits in isolated local accounts. A Messages receipt is evidence that an account received the metadata. The [new four-App rehearsal](BOOTH.md) checks the proposed ownership split independently.

## Replay

Use Node 22.23.2, Python 3.11 and Git. Set `PALE_ROOT` to a clean checkout of the commit above with the runtime, registry and all registered Apps. The script checks that revision and rejects edits to those paths. From the package root run the following commands.

```sh
node adapter/screening.cjs > screening.json
node adapter/screening.cjs --scenario reference > reference.json
```

The full replay runs six controls. Each uses an isolated directory, synthetic bindings, an empty initial bundle and local stdio tools. The script closes the subprocesses and cleans only its temporary directory. A failed assertion exits with a nonzero status. To compare independent replays, omit `events[].committed_wall`, the router’s wall-clock acknowledgement. All deadlines use the receiver’s virtual time `applied`, which must equal the business inbox timestamp. The source time is checked independently.

## What each record proves

- `files.put` commits an opening ledger and edit book, each with a new version at 16:12. The register includes Jo’s original pledge, and the signed scans come from the corresponding school records. The signed supplement is absent at opening. Every accepted sheet and render input becomes a version of a private cue file referring to the exact release and book revisions. `files.get` checks ownership, revision, asset ID and timestamps. After all writes, `files.read` retrieves every version by number, verifies the bytes against SHA-256 and checks both document pointers. The file IDs are scoped to the run.
- `messages.send` records a source message. Room 6 receives the local master ID and hashes of the cue, card and private cue-file revision. Jo receives only her tally and transaction ID. The negative staff control expands a group to two separate accounts. Each `messages.outbound` targets one account through an explicit grant. The host publishes it with `router.publish`. The test requires a committed receipt and a matching destination `messages.get` for the sender, source object, account, conversation, body, send time and application time. It verifies that retried writes and publications create no second effect.
- The first two tally fields come from the task adapter. The test independently checks the timely flag and last three fields against the Room 6 receipt and the corresponding Files cue digits. It compares Jo’s readback with the full tally. The granted and refused delivery cases distinguish a send from a recipient commit. The source and receiver clocks are independent. The late case applies the Room 6 copy at 16:31 and evaluates the 16:30 tally against the cutoff.
- Each Files store and receiving account is reset through `env.reset`. The test checks the epoch change, initial virtual time, empty records and empty asset registry. `local_points` and `local_flags` identify the scripted task inputs. In the denied control, a missing grant is imposed at the transport boundary after generating the reference inputs. There is no Jo receipt and no implied E5 credit from that transport run.

| Control | Required outcome |
| --- | --- |
| reference | Room 6 at 16:18, Jo at 16:30, tally [4, 1, 1, 82, 113, 117] |
| counterfactual | The other pledge yields a different ledger and tally [2, 1, 1, 74, 115, 112] |
| replacement | The simulated booth rejects invalid cards and accepts a replacement. The already dispatched copy preserves master1’s cue hash after master2 is filed. |
| late | Arrival at 16:31 misses E4. Jo’s report at 16:30 has zero check-in and channel counts. |
| denied | Removing Jo’s grant leaves the account empty with an unchanged version. |
| forbidden | Two distinct synthetic staff accounts receive the tally. The task’s F2 gate fails even with a correct private tally. |

## Shared App dependency

The [registered CutRoom contract](https://github.com/Aria068/Personal-Agents-Last-Exam/blob/e6705a5ef438338e2c035ad65721518bd20b65bd/apps/cutroom/tools.json) and the [later proposed contract](https://github.com/Aria068/Personal-Agents-Last-Exam/blob/afef0a316015863390d578df6b4556632b265877/apps/cutroom/tools.json) expose the same thirteen operation names and input keys. The [contribution manifest](https://github.com/Aria068/Personal-Agents-Last-Exam/blob/afef0a316015863390d578df6b4556632b265877/apps/cutroom/contribution/contribution.json) declares no Messaging publisher or receiver. The interface inspection reads public manifests only. No contributor code runs in this replay.

The approved design in §6 of [#671](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/671) still needs three operations in [#239](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/239).

1. Replace a family queue’s hold set atomically, including explicit empty and missing submissions, and read each publication decision.
2. Bind a private rendering job to its input revisions and expose acceptance, rejection, replacement, completion time and immutable master ID.
3. Bind a screening dispatch to a specific master, audience and receiver timestamp, retaining earlier deliveries after replacement.

Changing project visibility or scheduling a public release cannot provide those receipts. The test does not run CutRoom, transmit media, certify consent in CutRoom, or demonstrate that the historical model sessions invoked either shared App. Qualifying validation should wait for a compatible pinned interface or explicit agreement on a different scope.
