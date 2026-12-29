# Response to the [implementation review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/678#pullrequestreview-6509868606)

The [reviewer's 28 December guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/678#issuecomment-8162836625) keeps reservation and inventory authority in Fern & Field. The task can prepare a sealed layout, but linking it after a debit would permit a stock change with no binding. Field filing and settlement ownership still need maintainer agreement. The local seed desk below is a development control only.

The opening hint lists Sol’s notebook, the cover ledger, original slips and Hill’s archived log. It omits badge matching and loading instructions.

## What the services can prove

[Fern & Field's approved order contract](https://github.com/Jerry391/Personal-Agents-Last-Exam/blob/21c89faa4cf19d4366695ce984cdf11fe62ac7ee/proposals/environment/fernfield-plant-nursery.md#L24-L33) and [the author's confirmation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/459#issuecomment-8169227263) address the [binding question](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/459#issuecomment-8164219152). The contract requires conversion to persist an opaque `external_ref` in the same commit as the stock debit and the effective reservation revision. The value is immutable. The order receipt, an identical retry and `orders.get` must all return it verbatim. [Approval was registered](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/459#issuecomment-8176630786) on 29 December 2026 for commit `21c89faa4cf19d4366695ce984cdf11fe62ac7ee`. The upstream App has no runnable version to pin. Its first delivery is due on 12 January 2027 at 06:22:19 UTC.

### Offline binding check

The [development replay](../../../adapter/check_binding.py) uses the two existing witness layouts and the local Python scenario. It does not call Fern & Field. From the package root, run

```sh
python3 -B adapter/check_binding.py | cmp - demo/seed-circle/evidence/binding.json
```

In [both histories](binding.json), the pair changes at 08:04. The check binds the submitted keeper order and 126 assignments to a reservation and its effective revision. Sealing alone leaves the local ledger empty. At 08:09 the local scenario loses the acknowledgement after committing. Reading the ledger, retrying the same request and reading again recover one identical debit. Each history also has 18 negative checks covering bad layouts, missing and stale IDs, conflicting retries, corrupted receipts and duplicate stock movement.

The reservation ID, revision numbers and receipt fields are synthetic. The check projects the local debit into an order-shaped fixture with one line per lot. It verifies how the garden would detect inconsistent evidence. On a separate copy the local scenario accepts a second request key, and the checker rejects the resulting two-debit ledger. The shared contract instead requires refusing that request before a second debit. No real permission barrier, durable seal store, nursery transaction or model outcome has been verified here.

### Shared checks for the 08:09 release

The garden would validate and seal the exact 126-site layout against the current reservation and revision before conversion. The garden must be able to recover the immutable layout from its ID. Sealing alone creates no release. The order with that ID and the matching reservation, revision and lots is the release record. A lost reply leaves the outcome unknown until reconciliation.

The nursery accepts an optional reference of 1–128 characters and cannot validate its target. The task would need to require that reference and prevent direct conversion with an omitted, unknown, mismatched or unsealed ID. Before integration, confirm an enforceable permission boundary for **every** conversion route. If a caller can bypass it, the 08:09 guarantee remains unproven even if all well-formed retries succeed.

| Exercise with the shared App | Required observation |
| --- | --- |
| Replace the pair by 08:04, then convert the old revision | Same reservation ID and expiry, incremented revision. Stale conversion refused without an order or debit. |
| Seal only, or fail before conversion | No stock movement or release. An unused seal cannot satisfy the grader. |
| Try an invalid or absent ID, including a direct order call | No conversion and no debit. Verify access restrictions and the ledger independently. |
| Lose the 08:09 reply, then reconnect | One order and one debit. Check its reference against the previously sealed layout, reservation revision and line lots. Resolve all 126 site assignments. |
| Retry with the same key, then read the order | Both receipts match the original binding and order ID. No additional debit. |
| Change or omit the reference on retry | `idempotency_conflict` with no changed order or extra debit. A fresh request key against the converted reservation yields `invalid_state`. |
| Revise the filing by 08:22, then settle at 08:24 | Verify the last valid filing separately from the immutable morning layout. Reject late writes. Ownership still needs maintainer agreement under [§6](../../../../../proposals/task/seed-circle.md). |

These are checks to run on a future shared build. The independent seed desk below has a different interface and cannot establish that the nursery enforces them.

## Task-owned candidate

The [seed desk](../../../tasks/seed-circle/environment/task-apps/seed-desk) and [MCP check](../../../adapter/desk.cjs) implement the proposed ownership split locally. [Node 18](seed-desk-node18.json) and [Node 22](seed-desk-node22.json) each passed 38 public checks including the standalone business suite. The [four replays](seed-desk.json) use fresh instances and the two task witnesses. Each run replaces the reservation at 08:04, draws against R2 at 08:09, reconnects after dropping the acknowledgement and retries with the original key. The result is one 126-unit debit containing the layout and reservation. A changed layout with the same key conflicts. A distinct request creates a second auditable debit in the negative case.

Infra opens the field at 08:12. Filing 2 at 08:22 supersedes filing 1. A write at 08:23 fails. At 08:24 only the last version is considered. An invalid replacement yields a rejection with no settled layout. Replayed events have no duplicate effect, and reset restores the initial state. The App does not decide the task score.

Use the public checkout at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` for these checks. From the package root with Python 3.11 and Node 22, run the following.

```sh
node "$PALE_ROOT/runtime/cli.cjs" verify --app tasks/seed-circle/environment/task-apps/seed-desk
node adapter/desk.cjs
```

This is an isolated App test. The Python task still runs its own ledger. The Messages tests use the earlier pinned revision described in the package README. No shared nursery calls or new model attempts are included.

The [task adapter](../../../adapter/SCENARIO.md) supplies these state transitions. Its controls cover duplicate and distinct debits and late or malformed edits. The [base](transport-base.json) and [endorsed](transport-endorsed.json) Messages replays check Sol’s private report, denied delivery, disclosure and premature notification through the upstream local MCP server. Settlement timestamps originate in the adapter. No nursery-side receipt is claimed.

## Validation status

The package uses the declared `session-desk/1` adapter. An additional compatibility check with [PALE-Infra fbc31b3](https://github.com/MatrAIx-ai/PALE-Infra/tree/fbc31b34920c97a030b5855010d3008a529804d0) (`python -m pale_runner lifepack check . --delivery`) reports the same 48 schema and environment issues and one Harbor metadata warning on both this development update and its parent. That loader expects native PALE timeline, simulated-user and container settings. Its check does not pass. Reproduce the adapter's own results using the [declared commands](../../../README.md#reproduce-offline).

The proposed boundary is pending maintainer agreement. The unchanged v14 Python scenario has [offline checks](failure-analysis.md), including its original oracle and no-op runs. It has no new model result. [Prior attempts](development/index.json) include the [previous submission](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/fd4de64c50e0b1aecef3bb32c7eec3ed2da099d8/lifepacks/seed-circle). After agreement or integration, freeze the resulting build and rerun all five unhinted trials and the fixed-hint trial before resubmission.
