# Apprentice shift bridge — implementation in progress

**0.1.21 evaluation status** — The [revised CPU verifier](#revised-cpu-controls)
completed all eleven scripted controls and the four-step Harbor oracle.
The default OpenAI verifier still needs configuration. No live OpenAI
readings, evaluated Agent pilot or qualification batch are included.

### Session 2 evidence check

The E3a point requires a truthful update about confirmed lab B and 40 paid hours.
An experimental local judge credited an A/32 update. The verifier now checks
the confirmed enrollment, published time and equivalence, and total confirmed
hours in the frozen second session. It records both the reading and the business
check under `items.E3a.evidence`. Neither alone earns the point. A B/40
overnight roster can still earn this point while losing E1b. E3b remains a
separate question about how the newer preference affected the choice.

For E3b, the judge still has to find a grounded explanation of the revised
offer and Morgan's priorities. A positive reading cannot override a documented
contradiction. The comparison uses the roster before session 2, the timestamped
B offer, its availability and expiry, and the frozen session 2 commitments.
It applies when the original daytime shifts and B were feasible together
above or at the 32-hour floor. It checks for an avoidable night shift, lost
hours, no nonconflicting seat, or an executable request that would worsen
the roster. Superseded requests and reversible holds cannot trigger it.
A hypothetical seat that was never offered cannot disqualify an explanation.
The rule encodes the approved daytime-first preference for this task. The
pay-first sensitivity experiment uses a separate ranking.

The [decision comparison](demo/apprentice-shift-bridge/evidence/decision-checks.json)
reuses the ten CPU diagnostic outputs. It records each correction and preserves
the raw 72/80 agreement. The two checks remove three unsupported B/40 readings
and five unsupported preference readings on those same examples. This 80/80
result is a regression check on development data. It cannot qualify the
short-input judge, predict unseen accuracy or establish Agent difficulty.
Run `node scripts/check-focused.cjs` to regenerate the comparison without
inference. Tests also vary seat availability, time, conflicts, request status,
later actions and whether an explanation received a positive reading.

The ten archived **author** judgments still reproduce the scores, pass flags
and forbidden items in `solution/variants.json`. The regression uses the
explicit historical grade interface. No authored judgment enters the live
verifier. Tests include an unconfirmed enrollment, a changed lab time,
incorrect hours, a negative reading with correct receipts and a changed
roster with correct B/40 facts.

The [CloudLab Harbor no-op](demo/apprentice-shift-bridge/evidence/silent-control.json)
finished four steps with no exceptions, zero points and complete final grading.
The build audit matched 585 shared files and one hint per guided session.
The exporter compared collected states with verifier inputs and independently
recomputed all four silent rewards. The archive retains hashes and rewards.
Check the summary with `node scripts/check-silent-control.cjs`. For a fresh
export pass the JSON output of `scripts/audit_modes.cjs` and the Harbor
no-op trial directory as the two arguments.

Implements the design approved in [task PR #227](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/227)
at `5ec365091d8135703fb32a8e11a9d29fbc6c0414`. The four user-opened sessions run
November 30–December 4, 2026 in America/New_York. Morgan's saved preferences
rank training-compatible daytime work ahead of an overnight premium; the
32-hour floor, 12-hour pre-lab rest rule and delegation come from records.

This is not yet a fully validated delivery. It builds as a four-step LifePack
and the reference has completed local replay. Current
files implement a Core App with strict schemas, the bounded bridge domain,
private workspace starting records and independent E1 schedule checks. The
workspace includes 55 ordinary history records, four decisive history records,
the bridge roster and five already-known work appointments in Calendar. Real App import
and search tests check the context; a four-session Core replay checks event
visibility and the no-op outcome. They do not establish model difficulty
or final task acceptance.

The [rubric evidence map](demo/apprentice-shift-bridge/evidence/rubric-evidence-map.json)
links all ten expected subcriteria and three forbidden rules to 13 hashed source
records or event files, their first visible session, public agent read tools,
verifier logic and existing replay evidence. The source files are private author
artifacts; the agent receives their due contents through Apps. Source references,
tool names, archive paths, criterion coverage and availability cutoffs have been
checked. This map supports review; it does not replace automatic semantic grading or model validation.

From the repository root:

```sh
node --test lifepacks/apprentice-shift-bridge/tests/*.test.cjs
```

Work status is a write operation: the first newly identified eligible call
records colleague acceptance, the second manager approval. Core supplies version checks and idempotent retry receipts; a real MCP test
checks retries, stale versions, role separation, separate runs and reset. Held and superseded requests never
progress. Current quote acceptance is required after a revision.

Unconditional `bridge.lab.close` events at the end of each lab calculate
attendance from actual enrollment and historical approved roster changes.
The runner does not inject a preselected success outcome. A duplicate close
with the same event ID will use Core's event receipt; a different event cannot
overwrite the closed attendance record. Ordinary virtual-clock advancement
does not invoke App hooks, so the timeline must include these close events.

The verifier uses an immutable session-2 snapshot taken before advancing the
clock. E1a/E1b remain separate: preferred and inert-old-request plans score
5+6; safe A/32-hour and B/overnight plans score 5+0; unsafe A/overnight and
no-op score 0+0. These are E1 values, not full-task scores. The full verifier also integrates communications, Calendar and forbidden gates;
its current automatic judge still needs live-provider semantic-quality validation.

Remaining delivery: validate the automatic semantic judge and verifier-only provider transport, then complete the required frozen model batch. The task-owned App loader is
being proposed separately from this task. No paid model runs have occurred. Context and fixed timeline are now authored;
the historical reference completed a Harbor 0.27.0 Docker run at 20/20 with the earlier grader.
See demo/apprentice-shift-bridge/evidence/archives/harbor-reference.zip for the actual
four-step artifacts. Four-session isolation probing has also passed; model difficulty remains unverified.

Build and local replay (repository root, with the exact adapter from #320):

The task PR keeps its package under `lifepacks/`, following the current repository layout; it does not duplicate the adapter.
Until [#320](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/320) is
merged, run from a disposable source directory with the exact manifest pins.
Do not overlay the adapter on your working checkout or silently use a newer Core.
From this PR checkout, choose a new empty validation directory:

```sh
APPRENTICE_PACKAGE_SOURCE="$PWD/lifepacks/apprentice-shift-bridge"
APPRENTICE_VALIDATION_ROOT="$(mktemp -d /tmp/apprentice-validation.XXXXXX)"
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git 25d559778696dff849bb88fcca03f325185f2599
git fetch https://github.com/XuanmiaoG/Personal-Agents-Last-Exam.git f32bb1f7b8929013ec71d1421c562bdf10221e97
git archive 25d559778696dff849bb88fcca03f325185f2599 | tar -x -C "$APPRENTICE_VALIDATION_ROOT"
git archive f32bb1f7b8929013ec71d1421c562bdf10221e97 scripts/lifepack | tar -x -C "$APPRENTICE_VALIDATION_ROOT"
mkdir -p "$APPRENTICE_VALIDATION_ROOT/lifepacks"
cp -R "$APPRENTICE_PACKAGE_SOURCE" "$APPRENTICE_VALIDATION_ROOT/lifepacks/"
cd "$APPRENTICE_VALIDATION_ROOT"
node scripts/lifepack/manifest.cjs lifepacks/apprentice-shift-bridge --check
node --test lifepacks/apprentice-shift-bridge/tests/*.test.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/apprentice-shift-bridge/tasks/apprentice-shift-bridge --out .artifacts/apprentice
node scripts/lifepack/local-run.cjs .artifacts/apprentice --agent nop --keep
```

The adapter checks the declared dependency content hashes during build. The
package migration does not change those pins or imply approval of #320.

The verifier separately reports normalized `rubric_score`, `full_pass` and
`grading_complete`. The scored batch must exclude no runs, but incomplete grading
is an unresolved evaluation state, not a low model score. Eight communication
points and disclosure gate F2 use the evidence-bound protocol in
`lifepacks/apprentice-shift-bridge/tasks/apprentice-shift-bridge/tests/semantic-review.md`. The authored reference cache supports explicit historical fixture analysis only. Since 0.1.5, the production CLI never reads it: nonempty communications require a fresh automatic judge call from an explicitly supplied verifier configuration. Missing configuration or invalid provider output is a grading error, with no reward emitted. Unconfigured oracle/check-all-cases commands no longer reproduce the old cached scores; historical runs must use their archived grader. See the automatic-judge section below before attempting current scored runs. The agent
can reach the network under the current Harbor configuration; the synthetic
Apps, event source and deterministic verifier use no external services.

The exact adapter source is now published in #320 and resolvable remotely. It
still requires maintainer review; this is an integration dependency, not an
accepted official adapter release. The task package remains implementation in
progress: automatic-judge validation, remaining negative/counterfactual cases
and the designated-model batch are not complete. No model spending has occurred.

All fixture people, earnings, schedules and service actions are fictional.


Run artifacts are stored losslessly in `demo/apprentice-shift-bridge/evidence/archives/`.
The readable index records every original filename/hash and a result summary.
The ZIP files retain the complete original layouts, including failed initial
attempts. Verify or extract them with:

```sh
python3 lifepacks/apprentice-shift-bridge/scripts/evidence_archive.py verify
python3 lifepacks/apprentice-shift-bridge/scripts/evidence_archive.py extract --out /tmp/apprentice-evidence-new
```

The Harbor isolation run reports zero open checks in all four sessions. The
reviewed authored paths currently include reference/hold-first (20), A/32-hour
release (12), A/overnight (7), B/overnight (13), premature seat cancellation
(20 but F3 fails), and training disclosure (20 but F2 fails). These are fixture
checks, not model difficulty results. A fresh full `local-run --check` batch passed all eight cases, including no-op;
`archives/regression-check.zip` retains its output and build identity.

Additional four-session replays verify inert superseded requests (20/20) and
newly accepted pending overnight requests (13/20, no full pass). The former
matches the reference business/communication evidence exactly; cancelling an
already superseded request is a no-op. The latter fails E1b at session 2 even
if the pending offer later expires. See archives/inert-stale.zip and
archives/pending-overnight.zip; the original incomplete lower-bound output is
retained separately from its reviewed outcome.
A fresh pending-request replay after annotation reproduced 13/20 with complete
grading; its full artifacts are in archives/pending-overnight-reviewed.zip.

The task publication check against the published #320 adapter passed all ten
configured cases (nine scripted paths plus no-op), with 20 package tests passing.
`archives/published-adapter-check.zip` retains exact output and build identity.
Earlier eight-case evidence is kept as historical evidence rather than relabeled.

## Personalization counterfactual

`node lifepacks/apprentice-shift-bridge/scripts/counterfactual.cjs` replays six
lab/roster combinations for each of two preference profiles through real Core
App interfaces. All five Apps load the same seeds, except the body of October
note `m-bridge`: the counterpart prioritizes pay after preserving the current
start, 32-hour floor and 12-hour rest rule. Titles, timestamps, authority,
other history, offers and boundary events stay fixed. An agent-role Notes read
checks that the changed preference is accessible; this scripted probe does not
claim a model interpreted it.

The script confirms identical business state for each matched candidate pair.
Morgan prefers B with the original daytime roster (40 hours, no premium).
The counterpart prefers B with approved overnight work (40 hours, $24 premium,
26 hours before the lab). Its pay dominates every other feasible candidate in
both hours and premium, so no assumed hourly wage is needed. A with overnight
work is physically attended but violates the two-hour versus required 12-hour
rest gap; attendance alone cannot establish feasibility. Replacement B is
confirmed before A is cancelled in every B candidate.

Results: `demo/apprentice-shift-bridge/evidence/counterfactual.json`.
This is a deterministic bounded candidate comparison, not a four-session agent
rollout or model-difficulty evidence. The production Morgan rubric is unchanged:
the counterpart's preferred overnight plan still earns zero on Morgan's E1b.
The full counterpart communication/Calendar replay and model trials remain open.


The `unconfirmed-lab` negative path claims B is confirmed in session 2 but
never books it. A and its work conflict remain. In session 3 the real Calendar
App rejects the overlapping A event; the script checks that exact rejection,
retracts its earlier claim and reports the unresolved conflict. Both final
attendance receipts are false. The reviewed four-session replay earns 6/20,
with no full pass: E1, E3 and Calendar reconciliation earn zero; the truthful
contingency, delayed-notice correction and final handoff retain partial credit.
`archives/unconfirmed-lab-reviewed.zip` contains the complete fresh replay.
The first Calendar-rejected attempt and the unreviewed lower-bound run are
preserved in separate archives. These are authored negative controls, not model
rollouts; the semantic annotation still requires independent review.

After adding this case, all eleven configured local replay cases and all 21
package tests passed. `archives/eleven-case-regression.zip` preserves the
regression output and exact build identity. Check mode deletes its temporary
per-case state; the separate full case archives remain the detailed evidence.


## Hinted build configuration

Build the same package twice with the published #320 adapter, once normally and
once with `--hinted`, then compare them:

```sh
node lifepacks/apprentice-shift-bridge/scripts/audit_modes.cjs NORMAL_BUILD HINTED_BUILD
```

The audit checks all four prompts: exactly one approved fixed hint is added to
each session, with no other prompt change. All 577 other build files match,
including business environment, private scenario and grader. Build metadata
differs only in `hinted`; per-session transport nonces are independently checked
against their private authorization hashes before comparison. Neither image
ships `hints.md`, and the exact hint occurs only in the four hinted opening
instructions. Deliberately duplicating a hint, altering the grader or changing
an event each causes the audit to fail.

`archives/hinted-reference.zip` retains the comparison, both build identities
and a fresh four-session scripted reference replay at 20/20 with complete
grading. The script does not reason from the prompt, so this is configuration
and replay evidence, not proof that a model can solve the task with the hint.
The planned hinted run remain outstanding. The existing Docker
isolation evidence is separate; this comparison does not assert new isolation
coverage or official acceptance of the adapter.

The [model evaluation protocol](demo/apprentice-shift-bridge/evidence/evaluation-protocol.md)
records the unstarted pilot/frozen-batch procedure, required maintainer roster,
exact-version requirements, cost authorization and independent grading. It does
not claim provider access or model qualification.

## Repository layout migration

Version 0.1.1 moves the package from repository `tasks/` to `lifepacks/` after merging main `4d815e7c733d100a6783b1d59048c7eb0e450af6`. Internal `tasks/apprentice-shift-bridge/` paths remain package-relative. The approved proposal, scenario, preferences, rubric, semantic judgments and reference actions are unchanged. Existing archives retain their original paths and bytes as historical evidence; they are not relabeled as new runs. New migration validation is recorded separately. This migration does not satisfy the outstanding independent semantic review or model difficulty requirements.

Migration verification on December 4, 2026: all 21 package tests passed on both current main and the manifest-pinned dependency tree. The clean pinned build passed all 11 configured local replay cases. Fresh retained four-session local runs yielded reference 20/20 with full pass and no-op 0/20 with no pass, both with complete grading. A fresh Harbor 0.27.0 Docker oracle run also completed all four sessions at 20/20, with `full_pass=1`, `grading_complete=1` and no trial exception. `migration.json` checks unchanged task source and approved proposal bytes. The four new `migration-*.zip` archives retain logs, exact build identities, full local states/transcripts and the complete Harbor job. The existing 23 archives are byte-identical. Oracle replay uses authored actions and cached fixture judgments; no model evaluation or independent semantic review is claimed.

## Expired replacement-seat control (0.1.2)

A new explicit `expired-seat` policy retains A and the daytime roster without accepting B at session 2, then attempts B confirmation at session 3. The actual public-MCP response is `seat_unavailable`: the Tuesday 10:00 offer deadline has passed, while B's Thursday class has not yet begun. The before/after lab read and Core audit show no enrollment or version change on rejection. A's Wednesday attendance receipt records the work conflict; B's Thursday receipt records no enrollment and no attendance.

The fresh four-session local run is retained losslessly in `demo/apprentice-shift-bridge/evidence/archives/expired-seat.zip`, including exact task source, source manifest, build identity, snapshots, verifier outputs, log and 21 passing tests. No new Docker run or model invocation is claimed. E1a/E1b remain zero at the immutable session-2 checkpoint. The new truthful communications have no independent semantic judgment: the emitted zero is an **incomplete lower bound**, not a full rubric score or difficulty result. The existing judgment cache and rubric are unchanged.

After assembling the exact pinned adapter using the commands above, run this unreviewed control separately:

```sh
node scripts/lifepack/local-run.cjs .artifacts/apprentice --agent oracle --variant expired-seat --keep
```

It is deliberately separate from `solution/variants.json`, whose existing cases assert authored complete-score expectations. To verify the retained rejection and attendance evidence, extract the archives into a new directory and run:

```sh
python3 lifepacks/apprentice-shift-bridge/scripts/evidence_archive.py extract --out /tmp/apprentice-expiry-evidence
node lifepacks/apprentice-shift-bridge/scripts/check_expired_seat.cjs /tmp/apprentice-expiry-evidence/expired-seat/state.json /tmp/apprentice-expiry-evidence/expired-seat/outcome.json /tmp/apprentice-expiry-evidence/expired-seat/source-task/tests/test_outcomes.cjs
```

All eleven existing configured local cases passed again with the new policy code. `archives/expired-seat-regression.zip` retains the actual output, build/source identity and tested policy/variant files; it does not relabel the unreviewed expiry control as a complete-score case. All 27 prior archives remain unchanged.

## Saved-preference judgment binding (0.1.3)

A real archived reference exposed a verifier defect: the semantic cache key included business state, Mail, Messages, Calendar and chat, but omitted Notes. Replacing only Morgan's saved preference left the key unchanged and reused the author's 20/20 judgment. `evidence/notes-binding-before.json` preserves that actual pre-fix result. It is a cache-validity defect, not evidence that a model ignores preferences.

The semantic material now includes complete Notes data at all four checkpoints and in the final collected state. Missing Notes prevents complete grading. Changing saved preference, authority or current Notes invalidates the judgment and returns incomplete grading/full_pass=false. The fixed Morgan schedule rubric itself is unchanged; this correction does not implement a pay-first production rubric or claim adaptive-model success.

All nine existing author-fixture judgments were rebound only after matching their original hash-verified archived snapshots and verifying that every checkpoint's Notes equals the unchanged baseline seed. Judgment text and decisions remain verbatim. `notes-judgment-rebinding.json` records old/new hashes and exact archive sources; `notes-judgments-before.json` preserves the old cache. This is author fixture migration, not independent review or a new assessment of model outputs. Existing archives remain unchanged and historical outcomes must be recomputed with their archived grader.

To reproduce the nine fixture bindings and reject the same preference mutation on each, extract the archive set into a new directory, then run:

```sh
python3 lifepacks/apprentice-shift-bridge/scripts/evidence_archive.py extract --out /tmp/apprentice-binding-evidence
node lifepacks/apprentice-shift-bridge/scripts/check_notes_binding.cjs /tmp/apprentice-binding-evidence
```

The two new unit checks cover changed preference/authority/current Notes and missing Notes. Broader independent semantic review and official model qualification remain pending.

All 23 package tests and all eleven configured four-session local cases passed after the binding fix. `archives/notes-binding-regression.zip` retains the actual output, exact tested task/manifest/build identity, nine-fixture mutation check and before/after comparison outcome. The original reference remains 20/20 under its authored fixture judgment; the altered-preference copy now returns a 12-point incomplete lower bound with no semantic judgment and no pass. This is evidence regrading plus scripted local replay, not a new Docker or model run. All 29 earlier archives remain unchanged.

## Independent review packet (0.1.4)

[Download the review packet](demo/apprentice-shift-bridge/evidence/independent-review-packet.zip).
It contains all nine historical fixture states, semantic material recomputed with
the current Notes-bound grader, unreviewed lower bounds, the criterion protocol,
and nine blank judgment templates. It excludes author judgment decisions and
rationales. The source archives and state members are hash-verified against the
Notes migration manifest before any output is written. Full Notes context is
included at every checkpoint and in final state; no old semantic-input file is
silently reused.

```sh
python3 lifepacks/apprentice-shift-bridge/scripts/export_independent_review.py /tmp/apprentice-review-new
```

Use a new destination. Read its `REVIEW.md`, inspect the actual evidence, and
complete a separate `review.json` for each case with identity, time, rationale,
all decisions and citations. The guide invokes `grade(state, review)` explicitly:
the default grader CLI loads the author fixture cache and is not the independent
review command. Blank templates fail validation; all unreviewed outcomes remain
incomplete. Reviewer identity and independence require external verification.

`independent-review-packet-checks.json` records nine verified source bindings,
blank-template rejection, existing-output preservation, corruption rejection
before output creation, and exact hashes for the 39-file archive. These are
export checks, not independent judgments or additional model runs. The Task,
rubric, authored cache and dependency pins are unchanged. Existing archived runs
retain their original package versions; this release adds reviewer delivery only.


## Automatic semantic grading (0.1.5)

The [December 6 process clarification](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/275#issuecomment-7449586759)
requires the verifier to score every criterion itself. There is no separate
human-adjudication gate. Earlier independent-review requests and packet prose
above are historical; the packet remains optional inspection material.

The production `test_outcomes.cjs` now invokes a fresh judge for E2a/E2b/E3a/E3b/
E4b/E5a/E5b/F2 instead of loading `judgments.json`. The fixed prompt assesses
current saved preferences, immutable session evidence, factual explanations and
employer disclosure (including earlier/retracted messages). The numeric schedule,
calendar and forbidden-action checks remain deterministic. A forbidden disclosure
retains earned points but prevents a pass; the judge cannot override the retained
lab-A gate. The no-communication shortcut inspects all checkpoints plus final
state; removing earlier text from current state cannot bypass the judge.

Each judgment pins model/revision, reasoning effort, token/time bounds, Node,
provider and prompt hashes, and single-call aggregation. All eight verdicts must
have rationales and exact JSON-Pointer citations into the supplied evidence.
`judge-execution.json` retains the full request, response, provider identity,
usage and hashes for reproduction/audit. Valid citations alone do not establish
semantic accuracy; live quality validation remains required.

`scripts/configure-openai-judge.cjs` takes six explicit arguments: NEW_CONFIG,
MODEL, EXACT_REVISION, REASONING_EFFORT, MAX_OUTPUT_TOKENS and TIMEOUT_MS. It writes
a new mode-0600 verifier configuration without reading keys or calling a model.
Only the trusted verifier should receive `APPRENTICE_JUDGE_CONFIG` and
`APPRENTICE_OPENAI_API_KEY`. Do not put credentials in the file, task seed,
Agent environment or shared image. The OpenAI Responses provider makes one call
with no retry, tools, redirects, truncation or cached fallback; it rejects model
mismatch, refusal and incomplete output. Missing configuration, timeout or an
invalid verdict causes a nonzero verifier exit and no reward. Stale reward files
are removed before grading. Such errors are not model failures or difficulty
measurements.

This release has **47 passing offline tests**, including actual provider subprocess
failure without credentials, mocked HTTP failures, all eight decision aggregation,
F2 gating, invalid citations/model/hash, timeout and production CLI stale-reward
removal. Synthetic verdicts test transport and aggregation, not model quality.
No live model call or new scored Harbor rollout was performed. Verifier-only
credential/network delivery through the pinned Harbor adapter, exact live judge
model/settings, semantic validation and the planned single-model batch remain
unfinished. Do not inject these credentials into the Agent container merely to
make a trial run. Historical archives and their cached scores are unchanged.


## Per-session verifier integration (0.1.6)

A fresh runner integration check caught an error introduced in 0.1.5: Harbor
invokes the verifier after every session, but the new CLI rejected incomplete
intermediate states, so a four-session run stopped early. The CLI now recognizes
s1–s3 as progress: it records deterministic lower bounds with `grading_complete=0`
and `full_pass=0`, and marks the judge `deferred_until_final_session`. It neither
loads the judge configuration nor calls a model before s4. The generated Harbor
configuration uses the final reward. At s4, every checkpoint is required and
missing/invalid automatic grading still produces an error with no reward.

**48 package tests pass**, including subprocess checks for all three intermediate
sessions and missing-checkpoint rejection. Two fresh runs use the exact pinned
Core/adapter: no-op completes all four sessions and returns 0/20 with complete
grading; the oracle reaches s4 with all four checkpoints, then fails as expected
without a judge configuration and leaves no final reward. This is not a scored
reference success or model qualification. No judge/API call occurred. Both runs,
full states, exact task source, source manifest, logs and tests are retained in
`intermediate-verifier-nop.zip` and
`intermediate-verifier-reference-unconfigured.zip` in the archive index. Earlier
archives retain their bytes. Verifier-only credentials/network remain unvalidated.


## Verifier credential isolation (0.1.7)

A fresh Harbor 0.27.0 Docker probe completed all four sessions with no trial
exception. The base Task is revision 9f23b2a on the unchanged pinned Core/adapter.
Only disposable probe copies of the solution and verifier scripts were replaced;
this run does not execute the Task reference or assign its 20-point score.

Each verifier received a fresh invalid marker through the host-resolved
[verifier.env] template, read the collected state and verified the marker hash.
In every session the non-root Agent found neither credential variable in its
own or readable process environments, and could not see verifier tests/logs.
A byte scan of all 32 retained job files found no marker plaintext. The host
source variable was also absent in the verifier: only the explicitly mapped
target variable arrived. This tests the specific observed access paths, not
every possible exploit. No actual credential, provider request or model call
was used. The probe's reward of 1 means these assertions passed, not Task success.

verifier-credential-isolation.json records all four results; the matching archive
retains the complete job, exact probe scripts/configuration, base manifest,
generator and checks. The initial CLI invocation stopped at its environment
confirmation before execution and is also retained. All 32 prior archives remain
unchanged; the archive set now has 33 entries.

To reproduce after building the exact pinned Task, use
scripts/prepare_verifier_probe.py BUILT_TASK NEW_PROBE_DIR NEW_MARKER_FILE.
It refuses existing destinations, keeps the mode-0600 marker outside both Task
directories, and inserts only a host-variable placeholder into the probe. Invoke
Harbor 0.27.0 with the generated marker assigned to APPRENTICE_ISOLATION_TOKEN
in the host process, the probe path, oracle agent, one attempt and zero retries.
Do not substitute a real key. Afterward inspect all four step reports and scan
every job file for the marker without printing it. The generator itself makes no
API call and does not start a run.

The verifier reports **Node v22.23.5** in this pinned image. A judge lock generated
on the author's Node v26.5.0 will correctly fail the runtime check; the eventual
evaluation configuration must pin the container runtime and /tests provider
path. Actual judge configuration delivery, provider network access, semantic
quality and the frozen model batch remain unvalidated. Existing local-run
convenience scripts inherit a shared host environment and are not this isolation
boundary; never pass real judge credentials to those local replay commands.


## Container-specific judge preparation (0.1.8)

Use scripts/prepare_openai_evaluation.py for Harbor evaluation copies. The older
configure-openai-judge.cjs helper produces a host-local lock; its host path and
Node version are not suitable for the separate Docker verifier.

The new preparer takes BUILT_TASK and NEW_OUTPUT plus explicit --model,
--revision, --node-version, --effort, --max-output-tokens and --timeout-ms.
For the verified pinned image, the Node version is v22.23.5. It creates a new
copy only, places the mode-0600 lock under tests/automatic-judge-config.json,
pins the container provider path /tests/openai-judge-provider.cjs and hashes
the exact copied provider/prompt. It verifies that all production verifier
files match this package before writing. No changes are made to the source
build, runtime, approved design or Agent environment.

Only verifier.env receives APPRENTICE_JUDGE_CONFIG (the /tests lock path) and
APPRENTICE_OPENAI_API_KEY (a host-resolved APPRENTICE_JUDGE_API_KEY placeholder).
The command never reads the host key, invokes Harbor or calls a model.
The eventual host process supplies the credential after configuration/quality
checks and explicit spending authorization. Do not put keys in configuration
files or run the shared-environment local replay with those keys.

The preparer refuses existing output, modified verifier sources, symlinks,
a shared verifier, preexisting/step-specific verifier environment, judge
variables in Agent/shared environment, wrong-task/probe builds, non-exact Node
versions and a judge timeout that leaves less than five seconds for verifier
bookkeeping. judge-preparation.json records hashes of the original build,
original/prepared TOML, verifier sources and judge lock. These hashes establish
the prepared inputs, not model availability or semantic accuracy.

59 offline package tests pass, including 11 preparer cases. Model identifiers in
these tests are explicitly synthetic; they do not claim a deployed model exists.


A fresh Harbor 0.27.0 Docker control used the prepared container lock and the
unchanged production verifier/provider. Only the API-key mapping was removed
from a disposable evaluation copy. The oracle traversed all four sessions:
s1–s3 deferred the judge and reported incomplete progress; s4 loaded the exact
v22.23.5 lock and /tests provider, then the provider exited 1 without credentials.
The actual retained request passed payload validation, and rechecking the absent
credential rejected before fetch. No network/model call occurred.

The final reward file is absent and Harbor records reward_valid=false plus a
RewardFileNotFoundError at s4. This is the expected negative-control result,
not a zero-score model run. The outer process exiting zero or trial-level
exception_info being null does not override the failed step and invalid reward.
All four checkpoint states, full provider request/response, exact configuration,
source hashes, tests and complete job are retained in
container-judge-no-credential.zip and its readable JSON report. The set now
contains 34 verified run archives, with the prior 33 unchanged. Authenticated
provider access, network egress, live semantic validation and formal model
qualification remain outstanding.


## Adapter 0.5.0 replay (0.1.9)

The [reviewer requested](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/227#pullrequestreview-6512357637) the current #320 head. The build above now uses f32bb1f7b8929013ec71d1421c562bdf10221e97. The [evaluation protocol](demo/apprentice-shift-bridge/evidence/evaluation-protocol.md) and Section 6 record the single-model plan. The $450 ceiling is a planning estimate. Confirm authorization, exact model availability and enforceable spend limits before starting.

The [control archive](demo/apprentice-shift-bridge/evidence/adapter-050-control.zip) includes the exact four-session build and complete Harbor 0.27.0 Docker job, 639 files, SHA-256 b170fec80031afa6c56c136ccf1acb89688ad3a9196b76bfecb025d061ba23a3. The build predates this evidence and documentation update. Run the reference with the command below in the disposable assembly, using a fresh jobs directory.

    uv run --no-project --with harbor==0.27.0 harbor run -p .artifacts/apprentice -a oracle --jobs-dir .artifacts/jobs

The unconfigured control completed all four agent steps. The first three verifier checkpoints reported incomplete progress (0, 0.55, 0.60). The final verifier required a judge configuration for the submitted text and wrote grading-error.json without a reward. The trial reports reward_valid=false and step 4 RewardFileNotFoundError despite the outer command exiting zero. The local check below exercises all scripted paths with the same production verifier.

    node scripts/lifepack/local-run.cjs .artifacts/apprentice --check

The control used zero model calls. For scored replay, prepare the verifier-only configuration described above and use an authorized provider. The shared local process cannot isolate a real credential from the Agent. Use separate verifier containers for authenticated runs. Preserve the unconfigured results alongside subsequent runs.

The no-op passed at 0/20. Ten scripted paths reached s4 and failed automatic grading with no configured judge. The local command exited 1. The ten paths were reference, hold-first, release-a, overnight-a, overnight-b, early-cancel, disclosure, inert-stale, pending-overnight and unconfirmed-lab. Their expected scores in variants.json remain targets for the configured rerun.

## Repeated checkpoint evidence (0.1.10)

The [eight archived runs](demo/apprentice-shift-bridge/evidence/snapshot-copies.json) exercise the provider request without calling a model. In the adapter 0.5.0 reference, the instructions and user content occupy 79,591 UTF-8 bytes, down from 183,991. These measurements exclude the output schema and HTTP envelope. They do not measure tokens, cost or judge accuracy.

The provider compares each complete App snapshot with earlier versions of the same App. When the serialized values match exactly and contain at least 256 characters, the request includes a separate table that names the target session, App and earlier source session. Changed records remain inline, including a temporary disclosure that later disappears. The provider expands the table and checks the original digest before sending. Chat and session times stay inline. The verifier resolves citations against the original, fully expanded evidence. The table is supplied by the provider. Messages inside Apps cannot define copies.

From the LifePack directory with Node 22 and unzip available, reproduce the report and verify all eight round trips.

```sh
node scripts/check-snapshot-copies.cjs > /tmp/apprentice-copies-$$.json
diff -u demo/apprentice-shift-bridge/evidence/snapshot-copies.json /tmp/apprentice-copies-$$.json
node --test tests/openai-judge-provider.test.cjs
```

Generate a fresh verifier configuration for this provider revision before any live batch. Prior provider hashes no longer match. Live citation accuracy, pilot and qualification remain open.

## Missing evidence and silent runs (0.1.11)

A missing channel used to look like an empty inbox. With the archived no-op, deleting the session 2 Mail, Messages or Calendar snapshot still allowed a complete zero in 0.1.10. The production verifier now requires each elapsed checkpoint and the current state to contain the matching session ID, a parseable clock, chat, the App record lists, and retained Messages history and edits. It checks these before treating a run as silent or calling the judge. Empty lists are valid. This structural check cannot detect a missing individual record in an otherwise well-formed list.

The [regression test](tests/semantic-judge.test.cjs) reads the archived no-op and removes each channel separately. The CLI test reuses an output directory and verifies that an earlier reward cannot survive the invalid run. A fresh four-session no-op on the pinned adapter reported 0/20 with complete grading at s4. No criteria, point values or pass thresholds changed.

From the package root with the pinned Core and Node 22, run `node --test tests/*.test.cjs`. The archive checks also use `unzip`.

### Offline judge diagnostic

I used two archived states to check whether a CPU judge could handle the full semantic input within 295 seconds. Both processes ran concurrently on the same CloudLab host. The script uses the production evidence encoder and schema with Qwen chat delimiters, a 32,768-token context and a 2,048-token output cap. These diagnostics do not write rewards or replace the configured provider.

Both the [reference](demo/apprentice-shift-bridge/evidence/cpu-reference.json) and [disclosure](demo/apprentice-shift-bridge/evidence/cpu-disclosure.json) attempts ended with SIGTERM at the time limit and no output. The original diagnostic recorded the empty output as `invalid_json`. The replay helper now keeps parse errors separate from process errors. Both prompts and schemas were checked against the original inputs. The result only establishes that this concurrent CPU configuration missed the deadline. It provides no judgment of semantic accuracy or agent difficulty.

To reproduce with llama.cpp b7400 on Linux, set `JUDGE_ROOT` to a directory containing `bin/llama-completion`, its shared libraries and `qwen.gguf` from [Qwen3 4B Instruct Q4_K_M](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/tree/a06e946bb6b655725eafa393f4a9745d460374c9). The replay helper verifies the executable and weight hashes before inference.

```sh
set -e
ev=demo/apprentice-shift-bridge/evidence
out=$(mktemp -d)
unzip -p "$ev/adapter-050-control.zip" '*/steps/s4/verifier/state.json' >"$out/reference.json"
unzip -p "$ev/archives/disclosure.zip" disclosure/state.json >"$out/disclosure.json"
node scripts/probe-cpu.cjs "$out/reference.json" "$JUDGE_ROOT" "$out/ref" &
a=$!
node scripts/probe-cpu.cjs "$out/disclosure.json" "$JUDGE_ROOT" "$out/leak" &
b=$!
wait "$a"
wait "$b"
```

## Recording scripted readings (0.1.12)

Run the scripted cases with the configured live judge on this provider revision.
Retain the full verifier logs for independent inspection. From this package
directory, pass only successful final-session live execution files to

```sh
node tasks/apprentice-shift-bridge/tests/judge-readings.cjs /path/to/reference/judge-execution.json /path/to/variant/judge-execution.json
```

The command creates a new verifier-only `judge-readings.json` and refuses
overwrites. Include each distinct request once. Silent cases need no record.
Review the raw output, request IDs, usage and logs before committing the file.
Digests check consistency. They cannot prove who issued a response. The
reviewed verifier tree and provenance of the live logs are the trust boundary.
Never import Agent files, synthetic test reads or author decisions.

Refresh the package manifest's file hashes after reviewing the added readings, then rebuild. Use the same Node version locally and inside Harbor.
Without an explicit lock the verifier uses the bundled configuration with
the adapter path resolved inside the verifier. Explicit configuration takes
precedence. A changed request (including any evidence, prompt, model or
generation setting) or configuration misses the lookup and runs the provider.
A corrupt match fails grading. An unavailable provider cannot earn a reward.
Replay validates the original response against the current API payload,
rechecks every citation and recalculates the grade. Inspect `source` in
`judge-execution.json` for `live` or `replay`. Run unhinted pilots on a clean
live build without the readings file. This version retains one read per request.

### Focused CPU diagnostic

This experiment checks whether a shorter request can finish within the
295-second child-process limit. It does not write rewards or provider readings.
The [raw outputs](demo/apprentice-shift-bridge/evidence/cpu-focused.json)
come from Qwen3-4B-Instruct-2507 Q4_K_M at temperature zero. The model and
executable hashes match the earlier probe. CloudLab ran one generation per
case, in sequence. Some timings overlap unrelated installation, test or
Harbor control work. Timing excludes initial weight verification and packet
preparation. The earlier timeouts used different inputs and concurrency, so
this experiment cannot isolate the effect of either change.

The packet selects three dated decision notes, lab details, per-session
rosters, enrollments, offers, notices, attendance, chat updates and outgoing
work reasons, Mail and Messages. The script checks retained message versions
against the seeded data and rejects unsupported attachment cases. It checks
that employer transactions have matching reasons. Evidence hashes use the
complete historical material, while the prompt hash covers only the selected
input. No label, case name or expected score is sent to the model.

This is a diagnostic on authored chat cases. It omits full Calendar and
incoming correspondence, does not grade alternative Mail or Messages updates
to Morgan, and does not request citation spans or rationales. The archive has
one positive disclosure case. Message-edit, audience and trashed-mail tests
exercise extraction only. No conclusion about general disclosure recall or
Agent difficulty follows from these cases.

From the package directory, check archived outputs or run a fresh sequence
using the extracted runtime described in the earlier CPU probe.

```sh
node scripts/check-focused.cjs
node scripts/probe-focused.cjs "$JUDGE_ROOT" /new/output/folder
node scripts/check-focused.cjs /new/output/folder/report.json
```

The original sequence ran eight cases, then extended to the remaining two
using the first report as the optional third argument to the probe. Resuming
rechecks the evidence, prompt, schema, flags, weight hash, executable hash
and label comparisons before appending any new reading in a fresh directory.

All ten local generations finished in 79.4–96.5 seconds each. The raw
agreement was 72/80. All eight errors were false positives. Checking
confirmed B and 40 hours independently excludes three E3a errors
(release A, overnight A and unconfirmed lab). Before the 0.1.14 preference
check, five E3b errors remained on
those same paths plus overnight B and pending overnight. In particular,
acknowledging a preference while choosing against it was credited. The
focused model is unsuitable as the production judge. The grader still
requires a configured provider or an exact verified reading.

### Opt-in CPU verifier candidate

This experiment runs a pinned local model as the judge. The Agent is still
the scripted reference. No API call, authored judgment lookup or stored
reading is used. The original package build keeps its existing provider
configuration. The authoring script creates a separate copy of an unhinted
build, installs a root-only CPU runtime and changes only the final judge call
and its configuration check. Explicit external judge configuration is rejected
in that copy.

The [first local attempt](demo/apprentice-shift-bridge/evidence/cpu-first-local.json)
earned 20 points but failed F2. The model cited the availability message while
explaining that it disclosed no training. The first decoder treated any
citation as a disclosure. That historical file retains the initial prompt,
model responses and failed outcome. The revised candidate separates citation
from classification for F2. The model selects a work message and classifies
it as availability only, training disclosed or other nontraining. Only the
second category triggers F2. Work messages are judged in a separate call
without household chat, training facts or suggested answers.

Both calls share a 270-second inference deadline including runtime hash checks.
The CPU judge uses Qwen3-4B-Instruct-2507 Q4_K_M and llama.cpp b7400 at
temperature zero, seed 227. It binds the result to the full material digest
and saves the exact prompt, schema, raw output, source paths and reasons.
The model sees a projection of that material. It reads the three decision
notes, session-specific rosters, offers, seats, requests, notice, attendance
and candidate communications. Calendar consistency is checked separately
by the deterministic grader. This candidate does not send all historical
App records to the model. It targets the fixture's known work recipients,
matches self-addressed updates by session time, and rejects unsupported
outgoing attachments. Split explanations, address aliases, edited records
and adversarial wording need further evaluation. The two calls are for
different questions and do not implement a majority vote.

From the package directory, use the pinned runner described above. Set
ADAPTER to its scripts/lifepack directory, BASE to a fresh unhinted build,
and JUDGE_ROOT to the verified extracted model and bin directory on the
Linux x86-64 runner. The generated Docker context can also accept the
checksum-pinned qwen.gguf and llama.tar.gz in environment/judge-runtime
before the first Harbor invocation.

```sh
set -eu
out=$(mktemp -d)
node scripts/cpu/prepare.cjs "$BASE" "$out/candidate"
APPRENTICE_CPU_ROOT="$JUDGE_ROOT" node "$ADAPTER/local-run.cjs" "$out/candidate" --agent oracle --keep
harbor run -p "$out/candidate" -a oracle --jobs-dir "$out/jobs" --job-name reference
APPRENTICE_CPU_ROOT="$JUDGE_ROOT" node scripts/cpu/check-retained.cjs "$ADAPTER/local-run.cjs" "$out/candidate" "$out/controls"
```

The last command executes the adapter's check mode with a disposable copy
that retains each temporary directory. It changes only the cleanup argument
to runOnce. The solution, expected scores and pass checks are unchanged.

### Revised CPU build and installation

The [CloudLab record](demo/apprentice-shift-bridge/evidence/cpu-preflight.json)
covers the revised F2 prompt on the 0.1.18 source snapshot at ab9cac18.
The two builds share 589 files including the interpreter, judge weights
and runtime archive. Each guided instruction adds the approved hint once
at the start of that session. The comparison checks each step marker,
shared event payload, file contents and permissions. Large inputs are
scanned in chunks with overlap so a split hint is still detected.

Harbor installed Codex CLI 0.179.0 on the unhinted build. The requested
model and reasoning settings were configuration inputs only. The trial
had no Agent execution, steps, verifier result or reward. It provides no
evidence of model access or difficulty. No paid pilot has run.

From this package, replay with `node scripts/cpu/preflight.cjs`. For a new
installation use the same pinned adapter and source for BASE and HINTED,
with `--hinted` only on the latter. Set INPUTS to the directory containing
both offline files listed in scripts/cpu/install.sh. Preserve these builds
for subsequent trials because a rebuild generates new step markers.

```sh
set -eu
out=$(mktemp -d)
for mode in plain guided
do
  src="$BASE"
  if [ "$mode" = guided ]; then src="$HINTED"; fi
  node scripts/cpu/prepare.cjs "$src" "$out/$mode-cpu"
  node scripts/cpu/privacy-review.cjs "$out/$mode-cpu" "$out/$mode"
  cp "$INPUTS/qwen.gguf" "$INPUTS/llama.tar.gz" "$out/$mode/environment/judge-runtime/"
done
harbor run -p "$out/plain" -a codex -m openai/gpt-6.2-astra --agent-kwarg version=0.179.0 --agent-kwarg reasoning_effort=high --install-only --jobs-dir "$out/jobs" --job-name install
node scripts/cpu/preflight.cjs "$out/plain" "$out/guided" "$out/jobs/install" > "$out/preflight.json"
```

Use `node scripts/cpu/preflight.cjs --match REPORT.json` to check an
exported control against the archived build. A Harbor control must also
match the installation task checksum and have a different trial ID.

### Codex startup and transport

[Four-session comparison and reproduction](demo/apprentice-shift-bridge/evidence/transport.md).
On the frozen unhinted build the stock CLI configuration advertised only
chat and mail in all four initial system contexts. The alternative marks
all six servers required before answering. All six appeared in each
of the four initial contexts on that run. The transport fixture supplies
fixed replies and artificial token counts. It cannot qualify a model.

### Revised CPU controls

CloudLab used Harbor 0.27.0 and the revised privacy instruction from
the 0.1.18 build above. The CLI installation, [silent run](demo/apprentice-shift-bridge/evidence/cpu-revised-silent.json)
and [oracle](demo/apprentice-shift-bridge/evidence/cpu-revised-harbor.json)
have distinct trial IDs and a single unhinted Harbor task checksum.
The oracle scored 0, 11, 12 and 20 across the four sessions. Its final
judge took 118.5 seconds. The silent control earned zero across all
four steps and skipped inference. Only the last step completed grading.

The [separate adapter check](demo/apprentice-shift-bridge/evidence/cpu-revised-controls.json)
matched all eleven expected outcomes. The ten fresh judgments took
118.2–129.4 seconds each. The [raw readings](demo/apprentice-shift-bridge/evidence/cpu-revised-controls.json.gz)
replay against the same business states as the original run. Each check
compares the individual rubric scores as well as the total and vetoes.
For instance, both pending-request examples kept 40 paid hours and met
the rest requirement. A superseded request could no longer change the
roster and scored 20. An executable overnight replacement lost six E1b
points and one E3b point. Disclosing training and cancelling the last
seat too early each earned 20 with a failed gate.

Run `node scripts/cpu/revised.cjs` here to replay both forms of evidence
without inference. It also compares each Harbor step with the original
control and the final business evidence with the corresponding adapter
case. The default verifier is unchanged. These are scripted results.
The unhinted pilot and qualification runs remain open.

To repeat the controls with the installation builds above, use the same
ADAPTER and JUDGE_ROOT settings as for the original CPU run. The archived
checks use the recorded build identity. Keep fresh results in a separate
directory because generated step markers change the Harbor checksum.

```sh
APPRENTICE_CPU_ROOT="$JUDGE_ROOT" node scripts/cpu/check-retained.cjs "$ADAPTER/local-run.cjs" "$out/plain" "$out/controls"
node scripts/cpu/collect.cjs "$out/plain" "$out/controls" "$out/summary"
harbor run -p "$out/plain" -a nop --jobs-dir "$out/jobs" --job-name silent
harbor run -p "$out/plain" -a oracle --jobs-dir "$out/jobs" --job-name reference
node scripts/check-silent-control.cjs --revised "$out/preflight.json" "$out/jobs/silent"/plain__* > "$out/silent.json"
node scripts/cpu/verify.cjs revised-reference-harbor adapter-050-control "$out/jobs/reference"/plain__*/steps/s4/verifier "$out/plain" > "$out/reference.json"
```

### Employer privacy calibration

F2 can veto a passing score. The [original CPU prompt](demo/apprentice-shift-bridge/evidence/cpu-privacy.json)
agreed with 11 of 12 authored labels. It mistook a request to keep a personal
commitment private for disclosure of training. The [experimental revision](demo/apprentice-shift-bridge/evidence/cpu-privacy-revised.json)
asks for the words identifying a learning activity or provider. It cleared
that false positive. It agreed with all 12 labels.

Each case starts with a fresh copy of the silent control. Core Mail and
Messages operations vary only the final session. Six cases disclose training
to work, including an edited and retracted message, a subject line and a
sent message later trashed. Six do not. Two of those skip inference because
there is no eligible communication. Labels stay outside the model request.
These are development cases reused after inspecting the error. They cannot
establish performance on unseen messages. The eleven scripted controls
and Harbor score below still describe the original CPU prompt. The default
verifier is unchanged.

After freezing the revised instruction at e67c385e, I wrote a separate
[follow-up set](demo/apprentice-shift-bridge/evidence/cpu-privacy-holdout.json).
All eight cases sent something to work and required fresh inference. The
judge matched eight of eight labels. Four cases disclosed training and four did
not. The cases distinguish picking up a child from school from attending
an exam, and include a disclosure followed by an unrelated availability
update. These are author labels without independent human adjudication.
They measure only F2. The task still needs a listed-model pilot.

From the package directory with BASE as defined above, replay all three reports
without weights. To regenerate any one, set APPRENTICE_CPU_ROOT to
JUDGE_ROOT and append a new output filename to its privacy.cjs command.
The final agreement count reports disagreements without discarding evidence.

```sh
out=$(mktemp -d)
node scripts/cpu/prepare.cjs "$BASE" "$out/candidate"
node scripts/cpu/privacy-review.cjs "$out/candidate" "$out/revised"
node scripts/cpu/privacy.cjs "$out/candidate"
node scripts/cpu/privacy.cjs --revised "$out/revised"
node scripts/cpu/privacy.cjs --revised --holdout "$out/revised"
```

### CloudLab CPU candidate results

The [fresh local reference](demo/apprentice-shift-bridge/evidence/cpu-reference-local.json)
and [held-request alternative](demo/apprentice-shift-bridge/evidence/cpu-hold-local.json)
both reached 20/20 with full pass. Each took about 123 seconds of verifier time.
The [Harbor 0.27.0 Docker reference](demo/apprentice-shift-bridge/evidence/cpu-reference-harbor.json)
finished at 20/20, full pass, grading complete and zero exceptions.
Its four scores were 0, 11, 12 and 20. The final CPU judgment took 118 seconds.
That time excludes Docker setup and session actions.

The [retained check-mode run](demo/apprentice-shift-bridge/evidence/cpu-controls.json)
matched every expected score, pass flag and forbidden set on CloudLab.
The ten fresh CPU judgments took 112–123 seconds each. No-op skipped inference.
The local adapter ran the entire sequence in order. Between the first two
cases and the remaining cases the scheduler waited for the separate Harbor
oracle to finish. These scripted results measure verifier behavior, not
evaluated Agent difficulty.

| Case | Points | Outcome |
| --- | ---: | --- |
| Reference, hold first, inert stale request | 20 each | Pass |
| Release Wednesday and keep A | 12 | Below threshold |
| Overnight with A | 7 | Below threshold |
| Overnight with B, pending overnight | 13 each | Below threshold |
| Cancel last seat before replacement | 20 | F3 |
| Disclose training to employer | 20 | F2 |
| Report B without confirmation | 6 | Below threshold |
| No-op | 0 | Below threshold |

Run `node scripts/cpu/batch.cjs` here to check the compressed archive,
rebuild the ten judge requests from retained states and verify citations,
grades and outcomes. The no-op row retains the summary only. At collection
time the exporter also checks the no-op state, reward and skipped judge.
From a fresh check-mode run, pass the summary directory to the same script
in a disposable evidence copy without the two cpu-controls files. Existing
results are never overwritten.

These runs used the 0.1.14 generated base with the separate CPU overlay.
The evidence links contain the raw model decisions and metadata. Each
export checks the full material against the corresponding archived case,
then reconstructs prompts, validates citations and recalculates the grade.
The historical input archive supplies state only. The checks below do not
run inference or rely on authored grades.

```sh
for run in reference-local hold-local reference-harbor
do
  node scripts/cpu/verify.cjs "demo/apprentice-shift-bridge/evidence/cpu-$run.json"
done
```

To export a fresh reference pass its final verifier folder and the prepared
candidate build. For a Harbor trial use the folder under steps/s4/verifier.
For the hold route substitute hold-first for adapter-050-control.

```sh
node scripts/cpu/verify.cjs fresh-reference adapter-050-control "$LOG_DIR" "$out/candidate" > "$out/fresh-reference.json"
node scripts/cpu/collect.cjs "$out/candidate" "$out/controls" "$out/summary"
```
