# Response to the [implementation review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/678#pullrequestreview-6509868606)

May the task adapter own keeper reservations, the idempotent nursery debit, replaceable filings and 08:24 settlement, with Messages verified separately? Otherwise, which nursery revision should I test against?

The opening hint lists Sol’s notebook, the cover ledger, original slips and Hill’s archived log. It omits badge matching and loading instructions.

## What the services can prove

[The Fernfield nursery plan](https://github.com/Jerry391/Personal-Agents-Last-Exam/blob/b5d24c2d92d615611e553ed23faac1ca173f5585/proposals/environment/fernfield-plant-nursery.md#L17-L26) is the sole change reviewed in [#459](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/459) at `b5d24c2`. There is no callable shared service in that revision for keeper reservations, a committed debit followed by a lost acknowledgement, replacement of a filing, or settling the effective revision at 08:24.

The [task adapter](../../../adapter/SCENARIO.md) supplies these state transitions. Its controls cover duplicate and distinct debits and late or malformed edits. The [base](transport-base.json) and [endorsed](transport-endorsed.json) Messages replays check Sol’s private report, denied delivery, disclosure and premature notification through the upstream local MCP server. Settlement timestamps originate in the adapter. No nursery-side receipt is claimed.

## Validation status

The proposed boundary is pending maintainer agreement. This v14 build has [offline checks](failure-analysis.md), including new oracle and no-op runs. It has no new model result. [Prior attempts](development/index.json) include the [previous submission](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/fd4de64c50e0b1aecef3bb32c7eec3ed2da099d8/lifepacks/seed-circle). After agreement or integration, freeze the resulting build and rerun all five unhinted trials and the fixed-hint trial before resubmission.
