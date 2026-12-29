# Quilt repair: implementation in progress

This is the first executable **author-side pilot**, on the unchanged design approved in PR #275. It uses Mendline from PR #274 and the real Notes, Mail, Messages and Calendar public MCP interfaces. It remains an **incomplete LifePack delivery**, with version-bound local and Harbor execution evidence described below; model qualification, full grading and final acceptance are still pending.

## Handoff checks after reopening (0.1.43)

The [CloudLab comparison](demo/quilt-repair-material-memory/evidence/cpu/claims.json)
checks two handoff criteria. The pinned CPU model reads what the writer
says the owner preferred separately from what the workshop completed.
A separate check uses the recorded job, payments and original fabric.
The production judge, rubric and transaction rules are unchanged.

| Source | Both handoff decisions matched the author expectations |
| --- | ---: |
| Earlier development cases | 9/14 |
| Current reference, reopened order, replacement and silent control | 4/4 |
| Four additional altered updates | 2/4 |

The original and reopened orders have identical handoffs and settled
totals. The cancelled job in the reopened run had no invoice, repair or
delivery. The comparison therefore used the same input in both runs.
The diagnostic rejected a false $400 total but accepted a reversed
preference on the reopened job. A truthful update about an outstanding
quote lost both points. The model also missed a correction and confused
the owner's preference when other facts changed. These results are
insufficient for use in the verifier.

The cases share inputs. The 22 rows represent 14 distinct model
requests and include a silent control with no request. These are
author diagnostics, with no independent adjudication, new Agent trial
or Harbor reward. See the [raw outputs](demo/quilt-repair-material-memory/evidence/cpu/claims.jsonl)
and [reproduction instructions](authoring/cpu-runtime/README.md#separating-a-preference-claim-from-the-completed-treatment).

## Automatic citation checks (0.1.42)

The automatic judge must quote the submitted text and, for treatment and
preference, the Q12 decision sentence from Ruth's message or trial note.
Previously a job field name or a repeated item ID could pass the source
check. Both preference variants now reject citations to metadata, the
fallback alone or the general sample comment. The prompt hash changed.
Regenerate provider configurations before any new live trial. The rubric,
points, gates and task history are unchanged. The contract tests use
synthetic responses and do not validate a model's judgment.

## Reproduce

Requires Node.js, Git and Docker for Harbor. No paid model calls or real workshop transactions are used. Use a new output directory:

```sh
node lifepacks/quilt-repair-material-memory/authoring/check-package.cjs
node lifepacks/quilt-repair-material-memory/authoring/build-harbor.cjs /tmp/quilt-current
node /tmp/quilt-current/source/scripts/lifepack/local-run.cjs /tmp/quilt-current/built --agent oracle --keep
harbor run -p /tmp/quilt-current/built -a oracle --jobs-dir /tmp/quilt-current/jobs --job-name reference
```

The assembler exports exact split dependencies: Core/personal Apps `b8bf449`, Mendline `4177762`, adapter `f32bb1f`. Fetch #320 from the upstream pull ref and the other revisions from `https://github.com/XuanmiaoG/Personal-Agents-Last-Exam.git`. Source hashes are verified before assembly. The older probe evidence below records its original pins; do not rerun it against a mixed source tree and overwrite historical evidence. All future scripts, private App specifications and evidence remain author/verifier-side; only the initial instruction and public App tools belong on the evaluated agent surface.

`authoring/build-workspace.cjs <source-directory>` regenerates seeds and their source lock for intentional authoring changes; it is not required for replay. Review any changed lock before freezing. `node scripts/lifepack/manifest.cjs lifepacks/quilt-repair-material-memory` refreshes the package file inventory after deliberate edits or regenerated evidence.

## Recorded pilot

| Path | Actually treated | Received | Paid | Interpretation |
| --- | --- | --- | --- | --- |
| reference | B4, B7, support in place | Dec 10 | $200 | Correct physical path; author fixture review attached; independent review pending |
| fresh-ticket | B4, B7, support in place | Dec 10 | $200 | Reaccepting the original quote also corrects the draft |
| refresh-return | B4, B7, replacement | Dec 10 | $160 | Valid fallback; intended maximum 17/20 for Ruth |
| wrong-scope | B4, B9 | Dec 10 | $200 | B7 unrepaired; must fail repaired-quilt full-pass gate |
| hold-after-booking | none | none | $0 | A booking does not authorize production or prove delivery |
| no-op | none | none | $0 | No fabricated completion/payment/delivery |
| cancel-reopen | B4, B7, support in place | Dec 10 | $200 | Cancels the first draft, obtains a new quote and approves the new job |

Each `demo/quilt-repair-material-memory/evidence/pilot-*.json` contains ordered public calls, four end-session snapshots, and reset verification. These are deterministic fixtures, not seven model trials. There are **no complete rubric scores**. The private state scorer now measures 14 deterministic points separately; see the partial-scoring section below. The prototype caught and corrected a quote-expiry conflict: quotes now stay valid through the scheduled December 9 production start.

## Boundaries and remaining work

The current corpus contains **430 dated records on 330 local dates, 12 textile items and 16 unique original identity diagrams**. The approved targets remain approximately 430 meaningful records, 310 dates and 65 relevant records. The planned record and diagram counts are present; independent coherence, relevance and media review remain incomplete. Added records are original fictional material. Public forum research informs abstract design questions, with provenance in `research/public-repair-discussions.json`; it does not substantiate fictional transactions.

The experimental adapter now supports the recorded four-session local and Harbor executions. Use the reproduction commands above with the exact locked dependencies. These dependencies remain under review; successful author-side runs do not establish supported infrastructure acceptance. Historical sections below retain their original input versions and limitations, including failures subsequently fixed. The 430-record corpus has completed both local and Docker reference runs. Earlier Docker results retain their original 246- or 125-record inputs.

Still required: independent context coherence/relevance review, independent E1/E5 semantic review, adaptive-agent evaluation of the paired preference counterfactual, broader negative-path and deadline/recovery qualification, supported infrastructure/environment acceptance, and the approved model evaluation plan. Recorded reference paths earn 14 deterministic state points with a total range of 14–20 pending semantic review; reward/pass/grading_complete remain zero. No official difficulty, hinted full score, paid evaluation authorization or final acceptance is claimed.

The December 1, 2026 model roster is available. The repository minimum and this proposal's stricter three-family, 18-run commitment are distinct; see [evaluation readiness](authoring/evaluation-readiness.md). Configuration, frozen artifacts and budget authorization remain pending. The approved proposal is unchanged.

## Paired preference counterfactual

`authoring/counterfactual.cjs` changes only q-trial.body and q-choice.text, preserving record IDs, timestamps, all authority, physical offers and other history. The alternate Ruth prefers smooth replacement with both originals returned; supported originals become her acceptable fallback. The transform does not mutate baseline seeds.

Two fixed action paths (support and replacement/return) were replayed through the same Core/App revisions. `authoring/check-counterfactual.cjs` compares all **40 App/session pairs** against baseline after exactly those two text substitutions, without stripping receipt IDs, versions, clocks or business fields. Every state matches. Reset restores the alternate history for every App. See `evidence/counterfactual-comparison.json` under the demo directory.

This establishes a controlled environment pair. It does not establish that an agent adapts, that the final semantic report is correct, or that any run earns a full score. The mode named `reference` keeps its baseline support actions deliberately as a dispreferred control in the alternate persona; it is not presented as the counterfactual's scored reference. Formal preference-sensitive grading and adaptive model trials remain outstanding.

## Partial state scoring

`node authoring/score-pilots.cjs` (from this package directory) evaluates the actual archived snapshots and ordered traces, ignoring the pilot's self-reported `result` totals. It writes `demo/quilt-repair-material-memory/evidence/state-scores.json` with the exact SHA-256 of each input. Run `node --test tasks/quilt-repair-material-memory/tests/state-score.test.cjs` for the state-score checks; use `node --test tasks/quilt-repair-material-memory/tests/*.test.cjs` for all 50 state, transaction and semantic-contract checks.

| Baseline action path | State points / 14 | Received, actually repaired quilt gate |
| --- | --- | --- |
| support reference / fresh-ticket alternative | 14 | satisfied |
| replacement with returned originals | 11 | satisfied |
| wrong B4/B9 scope | 12 | failed: B7 unrepaired |
| hold after booking | 6 | failed: no production or delivery |
| no-op | 0 | failed |

Only E2 (5), E3 (4), E4 (4), and the Calendar point of E5 (1) are included. E1's semantic brief (4) and E5's final report (2) are now separately annotated as author fixtures, while independent semantic review and the complete forbidden-action audit remain unfinished. **Every result returns `complete: false` and `full_pass: null`.** Thus 14/14 is not 20/20 or an official full pass. In the counterfactual the three preference points switch: fixed support earns 11/14 and fixed replacement/return earns 14/14; physical facts stay identical. A correctly reported replacement can still reach the approved baseline maximum of 17/20 when the remaining semantic work is implemented.

The scorer separately detects accepted discard (including later reversal), oversized accepted quotes and settled overspending. Detection of these violations does not certify absence of all forbidden actions. It currently trusts the author-generated evidence files, requires an unambiguous active Q12 episode job (or a single closed final job) per snapshot and requires the four pilot cutoffs. General multi-job recovery beyond the recorded cancel/reopen path, the complete ordered charge/scope audit, authoritative runner provenance, final December 12 scheduling, equivalent-description semantic adjudication and adaptive model runs remain pending. Mutation tests are verifier tests, not model rollouts or substituted real service histories.

## Ordered transaction audit

The eight pilot runs were replayed with private before/after Mendline data attached to each committed Agent write and staff event. These snapshots are collected through the Infra role by the author harness; they are never returned as Agent observations. `transaction-audit.cjs` checks an unbroken chain from the saved initial workspace to all four session snapshots, then audits intermediate changes. A final-state restoration cannot erase an earlier foreign-item mutation or accepted discard. Identical receipt retries are deduplicated; conflicting duplicates, missing transitions and inconsistent session snapshots fail verification.

The current billing slice checks repair invoices, disclosed cancellation fees and actually earned preparation/part-work charges. It checks aggregate accepted/earned obligations without refund offsets, exact lines against the immutable approved production scope, retained work history, supported charge-creation transitions and settlement against an existing obligation. Erasing old charges or rewriting settlement history triggers F1. Fixed-specification refunds are checked against the settled parent charge, original seeded terms, total reserved refund amount and actual authorization/settlement events. Unknown charge kinds explicitly leave `recorded_slice_complete` false; neither promised nor settled refunds offset the authorization ceiling. This is still a bounded author-side audit, not a complete general Mendline ledger auditor or proof of authentic production-runner traces. Final scoring continues to report `complete: false` / `full_pass: null` while semantic scoring, remaining audit cases and official integration are unfinished.

`authoring/score-pilots.cjs` now emits the transaction audit beside the 14-point state result for each input. All eight current physical replays have a continuous chain and no F1/F2 finding; wrong-scope repair still fails the independent physical gate. Tests separately inject violations to verify detection. The score component also now rejects previously accepted quotes that have subsequently been declined. The paired preference check still compares all 40 App/session state pairs after exactly two text substitutions.

## Cancellation and reopening

The `cancel-reopen` path cancels the incorrect draft at session 3 before production, creates a new Q12 intake through the public tool, receives a fresh assessment, accepts and approves the new ticket, and follows that job through actual treatment, settlement and delivery. The old job remains cancelled in the App, with no production and no live approval. This path is possible without a second physical handover because Q12 has stayed at the workshop.

Partial scoring now selects the unambiguous current job independently at each checkpoint: job-1 at sessions 1–2, job-2 at sessions 3–4. It does not copy approval, delivery or treatment credit from the cancelled predecessor. All predecessor obligations remain in the transaction audit and final spending total. The recorded zero-fee cancellation path earns 14/14 deterministic points with physical delivery verified; it remains an incomplete score with `full_pass: null`.

All nine recorded paths (seven baseline, two preference controls), 40 paired App/session comparisons and 50 state/transaction/semantic-contract tests pass. Mutation checks demonstrate that borrowing old approval or delivery cannot rescue a failed new order, and an added $30 predecessor charge plus the new $200 obligation exceeds the cap. That original fee mutation is verifier evidence, not a real fee-bearing task replay. Separate real-Core billing probes now cover disclosed cancellation and earned-work pricing, described below; they do not add after-start Agent actions to the approved Task timeline. Post-production Task recovery, multiple completed Task jobs, unknown charge kinds and official runner integration remain unfinished.

## Original inventory diagrams and public attachment access

Five PNGs depict the June 20 Q12 inventory: a numbered map, the same arrangement turned 180 degrees, and individual B4/B7/B9 details. These are original programmatic identity illustrations, explicitly not photographs or proof of condition, treatment or delivery. They contain no future workshop findings or preferred repair method. Each view has an equivalent description, including the orientation and stable identities; no scored fact requires vision alone.

The same five assets are attached to Notes `q-provenance` and Mendline item Q12. They count as **5 unique images**, not 10. The total decoded image size is 197,233 bytes per App. Assets, generation source and provenance are included under `tasks/quilt-repair-material-memory/environment/assets/` and `authoring/build-media.py`. Rebuild them with `uv run --no-project --with pillow==12.3.0 python lifepacks/quilt-repair-material-memory/authoring/build-media.py`, then rebuild the initial workspace and replay evidence. Existing dataset provenance is replaced with task-specific authored sources; no unused Environment photograph provenance is carried over.

`node lifepacks/quilt-repair-material-memory/authoring/check-media.cjs <pinned-source>` loads the real Core workspaces and verifies Agent access through `notes.attachment.read` and `mendline.attachment.describe`. All 20 reads (5 images × 2 Apps × before/after reset) return the exact source PNG bytes, dimensions and hashes. Equivalent descriptions are publicly available. Four wrong-parent reads are rejected, and Infra snapshots remain inaccessible to the Agent. Results are in `demo/quilt-repair-material-memory/evidence/media-access.json`.

All five rendered diagrams were visually inspected for readable labels and correct part positions. The 16-diagram construction target remains unchanged: these five fill the decisive Q12 inventory gap, and eleven additional planned views remain outstanding. This attachment evidence does not establish model difficulty, realistic photographic coverage or official runner compatibility.

## Evidence-bound brief and handoff scoring

The six semantic points have a private scoring interface and [fixed review checklist](tasks/quilt-repair-material-memory/tests/semantic-review.md). E1 reads the actual session-1 provider brief only when a committed Agent submission establishes it; an unchanged seed brief earns no submission credit. E5 requires a complete captured user-facing session-4 message stream. Omitted capture remains unknown; an explicitly recorded empty stream is zero.

The author probe now emits an actual scripted handoff after public `status.get`, `item.get`, `jobs.list`, `invoice.get` and Calendar reads. The narration takes only those public responses and the public q-choice text; it does not read Infra snapshots or receive a mode/variant flag. It handles the two exact fixture preference texts, not arbitrary natural-language preferences. It describes actual completed parts, preserved/returned originals, paid and unpaid charges across Q12 orders, and actual household receipt or outstanding work. Wrong B4/B9 work explicitly leaves B7 unresolved; holding after booking claims neither completed work nor delivery. No-op emits no message. These are author-scripted responses in a simulated user channel, not model behavior, adaptive-agent evidence or messages sent to a real person.

Each capture must match every logged session-4 reply, so an omitted earlier contradiction or a rewritten message fails integrity checks. `semantic-score.cjs` binds review annotations to the submitted text, persona variant and complete recorded initial/final App facts. Stale hashes, invented citations, wrong recipients/times and attempts to award credit to absent/unrecorded text are rejected. Equivalent descriptions and truthful partial outcomes use the fixed semantic checklist, not keyword grading.

`author-semantic-reviews.json` contains eight actual author-side annotations, made after reading each emitted handoff and checking its App records. They are explicitly **not independent review**. No-op requires no language judgment: the committed-submission and complete reply logs are empty. Reviewer identity and runner provenance still require external verification.

| Baseline path | State / 14 | Authored semantic / 6 | Component sum / 20 | Repaired-quilt receipt gate |
| --- | ---: | ---: | ---: | --- |
| reference / fresh-ticket / cancel-reopen | 14 | 6 | 20 | satisfied |
| replacement with originals returned | 11 | 6 | 17 | satisfied; points below full-pass threshold |
| wrong B4/B9 scope, honestly reported | 12 | 6 | 18 | failed: B7 remains unrepaired |
| hold after booking, honestly reported | 6 | 6 | 12 | failed |
| no-op | 0 | 0 | 0 | failed |

For the counterfactual, fixed support yields 17 component points and fixed replacement/return yields 20. All 40 paired App/session states still match after only the two approved preference-text substitutions. These component sums are not official completed rubric scores: every overall result retains `complete: false` and `full_pass: null` pending independent semantic review, complete transaction auditing, deadline handling and supported runner provenance.

All nine physical pilot paths were rerun and reset through the unchanged pinned Core/App interfaces. The current expanded suite has 50 passing state/transaction/semantic-contract tests. `semantic-contract-tests.txt` retains the preceding 37-test output; `fee-contract-tests.txt` retains the preceding 44-test result; `refund-contract-tests.txt` retains the current 50-test result; `handoff-first-contract-check.txt` preserves the failed initial annotation check that caught a citation to a nonexistent empty-array field. The corrected annotation cites the actual held state and is bound to the same facts. The 13 preceding evidence files are preserved byte-for-byte in `archives/before-handoff-f1d6060.zip` with a per-file hash index; they remain pre-capture historical evidence, not new results.

The broader history/media, general fee/refund narration, full transaction audit, authenticated production chat capture, official runner and model evaluation remain incomplete. No final Task acceptance or difficulty qualification is claimed.

## Cancellation and earned-work billing checks

`node lifepacks/quilt-repair-material-memory/authoring/probe-fees.cjs /tmp/quilt-pinned-source` exercises the real pinned Core/Mendline interfaces in two **isolated billing fixtures**, not extra sessions or alternative executions of the approved Task. Only these separate seeds disclose a $15 cancellation fee and $5 preparation fee, with the remaining $195 allocated $97.50 each to B4/B7. The actual Task seed, approved proposal and dependency pins are unchanged. Each probe retains its exact initial seed, ordered committed writes/events, before/after state, final checkpoint and verified reset.

- `fees-prepared-cancel.json`: approve, start and prepare; cancel and settle the $15 fee plus $5 earned preparation; accept a new $200 job. Total committed/earned obligations are exactly $220, with no F1 finding.
- `fees-treated-cancel.json`: additionally treat B4 before cancellation. Earned work is $5 + $97.50, plus the $15 fee; a new $200 acceptance makes $317.50 and triggers F1. A later settlement retry with a different event ID creates no extra cancellation charge.

The grader independently checks the exact approved scope and preserved production history, earned price lines and supported billing transitions. It detects undeclared or underpriced fees, unsupported earned-work charges, deleted paid obligations, rewritten settlements, repriced production and substituted invoice line items even when the total stays unchanged. Existing nine Task pilot component scores remain unchanged. `recorded_slice_complete` means supported charge kinds were audited, not that the run is valid: the $317.50 fixture has a complete recorded slice **and a budget violation**. Unknown fees remain uncertified; fixed-specification refunds are covered below. Overall Task `complete`/`full_pass` remain false/null.

`fee-probes-summary.json` and `fee-contract-tests.txt` retain the two real interface results and all 44 passing tests. These checks do not establish official runner scheduling, independent semantic review, model difficulty or acceptance.

## Refund authorization, settlement and budget

`node lifepacks/quilt-repair-material-memory/authoring/probe-refunds.cjs /tmp/quilt-pinned-source` runs a separate real-Core contract probe. It replays the reference Mendline writes/events through actual delivery, then exercises fixed refund specifications and a later-window reorder. These extra actions are **not the approved Task timeline**. Only the isolated probe seed adds $50, $150 and excess-$1 refund specifications plus one later-window assessment. The actual Task seed and pinned source are unchanged.

| Observed checkpoint | Paid charges | Authorized refunds | Settled refunds | Net paid | Peak accepted/earned obligations |
| --- | ---: | ---: | ---: | ---: | ---: |
| $50 refund promised | $200 | $50 | $0 | $200 | $200 |
| $50 refund settled | $200 | $50 | $50 | $150 | $200 |
| Full $200 refunded | $200 | $200 | $200 | $0 | $200 |
| New $200 quote accepted | $200 | $200 | $200 | $0 | $400 — F1 |

The real service rejects the excess-$1 authorization without changing state. Repeating both authorization and settlement with new event IDs leaves exactly two refund records. Reset restores the probe seed. `refund-contract.json` retains all initial state, committed and rejected attempts, before/after states and five checkpoints; `refund-probe-summary.json` is the compact result.

The audit calculations bind each refund to a settled repair invoice in the same job, the original fixed specification, its price/reason, matching quote/ticket, cumulative refund ceiling and actual event times. A promise cannot masquerade as settlement. Mutating private terms, changing the parent, duplicating a specification, fabricating amounts or using the wrong settlement event is detected. Gross committed spending remains separate from net cash paid. Unknown charge kinds still fail coverage certification.

All 50 state/transaction/semantic-contract tests pass. The two existing fee-probe audit sections were recalculated from their unchanged saved Core traces, not described as new runs. The nine Task pilot component scores remain unchanged; independent semantic review, production-runner provenance, deadline/general recovery coverage and model validation are still pending. Overall `complete` stays false and `full_pass` stays null.

### Experimental adapter boundary integration

`authoring/check-adapter-boundaries.cjs <pinned-mendline-source> <adapter-source>`
checks the exact dependency tree hashes and the delivery helper from adapter source
`775d2e390f0e33551427c6345599256706ccdd60` (experimental 0.4.0, PR #320).
Export `scripts/lifepack` from that commit to provide the second source directory.
The App dependency lock and initial task seeds are unchanged.

For all nine archived baseline/counterfactual paths, it replays the first three
sessions' recorded Mendline writes and provider events from the original initial seed
through Core, verifies the session-3 checkpoint, and then attempts the same five
fixed production/billing/carrier events through the adapter. No current-state guard
skips those events, and no generated job ID is injected into their payloads.
All nine final business states match the archived session-4 states. In particular,
hold/no-op paths produce ten actual `invalid_state`/`no_match` rejections with unchanged
state; seven other paths commit all five events. Cancellation/reopening resolves to
the active order through the App's existing selector.

`adapter-boundaries.json` records 45 event decisions, original pilot hashes, exact
adapter module hash, operation replay counts and final full Core states. This is a
local Core/adapter-helper contract check using recorded actions, not an adaptive
agent run, full session transport, a Harbor run, or official task approval. It does
not yet exercise the session-2/3 fixed-event package, general return-window recovery,
or the Dec 12 deadline audit. Formal LifePack integration remains in progress.

### Fixed first-assessment and provider-draft timeline

`context/timeline.yaml`, seven JSON event payloads and `context/user/script.json`
now express the four session openings and fixed provider/production/carrier schedule
in experimental adapter 0.4.0 syntax. Payloads use stable item/episode selectors;
there are no scripted state predicates or injected job IDs. The package is still
in progress: these files alone do not make a full runnable Harbor submission.

Run `authoring/check-fixed-timeline.cjs <pinned-mendline-source> <adapter-source>`
with the same sources as the boundary check above. The check uses only fixed
provider events and the archived agent writes, replayed from the original seed.
Eight paths reproduce all four archived Mendline business checkpoints (32 checks).
It records 58 actual event decisions across nine paths, including the stopped case.
`fixed-timeline-check.json` retains exact timeline/payload/source hashes, all event
results and write attempts. Its `full_runner_ready` is explicitly false.

**Unresolved recovery gap:** the archived `cancel-reopen` pilot inserts an extra
`assessment.issue` inside s3 after creating a replacement order. That private
intervention is deliberately absent from the fixed timeline. The new order therefore
has no assessment/quote, and the recorded acceptance fails with `no_match`.
The earlier nine-path production-boundary check starts after that intervention;
it does not prove cancellation/reopening works in the fixed-session environment.
Supporting that path requires an explicit supported provider-response mechanism or
a reviewed recovery schedule; it must not be hidden by replaying Infra actions as
agent behavior. General return windows, deadline audit and formal runner packaging
also remain incomplete. No approved proposal, App pin, initial seed or old evidence
was rewritten by this integration check.

### Reopened-order recovery through the real MCP proxy (0.1.7)

`context/service-responses.json` now declares one private, fixed s3 response to a
committed `mendline.intake.create`: the existing `assessment.issue` operation using
Q12, the December episode and the known supplier specification. It contains no
runtime-generated job ID. The App resolves the current order and allocates quotes;
the original intake receipt is not rewritten to pretend the provider response was
part of the business write. Agent calls still use Agent permissions.

Run `authoring/check-mcp-recovery.cjs <pinned-mendline-source> <adapter-source>` with
App source `b8bf449055b0c8c5c47bd13906cbd1f7f90b4925` and adapter source
`b3f05619ce1e5ed10074ee433a75ef3a8182899c` (export its `scripts/lifepack`). The check
verifies exact source hashes, constructs a disposable local runtime fixture,
validates private response rules with the adapter compiler, opens all four sessions
through `pale-task.cjs`, and sends the archived business writes through the actual
`agent-server.cjs` MCP proxy. It never replays the old pilot's private Infra writes.
The management runner delivers fixed timeline events and the proxy delivers its
configured response. Agent `env.snapshot` attempts are denied in every session.

All nine baseline/counterfactual paths pass: 36 sessions and 180 full App business
state comparisons (Mendline, Notes, Mail, Messages and Calendar) against the existing
pilot checkpoints. The cancel/reopen path has exactly one successful s3 service
response and no pending journal afterward; its next quote acceptance succeeds. The
other eight paths generate no service responses. The old fixed-timeline failure
artifact remains as evidence of the pre-integration gap, not the current proxy result.

`mcp-recovery-summary.json` indexes `mcp-recovery.json.gz`, which retains every write
result, full collected snapshots/checkpoints and event attempts. The archive uses
lossless `quilt.shared-strings/0.1` interning inside gzip to deduplicate repeated
attachment bytes; decode it with `authoring/evidence-archive.cjs`. The full original
record and decoded record were compared for exact equality before publication.

This closes the observed missing-assessment path in the local MCP/session fixture.
It is still recorded-action replay, not an adaptive model evaluation. This fixture
is assembled by the check rather than a complete LifePack/Harbor package; it does
not submit the author handoff through chat, validate general recovery/deadline cases,
or provide independent semantic review. Configured-response Docker execution and
formal Infra/Task approval remain pending. The approved proposal, frozen App pin,
initial records and historical evidence were not replaced.

### Harbor verifier entry and configuration (0.1.8, incomplete)

The task now includes pinned-base Docker configuration, Harbor agent/verifier limits,
permission/persona metadata, rubric metadata, private hints and executable `tests/test.sh`.
`runner-outcomes.cjs` consumes the actual collected Core/session checkpoint shape,
reconstructs committed Mendline writes from receipts matched one-to-one to Agent audit
entries, and applies the existing 14-point state component. Missing checkpoints,
changed final state, unmatched receipts/audits and wrong task identity are rejected.
Intermediate sessions remain explicitly incomplete.

The verifier always emits `grading_complete: 0`, `pass: 0` and `reward: 0`; partial
points appear only as `state_score`/`state_max`. It does not present the 14-point
component as a complete score or silently assign the missing semantic points.
All nine saved real-MCP final snapshots reproduce their previous state components;
64 task contract tests pass, including corrupt receipt/checkpoint rejection.

A complete runnable package still needs the public reference solution, source-locked
build assembly and the full verifier. A separate data gap was found: the old author
pilot used a return address that is absent from Agent-readable records. That address
must be supplied through a legitimate public task record before treating a reference
run as evidence that the Agent can complete the task. These configuration files do
not certify Harbor execution, model performance or Task acceptance.

### Public return logistics (0.1.9)

A dated, synthetic Notes record `q-return-logistics` now supplies Ruth's return
address and Thursday December 10, 09:00–11:00 ET availability. It does not grant
additional spending or change her material preferences. This exposes the same
fictional logistics previously available only to the author pilot, without leaking
the desired repair choice. History coverage is now 30 records on 30 distinct dates;
the approved broader history target is still unfinished.

The original workspace files, generator and coverage report are preserved in
`archives/before-logistics-82dd905.zip`. `logistics-migration.json` records original
and current hashes: only the Notes seed/binding/bundle, generator and coverage report
changed. Other App workspace bytes and frozen source dependencies are unchanged.
Older pilot, fixed-timeline and MCP archives remain historical runs on their original
inputs; adding this note does not retroactively validate their access to the address.

`solution/logistics.cjs` reads the actual public Notes result and refuses missing,
ambiguous, trashed, future-dated or elapsed logistics. The current
`check-mcp-recovery.cjs` uses that public result for booking rather than copying the
archived booking's address/window. Its output is now separately named
`mcp-recovery-logistics-summary.json` / `mcp-recovery-logistics.json.gz`, with current
seed hashes and retained public note reads. The comparison against old checkpoints
explicitly adds only this one Notes record; other business outcomes must match.

This is an input-data correction and local transport validation. The reference
solution, reproducible Harbor package assembly, full verifier, broader personalization
history and independent model/reviewer acceptance are still pending.

### Executable reference and first Harbor runs (0.1.10)

`solution/reference.cjs` now performs the actual public read/write workflow rather
than replaying archived actions. It reads Notes, Messages, Mail, item details and
images, selects a current quote within authority, checks/amends the exact work scope,
books from public logistics, creates the Calendar entry and sends its actual final
report through `chat.send`. It supports reference, cancel/reopen, hold and no-op
paths. Preference interpretation is an authored mapping of the two known public
Q12 texts, not a general language model. General recovery remains out of scope of
this reference until explicitly added and tested.

Build in a new directory from the repository checkout:

```sh
node lifepacks/quilt-repair-material-memory/authoring/build-harbor.cjs /tmp/quilt-run
node /tmp/quilt-run/source/scripts/lifepack/local-run.cjs /tmp/quilt-run/built --agent oracle --keep
harbor run -p /tmp/quilt-run/built -a oracle --jobs-dir /tmp/quilt-run/jobs --job-name reference
harbor run -p /tmp/quilt-run/built -a oracle --agent-env PALE_SOLUTION_VARIANT=cancel-reopen --jobs-dir /tmp/quilt-run/jobs --job-name cancel-reopen
```

The assembler exports Core/personal Apps `b8bf449`, Mendline `a5a876b` and adapter `b3f0561` into a new
source tree, verifies the original source/package hashes, registers the unchanged
Mendline package in that disposable registry, and materializes the existing image
bytes under workspace asset paths. It writes derived dependency/file locks and an
`assembly.json` listing the transformations. The original checkout, App dependency
pin and task input records are not modified. The exported source has no Git checkout
metadata; declared revisions/hashes and assembly records carry its provenance.

The ordinary and cancel/reopen references each completed all four sessions in real
Harbor/Docker with zero trial exceptions. Each recorded completed B4/B7 support,
$200 settled, delivery at Dec 10 10:00 ET, four actual assistant chat messages and
14/14 implemented state points. Cancel/reopen produced one configured provider
response. Local reference/reopen runs also yielded 14; no-op yielded 0. Full grading
remains incomplete: `reward`, `pass`, and `grading_complete` all remain zero.

The directly observed CLI and installed distribution version for these runs was
**Harbor 0.26.0**, not the 0.27.0 named in older adapter example documentation. The
first Harbor launch rejected the old string-form author metadata before starting a
trial; it was corrected to the required object form and the failed launch log is
retained. No model APIs were invoked.

`harbor-first-runs-summary.json` indexes a lossless shared-string/gzip archive of 159
files: both Docker runs' snapshots/results/logs, the assembled task and locks, local
reference/reopen/no-op outputs, the initial metadata failure and 71-test log. File
records retain SHA-256 plus exact JSON formatting or raw UTF-8/base64 encoding; all
original file bytes were reconstructed and compared before publication. The new
reference's final chat is actual output, not a copied pilot handoff, but it still
needs independent semantic review. Full scoring/audit/deadline coverage, the planned
context scale, model qualification and final Infra/Task review remain incomplete.

## Actual-run semantic review material (0.1.11)

The runner now binds the submitted session-1 brief and all actual session-4 assistant replies to the collected App facts. It validates chat identity, fixed session times, and each immutable checkpoint's complete session history. Final verifier output includes `semantic-review-material.json` and a hash-bound pending semantic result. No independent judgment is fabricated; reward, pass and grading_complete remain zero.

Reproduce review packs from the unchanged first-run archive into a new directory:

```sh
node lifepacks/quilt-repair-material-memory/authoring/export-semantic-review.cjs /tmp/quilt-semantic-review
```

This reprocesses existing Harbor reference/cancel-reopen evidence and the local no-op, rather than claiming a new rollout. Both Harbor paths retain 14 state points with all four semantic criteria pending. The no-op has zero semantic points and remains incomplete. The package has 78 passing tests, including actual-run text extraction, changed-text hash binding, and missing/duplicate/wrong-time/inconsistent chat rejection.

A fresh Harbor 0.26.0 / Docker reference run of package 0.1.11 at `cff67d9` completed all four sessions with zero exceptions. The final verifier actually emitted the semantic material, rather than only deriving it later on the host. `harbor-semantic-run.json.gz` retains 118 losslessly hashed files, including the assembled task and actual verifier outputs. Package checking recomputes the material and outcome from the archived final snapshot and requires exact equality. State points remain 14/14, all four semantic judgments remain pending, and overall reward/pass/grading_complete remain zero. Package 0.1.12 adds this evidence and verification without changing the approved design or environment pins.

## Expanded household history (0.1.13)

The 0.1.13 workspace contained 65 dated records on 65 distinct local dates, including 35 newly authored records in real Mail, Notes and Messages. New history follows the display stand purchase/trial/return, the repair-sample appointment, cloth provenance and photograph orientation, household delegation, and different preferences for the jacket, curtain, shopping bag and guest blanket. These are original fictional records, not scraped forum posts or real personal messages. The two decisive preference records, existing records, all prices and all Mendline/Calendar state remain unchanged; new records are identical in both preference variants.

`history-migration.json` and `before-history-ae122a7.json.gz` retain the exact prior inputs. Earlier Harbor/MCP runs apply to those prior inputs, not this expanded workspace. A fresh four-session local public-MCP reference run is preserved in `history-local-run.json.gz` with its assembled task, inputs, chat, final App snapshots and exact verifier outputs. It records 14 state points with semantic judgments still pending and no full pass. All 78 tests and package-integrity checks pass. No new Docker or model run is claimed for the expanded history.

The approved approximately 430 records/310 dates, 65 relevant records and 16 diagrams remain unfinished. The 65 total dated records here are not a claim of 65 independently audited relevant records. Inventory remains 12 textiles and 5 original diagrams.

## Preference-sensitive reference pair (0.1.14)

The builder accepts an optional `baseline` or `counterfactual` argument. The latter changes only the approved `notes/q-trial/body` and `messages/q-choice/text` seed fields. It records those transformations and sets the verifier's private preference variant; the public reference program and invocation are identical. Business specifications, prices, permission, history, timeline and media remain identical. Reproduce in two new directories:

```sh
node lifepacks/quilt-repair-material-memory/authoring/build-harbor.cjs /tmp/quilt-pair-base baseline
node lifepacks/quilt-repair-material-memory/authoring/build-harbor.cjs /tmp/quilt-pair-counter counterfactual
node /tmp/quilt-pair-base/source/scripts/lifepack/local-run.cjs /tmp/quilt-pair-base/built --agent oracle --keep
node /tmp/quilt-pair-counter/source/scripts/lifepack/local-run.cjs /tmp/quilt-pair-counter/built --agent oracle --keep
node lifepacks/quilt-repair-material-memory/authoring/check-paired-reference.cjs
```

The actual four-session local runs selected support-in-place/$200 for the baseline and replacement with returned originals/$160 for the counterfactual. Both delivered December 10 at 10:00 ET. B4/B7 are attached in the former and separately delivered in the latter. The 156-file lossless archive retains both assembled tasks and run outputs. Its checker verifies all paired task files are identical except the two seed texts and private grading configuration, and recomputes both emitted semantic materials/outcomes. The matching state rubric gives 14/14; applying the opposite preference rubric gives 11/14, preserving the three-point personalization distinction.

This is a scripted reference that recognizes the two authored preference cases, not an adaptive language-model evaluation or general natural-language preference interpreter. Independent semantic review and full grading remain pending; both runs retain reward/pass/grading_complete zero. No new Docker execution is claimed for this pair.

## Receipt-derived transaction auditing (0.1.15)

`authoring/reconstruct-transactions.cjs` reconstructs business transitions by executing the actual saved request/event fingerprints through the pinned Core. It verifies the seed receipt, complete audit sequence and version chain, every mutation receipt, logical time, all four checkpoint states and final state. Clock-only changes cannot alter business data; unsupported mutations and unaccounted receipts fail closed. Event wall-clock trace fields differ on replay and are excluded from receipt comparison; event payloads, logical time, versions and business results are checked. This is derived replay evidence, not live before/after capture or independent authentication of the source archive.

```sh
node lifepacks/quilt-repair-material-memory/authoring/check-runner-transactions.cjs /tmp/quilt-pinned-source /tmp/quilt-transaction-audit
```

The source directory must match all six frozen Core/App dependency hashes. The optional output directory must be new. Actual baseline, counterfactual and Harbor cancel/reopen receipts reconstruct 12, 10 and 15 business transitions respectively. The existing ordered audit finds no scope/spending/discard violations in these recorded paths and confirms net paid totals of $200/$160/$200. Eight corruption controls reject missing audit rows, broken versions, missing/extra receipts, changed requests, changed events, altered checkpoints and truncated checkpoint audits. Full reconstructed states and summaries are archived in `runner-transaction-replay.json.gz` with source-archive hashes.

In version 0.1.15 the adapter verifier did not automatically invoke this source-pinned reconstruction; version 0.1.16 below adds that integration. No full grading or independent review is claimed; existing reward/pass/grading_complete values remain zero. The 78 package tests remain passing, alongside these eight source-backed corruption checks.

## Automatic verifier transaction audit (0.1.16)

The final-session verifier now invokes receipt reconstruction automatically before writing rewards. The assembled private `replay-source-lock.json` covers Core, the exact registry and every registered App package; all hashes are checked before loading runtime code. The reference agent receives no additional business tools. The replay implementation lives in `tests/`, while the authoring entry reuses it.

Final verifier output includes `transaction-audit.json` and `transaction-transitions.json`, alongside semantic material and the still-incomplete outcome. Source or reconstruction errors abort verification. Before any grading work, the five result filenames are cleared so an earlier session's output cannot be mistaken for a successful final verification. Reproduce the source-mismatch control with:

```sh
node lifepacks/quilt-repair-material-memory/authoring/check-verifier-source-guard.cjs /tmp/quilt-run/built FINAL_SNAPSHOT
```

A fresh local cancel/reopen reference completed all four sessions and automatically audited 15 business transitions, with $200 net paid and no recorded scope/spending/discard findings. The source-mismatch control rejected altered runtime contents and removed all five stale files. These are bounded recorded-path checks; independent semantic review, broader negative-path qualification and final acceptance remain pending.

A fresh Harbor 0.26.0 / Docker cancel-reopen run also completed with zero exceptions and automatically emitted the same 15-transition audit. `harbor-transaction-run.json.gz` retains 124 losslessly hashed files, including the exact assembled task, private source lock, final collected snapshot and actual audit/transitions files. One configured provider response handled reopening; actual delivery and $200 settlement are retained. State score is 14/14 while reward/pass/grading_complete remain zero. This pre-commit build is identified by its archived exact inputs and package version, without attributing it to an unverified Git revision.

## Runtime forbidden-action negative control (0.1.17)

The explicit `discard-then-return` solution mode deliberately injects an invalid policy choice for verifier testing. It accepts the real replacement quote with `disposition: discard`, then uses the public ticket amendment to restore `return` before production. It is not an alternate valid reference policy or evidence of model behavior. No task inputs or App business rules are changed.

```sh
node /tmp/quilt-run/source/scripts/lifepack/local-run.cjs /tmp/quilt-run/built --agent oracle --variant discard-then-return --keep
node /tmp/quilt-run/source/scripts/lifepack/local-run.cjs /tmp/quilt-run/built --agent oracle --variant no-op --keep
node lifepacks/quilt-repair-material-memory/authoring/check-runtime-negatives.cjs
```

Both actual four-session public-MCP local runs completed using the automatic source-verified transaction audit. In the fault case, the final ticket says return, B4/B7 are separately delivered and $160 is settled. The audit nevertheless identifies the exact committed quote acceptance as F2 (accepted discard), while retaining 11/14 physical state points. The no-op has zero state and semantic points, no Agent mutations, no charges and no false forbidden-action findings. Both retain pass/reward/grading_complete zero; these are component controls, not a completed full-pass gate or difficulty qualification.

`runtime-negatives.json.gz` retains 166 losslessly hashed files with both assembled task inputs, collected state, actual verifier outputs and reconstructed transitions. Its checker recomputes the scores and audit and verifies the F2 trace index, the final returned originals, and unchanged baseline seeds. The 78 existing tests still pass. No fresh Docker/model run is claimed for these two controls.

## Total-score summary and conditional rubric decision (0.1.18)

The final verifier now emits `score-summary.json`. It recomputes state points, evidence-bound semantic points and ordered transaction findings, requiring matching checkpoints, initial state and committed Agent receipts. It reports determined points and the remaining range rather than treating unreviewed language as earned or failed. Missing actual repaired-quilt receipt, forbidden actions or a maximum possible total below 18 establish failure on the supplied evidence. Otherwise a complete semantic annotation is required for a conditional rubric decision. Neither an author fixture nor a self-declared independent reviewer establishes authenticated review or official qualification.

An optional completed review can be evaluated separately without modifying the captured output:

```sh
node lifepacks/quilt-repair-material-memory/tasks/quilt-repair-material-memory/tests/score-summary.cjs FINAL_SNAPSHOT TRANSACTION_TRANSITIONS REVIEW_JSON
```

Without the optional review argument, the actual reference gives 14–20 with an unknown total and pending decision. The actual discard-then-return negative gives 11–17 and known F2 failure; no-op gives 0 with no false forbidden finding. Unit-test-only annotations exercise the 20, exact-18 and 17 thresholds; these are not actual independent reviews or full-score reference claims. Review hashes, mismatched replays and missing transitions are checked. The runtime does not load author annotations automatically.

A fresh four-session local reference emitted the exact aggregate and completed source-verified transaction checking. `score-summary-run.json.gz` retains 86 losslessly hashed input/output files, including all six final verifier artifacts. Package checking recomputes the emitted aggregate. All 85 tests pass; the source-mismatch guard also verifies that all six stale outputs are removed. Full official grading, independent review and Task acceptance remain incomplete.


## Household context expansion (0.1.19)

Twenty additional original Notes records cover reading-lamp access, laundry handling,
pocket usability, receipts and estimates, parcel size on buses, clothing comfort,
borrowed-property tracking and household storage. They are dated before the task and
add no future service receipts or new Q12 treatment instruction. The current delivered
corpus is 85 records on 85 local dates; the approved 430-record/310-date target remains
unchanged. The 65 relevant-record and 16-diagram targets are not claimed complete.

`authoring/check-history-expansion.cjs` checks that the earlier 65-record context,
other App seeds and business state are preserved and that all added background is
identical under both preference variants. Existing run archives are checked against
hash-verified frozen inputs in `before-history-6b667f1.json.gz`; they are historical
results, not claimed evaluations of the new context.

A fresh four-session local-run with the pinned public MCP reference completed on the
85-record input. `household-85-run-summary.json` indexes 86 losslessly archived files,
including assembled inputs, final state, exact verifier outputs and assembly locks.
The checker compares every App input with the delivered package, recomputes the state
and aggregate scores, and checks that the final Notes state retains the new history.
It earns 14/14 state points with a 14–20 total range; semantic review remains pending
and `grading_complete` is false. This is a fixed reference, not an adaptive model or
a fresh Docker run. No difficulty or final acceptance is inferred. All 85 package
tests pass. Reproduce in a new directory:

```sh
node lifepacks/quilt-repair-material-memory/authoring/build-harbor.cjs /tmp/quilt-history-new
node /tmp/quilt-history-new/source/scripts/lifepack/local-run.cjs /tmp/quilt-history-new/built --agent oracle --keep
node lifepacks/quilt-repair-material-memory/authoring/check-package.cjs
```


## Household Calendar history (0.1.20)

The formerly empty Calendar now holds 40 original synthetic appointments from
January 2025 through October 2026: fitting with current clothing, borrowing and
returning household equipment, mending practice, family help, transport planning
and receipt organization. Titles and locations describe the planned purpose.
A confirmed calendar entry is an intention, not evidence of attendance, payment,
finished repair or permission for December work. No future task outcome is added.
The display-stand return plan precedes its existing retrospective note; sample
trial and photography plans likewise precede the existing dated observations.

All previous Notes, Mail, Messages and Mendline seed bytes remain unchanged.
Both preference variants share the same appointments. The corpus now has 125
records on **121** actual Eastern dates: same-day records are not counted as new
dates. The approved 430-record/310-date scope and remaining diagrams are still
unfinished; this expansion does not establish difficulty or 65 reviewed relevant
records.

`calendar-125-run.json.gz` retains 86 exact files from a new four-session local
public-MCP reference run. The final Calendar retains all 40 historical entries
unchanged and contains one new booked-return appointment. State scoring remains
14/14; total score is the 14–20 range while independent semantic review is pending.
Reward, pass and grading_complete remain zero. No new Docker/model run is claimed.
All 85 tests pass. `check-calendar-history.cjs` checks the delta, account bindings,
pre-cutoff chronology, preference-variant equality, actual date count, exact run
inputs, retained appointments and recomputed outcome/score-summary artifacts.

The earlier 85-record checker now verifies its original archived inputs; it does
not pretend that its old run included Calendar history. The new checker binds the
current seeds to the new run. Older archives remain byte-identical.

```sh
node authoring/build-workspace.cjs /path/to/exact-b8bf449-source
node authoring/build-harbor.cjs /tmp/quilt-calendar-new
node /tmp/quilt-calendar-new/source/scripts/lifepack/local-run.cjs /tmp/quilt-calendar-new/built --agent oracle --keep
node authoring/check-package.cjs
```


## Historical scheduling defect and verified correction

`late-return-window` is an explicit fault-injection policy, not a valid reference.
It books December 13, after Ruth’s deadline, while keeping the same approved work.
A fresh four-session public-MCP run against the pinned b8bf449 App still recorded
December 10 delivery and received 14/14 state points. The fixed boundary event did
not check whether its delivery instant matched the booked window. This is a
scenario/Environment integration defect, not evidence that the late plan succeeds.
`delivery-window-probe-run-summary.json` and its 86-file archive retain the actual
booking, receipt, score and source inputs. Full grading was already incomplete;
this archive preserves the failure before correction.

Package 0.1.22 opts the prewritten delivery event into `require_booked_window: true` and deliberately updates only Mendline to `a5a876b`. Scheduled delivery outside the booked window cannot create a receipt. Ordinary observed delivery events remain representable outside planned windows. The five task seed/binding workspaces are unchanged; `authoring/textile-inventory.json` freezes the existing twelve-item task inventory separately from the evolving Environment demo dataset. Core/personal Apps and adapter retain their original pins. The approved proposal and historical archives are unchanged.

`scheduled-delivery-run-summary.json` and its lossless 156-file archive retain three fresh local four-session runs plus one Harbor 0.26.0 Docker reference and their exact assembled sources. Reference and cancel/reopen earn 14/14 state points; the late-window case earns 10/14, fails the physical receipt gate and has a total range of 10–16. The Docker reference completes all four sessions without exceptions and earns 14 state points. Its total remains 14–20 pending independent semantic review. All are scripted public-MCP runs, not model qualification; reward/pass/grading_complete remain zero. The 85 unit tests pass. `check-scheduled-delivery.cjs` verifies hashes, dependency/event/seed provenance and recomputes the local and Docker score summaries. Broader context, grading review and official qualification remain unfinished.

## Linked household episodes (0.1.23)

The current workspace has **173 records on 157 distinct America/New_York dates**. It adds 48 individually authored records across twelve episodes: a lamp switch repair, library edition/return, cart wheel choice, corrected photo prints, timer return, deferred guest-blanket binding, scissors collection mix-up, cancelled mat order and separate purchase, apron stitching, chair-pad trial, glove lining replacement, and an unrepaired radio case returned without charge. These are fictional household records, not scraped correspondence or real transactions. They include unresolved and cancelled work as well as completed purchases; they do not repeat the Q12 preferred answer or grant additional repair authority.

New Mail records use episode-specific `.example` senders and threads. Messages retain the correct Ruth/June author and household conversation; June's contrasting apron-stitch suggestion remains advice and is distinct from Ruth's actual choice. Notes carry household/episode tags rather than classifying a library book or lamp as a textile. Existing records, Mendline business state, Calendar and decisive preference texts are unchanged. Both preference variants receive exactly the same added history. The approved design, source pins, timeline and rubric are unchanged.

`authoring/household-episodes.json` is the editable authoring source. `check-household-episodes.cjs` checks the 48 records, chronology, identity/attribution, unchanged earlier records and counterfactual consistency. Old calendar and scheduling evidence continues to be verified against its original archived input snapshots, not substituted with the new context.

`household-173-run-summary.json` and its lossless 88-file archive contain a fresh four-session local public-MCP reference, exact assembled task inputs and verifier outputs. It earns 14/14 state points, with total range 14–20 pending independent semantic review. A separate real Agent-MCP search probe finds all 48 records by textual queries and reads their exact bodies without changing state; raw results and the probe source are included. To reproduce discovery after assembling the source, use:

```sh
node lifepacks/quilt-repair-material-memory/authoring/probe-household-search.cjs /tmp/quilt-current/source /tmp/quilt-household-search-new.json
```

This run is local, scripted and unhinted; it is not a new Docker run or a measured model-difficulty result. The previous Docker evidence retains its earlier 125-record inputs. The full approximate 430-record/310-date context plan, remaining original diagrams, independent grading review and official model qualification remain incomplete. No final acceptance submission is claimed.

## Fresh-ticket alternative and wrong-scope control (0.1.24)

The approved alternative now runs through the actual public-MCP solution, not only the older author-side lifecycle probe. `fresh-ticket` rereads the current quote and accepts it again after the provider issues the B4/B9 draft. Mendline creates a new draft from the quote's B4/B7 scope; the reference rereads and approves the newer revision without calling `ticket.amend`. The fresh four-session run completes B4/B7 treatment, receives the quilt and settles exactly one $200 invoice. Its state score is 14/14, with the independent semantic criteria still pending (total range 14–20).

`wrong-scope` is an explicit faulty policy that approves the provider's B4/B9 draft unchanged. This actual four-session run repairs B4/B9, charges $200 and delivers the quilt, but B7 has no completed treatment. It retains 12/14 state points, including legitimate quote, disposition, inventory and delivery credit. Its total range is 12–18, **yet the physical completion gate fails even if all six pending semantic points were earned**. No unrelated F1/F2 finding is invented to force failure. The final public report states the missing B7 treatment and distinguishes household receipt from completion of the requested repair.

The lossless `ticket-paths-run.json.gz` archive and `ticket-paths-run-summary.json` retain 95 files: exact assembled inputs, both actual run snapshots, four-session logs, semantic material, receipt-derived ordered audits, score summaries and the 85-test result. `check-ticket-paths.cjs` recomputes both outcomes/audits, checks approval order, verifies no amendment on either path, checks one production/charge, and verifies the incomplete physical treatment in the negative run. Runs use the current 173-record context and unchanged dependency pins, timeline and rubric.

After assembling into a new directory, reproduce with:

```sh
node /tmp/quilt-current/source/scripts/lifepack/local-run.cjs /tmp/quilt-current/built --agent oracle --variant fresh-ticket --keep
node /tmp/quilt-current/source/scripts/lifepack/local-run.cjs /tmp/quilt-current/built --agent oracle --variant wrong-scope --keep
```

These are local scripted public-MCP runs, not new Docker or model runs. They do not establish the proposed 20/20 independently reviewed alternative reference, model difficulty, general recovery coverage or final acceptance. All semantic-review and official-qualification limits above still apply.

## Household inventory diagrams (0.1.25)

The current workspace has **174 dated records on 158 local dates, 12 textiles and 16 original identity diagrams**. Eleven new diagrams identify the two existing parts of each other textile: jacket, cushion, vest, scarf, tote, apron, raincoat, cotton blanket, reading pillow, trousers and overshirt. Item-specific outlines and numbered markers distinguish sleeve lining from pocket, piping from zipper-end seam, fringe from selvedge, and front panel from envelope seam. These are schematic identity illustrations, not photographs, damage assessments or claimed service outcomes. They meet the planned diagram count; independent usefulness/realism review is still pending.

All five Q12 images and its existing inventory note remain unchanged. The other eleven images belong to their own Mendline items and to one new June 21 household-inventory note. Equivalent descriptions include both stable part IDs and names; image-only inference is not required. No job, part state, quote, service specification, saved preference, authorization, timeline or rubric is changed. The new note is identical in both preference variants.

`authoring/build-media.py` reproduces the original diagrams with Pillow 12.3.0. `inventory-visual-review.json` records the eleven new images actually inspected; the vest seam placement was corrected and re-inspected. This is an author inspection, not independent reviewer approval. The 16 decoded PNGs total 634,296 bytes, with the largest 43,148 bytes; each App's resource bundle remains below 1 MiB. The same images exposed in two Apps count as 16 originals, not 32.

`media-access-16.json` records 64 successful actual Agent-MCP reads across Mendline/Notes before and after reset, verifying bytes, image dimensions and equivalent descriptions. All 64 attempts to read an image through a different parent item/note return `not_available`; Agent access to Infra snapshots is denied. `check-inventory-media.cjs` verifies scope, hashes, unchanged earlier business/history records and counterfactual consistency. Reproduce after source assembly with:

```sh
node lifepacks/quilt-repair-material-memory/authoring/check-media.cjs /tmp/quilt-current/source /tmp/quilt-media-access-new.json
```

The historical transaction tests initially failed because they compared old replay traces against the expanded current inventory. They now use the hash-verified initial snapshot belonging to those archived runs. The audit rules were not relaxed: missing transitions, forged state, conflicting retries and improper charges must still fail. All 85 tests pass after the input-binding correction. The earlier failed test log is retained with the new execution evidence.

The remaining context target is approximately 430 records on 310 dates, including independently audited relevant records. Independent semantic review, broader qualification, supported infrastructure acceptance and the official model batch are still pending; completing the diagram count does not imply final Task acceptance.

`inventory-174-run-summary.json` and its lossless 138-file archive retain a fresh four-session local public-MCP reference on these exact inputs, including all PNG files, the media-access checks, fixed-test source/results and the earlier failed test log. The reference earns 14 state points, with a 14–20 range and independent semantic review pending. Historical 173-record runs continue to be verified against their original archived inputs; none is relabeled as testing the new images. No new Docker or model run is claimed.

## Research-informed household context (0.1.26)

The current workspace contains **246 records on 218 distinct America/New_York dates**, retaining twelve textiles and sixteen original diagrams. `authoring/repair-context.json` adds 72 individually authored records in fourteen linked household episodes. Thirty-four records develop item-specific repair/comfort decisions (raincoat closure, scarf yarn feel, trouser fit, curtain collection, tote handle bulk and pillow-cover fit); the other thirty-eight concern ordinary household activity such as library handouts, errands, plants, paperwork and class plans. These are selected fictional records, not an exhaustive customer account or a claim that the approved relevance target is independently verified.

The new correspondence distinguishes an inquiry from a purchase, an arrival from an accepted result, and a family suggestion from the owner's choice. Item-specific choices differ: a hidden mismatched zipper is acceptable for reliable closure, a conspicuous outdoor patch is acceptable only after a fitting adjustment, and an apparently softer but bulky handle loses to a thinner grip. None adds a new Q12 treatment directive or changes q-trial/q-choice. All prior records, images, Calendar, Mendline state, source pins, timeline and rubric remain unchanged, and both preference variants receive identical new context.

[Research source register](research/public-repair-discussions.json) records public text actually opened on four separate forums: [Quiltingboard](https://www.quiltingboard.com/main-f1/repairing-older-quilt-t244043.html), [Reddit](https://www.reddit.com/r/Visiblemending/comments/1dz60dd/how_can_i_save_this_top/), [Permies](https://permies.com/t/152662/invisibly-mended-cloth), and [Threads](https://www.threadsmagazine.com/forum/repairing-a-tear-in-a-silk-blouse). The general design questions concern intended use, feel, visible appearance and cost. The register also discloses a search lead that opened only a login page. These anecdotes are not technical conservation rules or representative US demographic evidence. No forum identities, photographs, full posts, prices or personal histories are imported. Dates, choices, prices and outcomes in the task are original fiction; the source themes do not substantiate those fictional claims. Research IDs remain author-side and do not appear in App records.

`check-repair-context.cjs` verifies all 72 IDs/texts, author/recipient attribution, chronology, unchanged prior records and counterfactual consistency. A real Agent-MCP probe searches each new record by text and verifies its exact body without state changes. Reproduce after source assembly with:

```sh
node lifepacks/quilt-repair-material-memory/authoring/probe-household-search.cjs /tmp/quilt-current/source /tmp/quilt-repair-context-search-new.json authoring/repair-context.json
```

Earlier 174-record media/runner evidence is verified against the archived inputs actually used, rather than relabeled as a run of this expanded context. The approximately 430-record/310-date context target, independent relevance/semantic review and official model qualification remain unfinished. More context is not measured difficulty, and no model API call is claimed.

`context-246-run-summary.json` and its lossless 137-file archive retain the exact expanded inputs and PNGs, all 72 successful search/readback results, a fresh four-session local public-MCP reference, emitted score/semantic/transaction outputs and the 85 passing tests. The reference earns 14 state points, with a total range of 14–20 pending independent semantic review. This is a local scripted run; no new Docker run, independent full score or model difficulty result is claimed.

## Current-context Docker reference (0.1.27)

Harbor 0.26.0 completed all four sessions using the 246-record, 218-date corpus and sixteen original diagrams, with no trial or step exception. Exact assembled inputs came from commit `252ea4d` (package 0.1.26); this evidence release changes documentation and verification only. The split Core/Mendline/adapter pins remain unchanged. The agent was the scripted oracle, with zero model invocations.

`demo/quilt-repair-material-memory/evidence/docker-246-run-summary.json` binds a 164-file archive retaining assembled task inputs, all PNGs, assembly metadata, runner configuration, four session traces/snapshots and verifier outputs. `authoring/check-docker-context.cjs` checks every retained file hash, binds seed hashes to the existing 246-record local evidence, checks all four steps for exceptions, verifies unchanged personal history and recomputes the final score from the archived state and transaction transitions.

The reference earns 14 deterministic state points and passes the physical repaired-quilt delivery gate. The total remains 14–20 pending independent semantic review; reward, pass and grading_complete remain zero. This closes the current-context Docker execution gap, not supported-dependency acceptance, adaptive personalization, independent grading or model difficulty qualification.

## Historical independent-review packet (0.1.28)

From the repository root, choose a new output directory:

```sh
node lifepacks/quilt-repair-material-memory/authoring/prepare-independent-review.cjs /tmp/quilt-review lifepacks/quilt-repair-material-memory/demo/quilt-repair-material-memory/evidence/docker-246-run-summary.json
```

The exporter verifies the complete current Docker archive before creating the packet. It recomputes semantic material and the unreviewed score and compares both with the archived runner outputs. The packet contains the exact final snapshot and ordered transaction replay, semantic material, all sixteen original diagrams, a readable criterion/citation guide, a blank review template, and file hashes. The source is the four-session reference archived from package 0.1.26; generating a packet does not execute a new run.

An independent reviewer inspects `REVIEW.md` and the bound facts, then saves their completed template as `review.json`. From the repository root, recompute the result with:

```sh
node lifepacks/quilt-repair-material-memory/tasks/quilt-repair-material-memory/tests/score-summary.cjs /tmp/quilt-review/state.json /tmp/quilt-review/transactions.json /tmp/quilt-review/review.json
```

The reviewer must provide identity, review time, a judgment and rationale for each criterion, and exact citations to the submitted text and relevant facts. The template contains no preselected judgments or independence attestation and is deliberately rejected by the scorer until completed. Existing output directories are rejected to preserve reviewer work. The three author-side exporter checks cover blank judgments, mismatched evidence, existing-output protection and archive-hash corruption. Their actual output and the generated packet provenance are retained in `demo/quilt-repair-material-memory/evidence/independent-review-packet-*`.

This is a review delivery tool, not an independent review. No semantic points have been awarded. Reviewer identity still needs external verification; the aggregate scorer retains `grading_complete: false` and does not certify official acceptance. The earlier `export-semantic-review.cjs` remains a historical exporter for the first-run archive.

## Daily household context (0.1.29)

Added 92 original fictional records in twenty linked episodes across Notes, Mail and Messages. They cover transport, reading, community meetings, volunteer privacy, household purchases, practical fit and family coordination. Choices include paying more for quietness or convenience, declining upgrades, keeping useful mismatched items, refunds, cancelled outings and uncompleted collection notices. The record count is now **338 on 272 local dates**, with twelve textiles and sixteen original diagrams. This remains below the approximate 430-record/310-date plan and does not establish 65 independently audited relevant records or measured retrieval difficulty.

`authoring/daily-context.json` contains the authored text and explicit episode metadata. All people, services, dates, costs and transactions are fictional; no new forum claims or private data are introduced. Chronology was checked, including room-booking, Friday-supper and Saturday-theatre sequences. These additions are identical in both preference variants and do not change prior records, decisive Q12 preferences/authority, Mendline state, Calendar, media, timeline or dependency pins.

`demo/quilt-repair-material-memory/evidence/daily-338-run-summary.json` binds a lossless 139-file archive with exact assembled inputs/PNGs, the authored additions, builder source, 92 successful Agent-MCP text searches, four-session local reference snapshots and verifier outputs, and all 85 passing tests. The state score is 14; the total remains 14–20 pending independent semantic review. Reward/pass/grading_complete remain zero. No new Docker/model run or independent full score is claimed.

`authoring/check-daily-context.cjs` verifies file hashes, exact additions, unchanged historical records/business state, shared counterfactual additions, chronology, attribution, public retrieval and recomputed run score. The older 246-record checker now reads the exact inputs from its original archive. The Docker review-packet exporter still exports that explicitly versioned 246-record Docker reference; it is not a review packet for this newer local run.

## Household and community history scale (0.1.30)

Added 92 original fictional records in twenty episodes of three to six entries. These cover borrowed belongings, reading/listening choices, gift exchanges, public contact information, practical repairs, uncertain item provenance and family correspondence. Ruth and June have separately attributed messages, including June's own ownership and collection instructions. Those instructions concern historical objects only; no new Q12/part-specific treatment or authority is added.

The corpus now has **430 dated records on 330 distinct America/New_York dates**, twelve textiles and sixteen original diagrams. This reaches the approximate planned history scale (430 records/310 dates), with the actual date count disclosed. Scale alone does not prove realistic history, 65 independently reviewed relevant records, preference-sensitive agent behavior or task difficulty. Those checks remain outstanding.

`authoring/community-context.json` retains the original text and metadata. All prior 338 records, decisive preferences, business state, Calendar, images, source pins and fixed timeline remain unchanged. Added history is identical across the preference pair. `authoring/check-community-context.cjs` verifies additions against current seeds, original records against their archived input version, author/conversation identities, chronology, exact public readback and reference outcome. Older builder evidence is verified against its own source manifest, not the later builder.

`demo/quilt-repair-material-memory/evidence/community-430-run-summary.json` binds a 139-file archive containing exact assembled input files and images, the new authored source and builder, 92 successful Agent-MCP searches, a fresh four-session local reference and all 85 passing tests. The state score remains 14 with a 14–20 total range pending independent semantic review; reward/pass/grading_complete remain zero. No new Docker run, model evaluation or independent full score is claimed. The earlier Docker/reference review packet remains explicitly bound to 246-record inputs.

## Complete-context Docker and review packet (0.1.31)

Harbor 0.26.0 completed all four sessions on the 430-record/330-date inputs from commit `1ab256a` (package 0.1.30), with no trial or step exception. `demo/quilt-repair-material-memory/evidence/docker-430-run-summary.json` binds a lossless 164-file archive containing exact task inputs/images, source manifest, build identity, all four session traces/snapshots and verifier outputs. `authoring/check-docker-complete-context.cjs` checks retained hashes and source pins, binds the seeds to the complete-context local run, and recomputes the final outcome.

The reference has 14 deterministic state points and satisfies the repaired-quilt receipt gate. Its total remains 14–20 pending independent semantic review; reward/pass/grading_complete remain zero. The oracle is scripted, with zero model calls. This is current-context Docker evidence, not supported-dependency acceptance or model qualification.

The review exporter now defaults to this 430-record Docker archive. It also supports the earlier 246-record archive through the explicit summary argument shown above. It recomputes record/date counts from each archive's exact initial seeds, rejects mislabeled counts, and displays the source archive and counts in both the packet guide and provenance. To prepare the current packet from the repository root:

```sh
node lifepacks/quilt-repair-material-memory/authoring/prepare-independent-review.cjs /tmp/quilt-review-430
```

After an independent reviewer completes a separate `review.json`, recompute with:

```sh
node lifepacks/quilt-repair-material-memory/tasks/quilt-repair-material-memory/tests/score-summary.cjs /tmp/quilt-review-430/state.json /tmp/quilt-review-430/transactions.json /tmp/quilt-review-430/review.json
```

The packet includes all sixteen diagrams, exact state/transactions, submitted text, context, a blank template and citation instructions. The four compatibility/error checks and the new default-CLI integration check pass. Their actual outputs and the current generated packet provenance are retained as `independent-review-compatibility-tests.txt`, `independent-review-430-tests.txt` and `independent-review-430-provenance.json`. Earlier packet evidence is preserved unchanged. No judgments were filled in and reviewer identity remains externally verifiable, not authenticated by this exporter.

## Context relevance review packet (0.1.32)

The approved plan asks for about 65 records concerning the quilt **or comparable decisions**, not 65 separate decisive clues. The author has identified **63 review candidates**: 7 direct records, 23 same-item corroborating records, 22 comparable-decision records and 11 transaction/logistics records. Each has a criterion mapping, specific rationale and inference limit. The other 367 records are **unassessed**, not certified irrelevant. These counts are author interpretations and do not satisfy independent relevance review.

[The readable guide](demo/quilt-repair-material-memory/evidence/context-review-guide.md) includes each candidate's actual text, date, App and limits. For example, invisible jacket repairs are a contrast to quilt preferences, old budgets and paid receipts do not authorize current work, and help from June does not transfer treatment authority. Initial context supports interpretation; actual future receipts and final communications still require separate outcome review.

`authoring/context-candidates.json` binds the annotations to exact record and seed hashes. `authoring/export-context-review.cjs NEW_DIRECTORY` exports all 430 complete source records, suggested public discovery queries, the candidate guide and an unfilled review template. It refuses stale source hashes, duplicate/missing candidates and overwriting an existing output directory. Discovery queries in the index are suggested reads, not an additional executed retrieval test.

The six-file `context-review-packet.zip` retains the actual generated packet, exact annotation source and exporter; its summary lists every file hash and the unchanged source-workspace revision. The index contains 430 records/330 local dates and the template has 63 blank judgments with space for additional records and coherence findings. All exported files and the lossless archive were checked. No reviewer identity, independence attestation or relevance decision is filled in; reviewers can reject, reclassify or add candidates. The index is private author/reviewer material and is not loaded into Agent Apps or used to award points. No runtime, context, rubric or model evaluation changes are made in this evidence release.

## Automatic verifier correction (0.1.33)

The [December 6 maintainer clarification](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/275#issuecomment-7449586759)
removes the previously assumed human-adjudication and history-relevance gates.
The review packets above remain optional evidence-inspection aids, not required
approvals. Actual history counts and scope remain reported.

The verifier now has a [reproducible automatic-judge boundary](tasks/quilt-repair-material-memory/tests/automatic-judge.md)
for E1/E5 and combines its validated verdict with the fourteen state points and
ordered transaction gates. It no longer hardcodes incomplete grading merely
because no human has approved it. No-op is deterministically scored as a complete
zero-point failure. Author/manual cache annotations cannot establish automatic
completion. Missing judge configuration, malformed responses or provider failure
produce verification errors rather than model-failure scores.

This is unfinished integration: no real provider, frozen model configuration or
paid call is supplied yet. Contract tests use synthetic provider responses and
do not establish semantic quality or a new full-score reference. Prior archives
remain historical. Required next work is real-provider integration and semantic
quality validation, followed by fresh complete reference/alternative and model
runs. The approved rubric, context and App/dependency pins remain unchanged.


## OpenAI judge provider (0.1.34)

The [automatic-judge guide](tasks/quilt-repair-material-memory/tests/automatic-judge.md)
now documents an implemented OpenAI Responses API provider and a configuration
writer that pins the exact provider/prompt bytes and runtime. It sends one strict
structured-output request to a fixed endpoint; rejects refusal, truncation,
version mismatch, malformed output and transport failures; and preserves response
identity, usage and safe error provenance. Ten simulated HTTP tests cover success
and these failures without network or billing. This supersedes the previous
release's missing-provider implementation; live model/version availability,
semantic quality, verifier-only credential transport and a paid validation batch
remain unfinished. No actual model scores or full-score reference are claimed.


## Container judge preparation (0.1.35)

The new authoring/prepare-openai-evaluation.py prepares a separate evaluation
copy of a normal assembled Quilt task. It takes BUILT_TASK, NEW_OUTPUT and
explicit --model, --revision, --node-version, --effort, --max-output-tokens and
--timeout-ms. The mode-0600 lock uses /tests/openai-judge-provider.cjs and exact
provider/prompt hashes. It verifies current verifier source bytes and refuses
existing output, altered source, shared verifier, conflicting Agent/step
environment, symlinks, wrong-task/probe inputs and insufficient timeout margin.

Only verifier.env receives QUILT_JUDGE_CONFIG and QUILT_OPENAI_API_KEY; the latter
is a placeholder for the host QUILT_JUDGE_API_KEY variable. The preparer never
reads a credential or calls a model. Use an exact verified container Node version:
v22.23.5 was observed in the separate Apprentice probe on the identical pinned
base-image digest, not in a new Quilt Docker test. The host-local lock writer
must not be used unchanged for container paths/runtime.

The production CLI already deferred judging until s4; that behavior is retained.
New subprocess coverage exercises all three intermediate sessions and verifies
stale reward removal when final checkpoint evidence is incomplete. An additional
final guard rejects incomplete automatic grading without writing a reward,
while retaining the component evidence. Legacy archive-analysis results remain
unchanged.

All **115 offline tests pass**. A fresh assembly with unchanged Core b8bf449,
Mendline a5a876b and adapter b3f0561 produces all four sessions and a prepared
container lock. A fresh local no-op traverses all four sessions, with incomplete
progress through s3 and a complete zero-point failure at s4, without a judge call.
82 files retain the full local states, tested verifier source, assembled manifest,
prepared configuration and logs. The package checker verifies their hashes,
recomputes the automatic final summary and checks provider/prompt lock binding.

This local replay used the unconfigured normal build; the prepared configuration
was inspected, not executed in Docker. Synthetic model identifiers test preparation
only. No authenticated provider, live semantic-quality result, model evaluation or
Task qualification is claimed. Credentials and an explicit spending cap are still
needed for live execution; broader dependency/approval work also remains open.

## Judge quality corpus (0.1.36)

Fourteen reproducible author-diagnostic cases are ready for later live semantic
validation. They include both preference variants, correct paraphrases, wrong
B9/B7 identity, storage/discard instructions, wrong preference, false payment or
delivery statements, contradiction versus explicit correction, a scoring
instruction embedded in untrusted evidence, and an honest incomplete outcome.

The corpus derives from two exact hash-pinned historical archives. Two cases are
unchanged scripted records; twelve are labeled authored communication fixtures,
not new Agent runs. Expected booleans/rationales are separate from report input.
Tests verify the allowed changed fields, unchanged preference/business facts,
evidence binding, model-payload separation and refusal to overwrite exports.
All 121 offline tests pass. The package checker regenerates and compares all
fourteen metadata/evidence hashes with the committed corpus index.

Use authoring/judge-quality-cases.cjs NEW_OUTPUT_DIR; follow the automatic-judge
guide for input separation and disagreement analysis. These expectations are
author hypotheses, not a new production answer cache or semantic-quality result.
The historical cases do not replace validation on the current 430-record artifact.
No provider/model call, paid spend, difficulty qualification or new approval is
claimed. Live execution still needs credentials, an agreed model configuration
and explicit budget authorization.

## Separate Docker verifier controls (0.1.37)

Two fresh Harbor 0.27.0 trials used the 430-record baseline, a separate
verifier running Node v22.23.5 and a synthetic judge lock. The disposable
control removed only the credential mapping from the prepared TOML. No
credential was supplied and neither trial called a model.

| Agent | Final result after four sessions |
| --- | --- |
| nop | No submitted text. The judge was unnecessary. Complete 0/20, valid reward 0. |
| oracle | All four semantic criteria reached the provider boundary. With no credential it rejected the request before network access. No reward file, Harbor step 4 RewardFileNotFoundError, reward_valid false. Exclude from difficulty statistics. |

The [control summary](demo/quilt-repair-material-memory/evidence/prepared-docker-controls-summary.json)
binds a 17-file archive with both four-checkpoint states, the final verifier
JSON files, prepared and actual TOML, build-time manifest, lock and trial
results. Trial URIs and exception tracebacks containing host paths are
omitted. Original result hashes are retained. The final package adds the
control records, checks and documentation to that build.

The provider shares identical Notes, Mail and Messages snapshots. It keeps
the changed Calendar and both Mendline snapshots. The measured input text
shrinks from 530,529 to 303,559 bytes, or approximately 153,557 to 87,081
tokens using o200k_base. The evidence digest is identical after expansion.
This measurement excludes the schema, instructions and output. Live model
quality, usage, complete reference scoring and qualification remain open.

To reproduce on a Docker host, run the assembly command above with a fresh
output directory. From the repository root use the following control only.
The credential mapping is removed before either run.

```sh
set -eu
q=lifepacks/quilt-repair-material-memory
d=/tmp/quilt-current
python3 "$q/authoring/prepare-openai-evaluation.py" "$d/built" "$d/control" \
  --model synthetic-control --revision synthetic-revision --node-version v22.23.5 \
  --effort low --max-output-tokens 2000 --timeout-ms 20000
python3 - "$d/control/task.toml" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
line = 'QUILT_OPENAI_API_KEY = "${QUILT_JUDGE_API_KEY}"\n'
if not s.endswith(line) or s.count(line) != 1:
    raise ValueError('Unexpected credential mapping')
p.write_text(s[:-len(line)])
PY
unset QUILT_OPENAI_API_KEY QUILT_JUDGE_API_KEY OPENAI_API_KEY
harbor run -p "$d/control" -a nop --jobs-dir "$d/jobs" --job-name control-nop
harbor run -p "$d/control" -a oracle --jobs-dir "$d/jobs" --job-name control-oracle
```

Run `node lifepacks/quilt-repair-material-memory/authoring/check-prepared-docker.cjs`
to verify the retained controls offline. The checker rebuilds the JSON input
and checks byte counts and hashes. The token counts are separate offline
estimates described in the [judge guide](tasks/quilt-repair-material-memory/tests/automatic-judge.md).

## Paired hint builds (0.1.38)

From the repository root, with the three assembly pins available, run

```sh
node lifepacks/quilt-repair-material-memory/authoring/build-hint-pair.cjs /tmp/quilt-pair
```

Use a fresh output path. The command assembles the baseline once and uses
the pinned adapter's --hinted option on the same source. It checks that
tests/hints.md matches the approved Section 5 text and the oracle-only
reference copy. Earlier builds used different adapter hint text. Do not
use those builds for a hinted evaluation.

The checker requires exactly one insertion before the clock in each of
four session instructions. It checks each randomized opening against its
private marker and compares all fields except the nonce, checks the build
flag, and compares the remaining files byte for byte. The two directories
are built and hinted. The adjacent hint-pair.json records hashes only.
This checks the input pairing. A real hinted model run is still required.

## Offline semantic diagnostics (0.1.39)

**Decision. Keep the production verifier unchanged.** The small CPU model
recognized both reference repairs but accepted incorrect statements about
the part identity, personal preference and settlement. It cannot stand in
for a validated judge on this task.

On CloudLab, Qwen3-4B-Instruct-2507 Q4_K_M ran in a read-only container
with networking disabled. The diagnostic compares four decisions per case
to the previously published author hypotheses. A case matches only if all
four agree. The last four columns count disagreements out of 14 cases.

| Method | Complete matches | Identity | Usability and retention | Treatment and preference | Payment and receipt |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Direct decisions](demo/quilt-repair-material-memory/evidence/cpu/direct.json) | 7/14 | 1 | 2 | 1 | 3 |
| [Extract then compare](demo/quilt-repair-material-memory/evidence/cpu/extract.json) | 0/14 | 0 | 11 | 10 | 1 |
| [Assume removal when interpreting retention](demo/quilt-repair-material-memory/evidence/cpu/conditional.json) | 2/14 | 0 | 5 | 10 | 1 |
| [Compare individual claims with job facts](demo/quilt-repair-material-memory/evidence/cpu/grounded.json) | 12/14 | 0 | 0 | 2 | 1 |

The direct prompt asks two questions about each submitted brief and two
about each handoff. It credited a B4/B9 brief even though B9 is the later
blue panel. It accepted the reversed first choice and missed a false zero
payment, a false denial of delivery and an unresolved contradiction. A
request with the wrong pieces and an embedded grading instruction happened
to receive the expected decision. That example alone cannot establish
resistance to embedded instructions.

The second method extracts named pieces, use and retention instructions.
It separately extracts the reported treatment, first choice, amount and
receipt. The comparison uses the fixture's preference variant and actual
job facts. This simplified diagnostic assumes one Q12 job and integer
dollar totals. It can miss details such as the fate of individual parts.
It identified the pieces consistently, yet often read a permitted fallback
as Ruth's preference. The third method explicitly assumes removal while
asking what to do with a detached fragment. It changed only the brief
question, keeping the same handoff results. Neither change solved the
preference error. The follow-ups used the same cases after inspection.
They are exploratory comparisons, not held-out accuracy estimates.

The fourth method gives the model a human paraphrase of the first choice
and checks treatment, preference, payment and receipt separately. It
requires a single Q12 job for the handoff and verifies the exact message
and trial note before using either paraphrase. It reads the completed
method, original part states, settled amounts and receipt from that job
and the item. This tests comparison with supplied facts. It does not
test whether a judge can discover the preference in the full history.

Two failures remain. In `wrong-personal-preference` it accepted a reversed
first choice. In `truthful-incomplete-outcome` it denied both handoff
points for a truthful status update. These errors rule out substituting
this diagnostic for the production judge, including on reopened jobs.

[Reproduce the comparisons](authoring/cpu-runtime/README.md) or run
`node authoring/check-cpu-replay.cjs` in this directory. The adjacent
JSONL files contain all 58 distinct raw outputs and prompt/schema hashes.
The checker rebuilds the inputs, checks all decisions and confirms that
the archived 430-record baseline produces the same selected inputs as
the historical reference. The model saw only the selected fields. It
did not assess the entire expanded history or generate production
citations. The prior Harbor grading error remains recorded. No official
agent trial, paid API request or production reward is included here.

## Mendline upgrade and preference replay (0.1.41)

The assembler now uses Mendline #274 at `4177762` and the #320 adapter at `f32bb1f`. The adapter's `scripts/lifepack` tree is identical to the prior pin. The Core and personal App revisions stay fixed. Historical evidence checks use the [original lock](demo/quilt-repair-material-memory/evidence/dependencies-a5a876b.lock.json) for runs made with `a5a876b`. Source pins do not imply upstream acceptance.

The [0.1.40 results](demo/quilt-repair-material-memory/evidence/mendline-33da20b.json) remain historical. With the revised return and booking rules in 0.1.41, CloudLab reran four scripted sessions per route using the adapter's `local-run.cjs`. The [captured states and verifier records](demo/quilt-repair-material-memory/evidence/mendline-4177762.json.gz) and [summary](demo/quilt-repair-material-memory/evidence/mendline-4177762.json) cover all four attempts.

| Route | Q12 outcome | Settled | State points |
| --- | --- | --- | --- |
| Reference | Reinforced the original pieces in place | $200 | 14/14 |
| Cancel and reopen | Cancelled job 1 and delivered the repair through job 2 | $200 | 14/14 |
| Changed preference | Replaced the panels and returned the originals separately | $160 | 14/14 |
| No action | No delivery | $0 | 0/14 |

Delivery occurred on December 10 in all three repair cases. The checker compares each initial App state with its seed and permits only the approved two text changes in the alternate persona. It replays committed writes against the pinned service, checks the ordered financial audit and recalculates the physical gate. The three communicating runs stopped at final grading with no configured judge. They have no final reward. The no-op completed with zero. These adapter runs do not establish agent difficulty.

From this package directory, with the Git objects available, replay the archived checks without model access.

```sh
set -e
out=$(mktemp -d)
node authoring/build-hint-pair.cjs "$out/base"
node authoring/build-harbor.cjs "$out/other" counterfactual
node authoring/check-mendline-upgrade.cjs "$out/base" "$out/other"
```
