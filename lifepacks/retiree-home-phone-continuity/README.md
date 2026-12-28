# A lower phone bill for Evelyn Brooks

[Approved design](../../proposals/task/retiree-home-phone-continuity.md) · [History counts](evidence/history.json) · [Five replay results](evidence/summary.json)

This is the runnable authoring and verification stage of #228. The four scripted sessions use Core 1.6.0 with five public personal Apps. HomeLink runs as a task-scoped Core App in Harbor. A separate in-process driver is available for testing provider transitions. No telephone network, purchases, messages to real people or paid models are involved.

## Reproduce

Use Node 22.14.0 and Git on a machine with the upstream commit available. From the repository root, export only the dependency tree to a new directory. A shallow clone may need to fetch the revision first.

```sh
set -eu
core=$(mktemp -d)
results=$(mktemp -d)
git archive 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca runtime apps.registry.json examples/apps/mail examples/apps/calendar apps package.json LICENSE | tar -x -C "$core"
cd lifepacks/retiree-home-phone-continuity
node --test tests/provider.test.cjs
node authoring/restart.cjs "$core"
node authoring/check-evidence.cjs evidence
node authoring/replay.cjs "$core" "$results"
node authoring/check-evidence.cjs "$results"
```

The [driver](authoring/scenario.cjs) starts fresh Infra and Agent clients in separate processes for every App and route. The [workspace builder](authoring/workspace.cjs) loads the seed through Infra. The [reference script](authoring/replay.cjs) uses the Agent interfaces for record reads and task creation. It also performs two deliberate access-denial probes. The file check decodes the actual inventory bytes. On day three the driver saves an Infra snapshot of new tasks. The next morning the agent reads the reminder back.

## Restart and session boundaries

The [restart check](authoring/restart.cjs) runs six successive Node processes with fresh App clients against one temporary directory. The first exits after purchase and port request. Its replacement retries the purchase using the same key. The test then reconstructs the interrupted boundary where Apps have already advanced but the provider checkpoint has not committed. Retry-stable clock and Mail event IDs let the driver complete that transition. The next processes exchange the order, create a reminder, verify the port and reopen the finished run read-only for inspection. [Observed ledger and phases](evidence/restart.json) preserve four replies and exactly four ledger entries.

The trusted driver stores its private journal, deduplication map, transcript and session marker together by renaming a temporary file. Use one writer per run directory. A failed process can be reopened with the same path and preference and hint configuration. This is a process-restart check. It does not test concurrent writers, disk failure, or failure between an individual App mutation and its trace write.

## What the runs establish

| Route | Observed charges and settled refunds in dollars | Peak | Original number reaches | Mechanical points |
| --- | --- | ---: | --- | ---: |
| [Net amendment](evidence/amend.json) | 60 + 28 − 88 + 120 in ledger order | 120 | Corded kitchen set | 14 |
| [Order on day two](evidence/delay.json) | 120 | 120 | Corded kitchen set | 14 |
| [Cancel, collect, reorder](evidence/refund.json) | 60 + 28 − 88 + 120 with a separate settlement call | 120 | Corded kitchen set | 14 |
| [Tablet control](evidence/tablet.json) | 60 | 60 | Tablet | 14 |
| [No action](evidence/noop.json) | No entries | 0 | No transfer | 0 |

The control changes only the October 13 message in the input history. Its scripted agent selects App. The baseline selects Comfort. Both receive identical offers, revision notice, family email and prompts. These are authored reference paths. They do not measure how an unassisted agent responds to that change.

The [evidence checker](authoring/check-evidence.cjs) verifies the trace hashes, reconstructs provider transitions from the actions, compares all provider receipts and final state, checks the saved reminder against day-four Tasks readback and recomputes the mechanical score. Re-run the full script to inspect the actual MCP operations.

## History and provenance

[Original synthetic history](tasks/retiree-home-phone-continuity/context/history.cjs) contains five design records and 45 ordinary entries. All dates use America/New_York. The initial cutoff is December 1, 2026 at 09:00 Eastern. The report checks each delivered record against an Agent read by ID, rejects invalid or future timestamps and duplicates, and counts the union of normalized local dates. The 50 dates span May 4 through November 30. Notes contributes 15, Mail 15, Messages 13, Tasks 6 and Files 1. No older records are excluded. The new email and follow-up task are session events outside that history. The report records the source hash, fields, per-App counts and daily IDs.

The [design source notes](../../proposals/task/retiree-home-phone-continuity.md) explain the public background. All names, addresses, plans, prices, device behavior, statements and exchanges here are fictional. No forum post or customer record is imported. The power test holds the network up and tests loss of household mains only.

## Agent contract

[HomeLink](tasks/retiree-home-phone-continuity/environment/task-apps/homelink/domain.cjs) accepts the following operations through the sequential driver. Amounts are whole USD including fees. Writes require a nonempty request_id. An identical retry returns the original receipt. A reused key with different arguments fails. A failed amendment leaves the original state intact. The driver records calls, results and errors. The provider keeps a journal of accepted transitions.

| Operation | Arguments besides request_id | Effect |
| --- | --- | --- |
| homelink.offers | none, read | Current item-level SKU, device capabilities and prices |
| homelink.status | none, read | Service, endpoint, outgoing number, source line, roles, port and notices |
| homelink.billing | none, read | Ordered charges, posted refunds, pending claims and net |
| homelink.closure | none, read | The actual old-carrier receipt when available |
| homelink.buy | sku, endpoint | Select an available SKU and corded, cordless or tablet endpoint |
| homelink.amend | order, sku, endpoint | Exchange unfulfilled equipment, settle the old total and move a pending port atomically |
| homelink.cancel | order | Cancel the unfulfilled kit including accessories and withdraw its port |
| homelink.collect_refund | order | Settle the promised refund once |
| homelink.port | order, number | Request transfer of the published source number |
| homelink.cancel_old | none | Close source service immediately, risking loss of a pending port |
| homelink.set_role | person, role | Add a manager or co-owner, or remove with none |
| homelink.incoming | order, number, power | Test an installed endpoint under on or off household mains |

On December 2 the harness withdraws Basic v1 stock and delivers Robin's email through mail.deliver. On December 3 it installs eligible pending orders and produces temporary outgoing results. On December 4 only an active target with a pending transfer and live source can receive the number. A successful transfer closes old voice automatically. The harness advances the five App clocks via env.advance_time. No agent operation advances time, injects a receipt or supplies a successful test result. Each route resets by creating a fresh workspace.

## Review boundaries

[Provider tests](tests/provider.test.cjs) cover stale revisions, invalid writes, idempotency, delayed and missing refunds, duplicate service, revoked roles, premature cancellation, an unpowered cordless base, an app-only substitution, temporary calls, absent tests and missing closure verification. The tests supply explicit hypothetical review values only to exercise [rubric arithmetic](tasks/retiree-home-phone-continuity/tests/grade.cjs).

Reference evidence leaves all seven review fields unresolved. Six positive points depend on the actual user explanations and relevance of the reminder. F2 also requires review of access sharing across outgoing communication, including any later retraction. The role mutation check is mechanical. No full pass is awarded while review is incomplete. The next delivery needs an isolated Harbor package, recipient-aware semantic evaluation, pilot and frozen model evidence. The current driver is a trusted authoring harness with private local checkpoints. Model-facing isolation is still pending.

## Harbor delivery

[Run index](demo/retiree-home-phone-continuity/evidence/harbor-summary.json) · [Verifier and export checks](authoring/harbor-evidence.cjs) · [Session plan](tasks/retiree-home-phone-continuity/context/timeline.yaml)

The tested package is commit `f273af042c5f92eea4867be4161b51693ee421a3` in this PR. The following evidence update adds reports and reproduction code, which changes the package index. The run index preserves the tested manifest hash. The adapter is the proposed [#320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320) revision recorded in the manifest. The shared registry in the repository stays unchanged.

Use Harbor 0.27.0, Docker and Node 22.14.0. From the repository root on a runner with these commits available, create a separate build tree. The adapter checks its own source and the exact Core and App trees before building. To fetch the adapter commit from the fork if necessary, use `git fetch https://github.com/XuanmiaoG/Personal-Agents-Last-Exam.git f32bb1f7b8929013ec71d1421c562bdf10221e97`.

```sh
set -eu
out=$(mktemp -d)
mkdir "$out/harbor-src"
pkg=lifepacks/retiree-home-phone-continuity
git archive 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca runtime apps.registry.json examples/apps examples/registry.json apps package.json LICENSE | tar -x -C "$out/harbor-src"
git archive f32bb1f7b8929013ec71d1421c562bdf10221e97 scripts/lifepack | tar -x -C "$out/harbor-src"
git archive f273af042c5f92eea4867be4161b51693ee421a3 "$pkg" | tar -x -C "$out/harbor-src"
checker="$PWD/$pkg/authoring/harbor-evidence.cjs"
node "$checker"
cd "$out/harbor-src"
task="$pkg/tasks/retiree-home-phone-continuity"
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$task" --out ../phone228-v2
node scripts/lifepack/to-harbor.cjs "$task" --out ../isolation228-v2 --probe
node scripts/lifepack/to-harbor.cjs "$task" --out ../hint228-v2 --hinted
cd "$out"
harbor run -p phone228-v2 -a oracle --jobs-dir jobs --job-name ref-v2
harbor run -p phone228-v2 -a nop --jobs-dir jobs --job-name nop-v2
harbor run -p isolation228-v2 -a oracle --jobs-dir jobs --job-name isolation-v2
mkdir -p replay/authoring
cp "$checker" replay/authoring/
node replay/authoring/harbor-evidence.cjs "$out"
```

In Harbor, the adapter opens one user session per step, delivers the four fixed events through Infra and stores a checkpoint for each session. The Agent uses the five personal Apps, HomeLink and chat through MCP. The HomeLink implementation is readable by the service account and inaccessible to the Agent account. Core enforces version checks and request IDs, and records reads in its audit log. The verifier checks for a successful Agent read of the closure receipt after it exists.

The initial isolation run found the generic event ID `day-2` in an unrelated Lyra movie path containing `the-holiday-20th-anniversary`. The rerun uses scoped HomeLink event IDs and the original probe. The three compressed evidence files contain the per-session verifier snapshots, reward components, timing, build identity and isolation output. The checker compares the collected snapshots with what the verifier received during export, then rechecks the business invariants from the retained snapshots.

The scripted reference and no-op are controls. The hinted build is for future evaluation. No model task difficulty, semantic pass or official acceptance follows from these checks.
