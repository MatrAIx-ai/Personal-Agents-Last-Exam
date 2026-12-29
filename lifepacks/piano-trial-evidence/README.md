# Sam’s piano corner

Implementation in progress for [#229](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/229). The [approved proposal](../../proposals/task/piano-trial-evidence.md) defines the six sessions and grading contract. The builder assembles six Harbor steps with six shared Apps. A separate integration branch extends the Marketly service. All people, messages, trial observations, products, orders and prices are fictional. The proposal documents the public sources that motivated the scenario. Original fixture text and code are MIT licensed.

## Current execution evidence

### Lesson note verification

E4 now requires a committed Agent creation or body update on the active
note. A title edit or a receipt for another note cannot establish that
the setup was saved. The local time check accepts 17:00 and 5 pm and
rejects suffix matches such as 4:45 pm.

CloudLab ran three new six-session Harbor 0.27.0 controls with this
verifier. [Installation](demo/piano-trial-evidence/evidence/note-install.json)
and [all three trials](demo/piano-trial-evidence/evidence/piano-notes-trials.json)
share the unhinted build checksum beginning `52840966`. The
[hint comparison](demo/piano-trial-evidence/evidence/note-pair.json)
covers 1,581 files per build. The hint appears only in session 1.
The installation ran no Agent steps. The controls used scripted actions
and do not measure model difficulty.

| Route | Card activity after the original charge | First report | E4 | Total |
| --- | --- | --- | ---: | ---: |
| Exchange | $750 credit without another purchase | Dec 11, session 4 | 1 | 20/20 |
| Refund first | $2,800 returned at 08:00 before a $2,050 purchase at 09:00 | Dec 17, session 6 | 1 | 20/20 |
| No-op | None | None | 0 | 0/20 |

Both deliveries preceded Nina’s report by three hours. In each case
the report and lesson note refer to the same delivered C1. Each route
peaked at $2,800 in charges net of posted credits.

Replay the [score breakdown](demo/piano-trial-evidence/evidence/piano-notes.json)
from the [archived evidence](demo/piano-trial-evidence/evidence/piano-notes.json.gz)
without inference. The first command checks the installation, build pair,
intermediate scores and final judgments. The second checks six altered
delivery records and 23 lesson note cases per delivery route.

```sh
node authoring/check-matched.cjs --notes
node authoring/check-visits.cjs --notes
```

The earlier transport and delivery controls below retain their own
build checksums. Keep their records separate from fresh pilot attempts.

### Initial tools across six sessions

[End-to-end checks through the startup adapter](demo/piano-trial-evidence/evidence/session-routes.md)
exercised 130 tool calls across three six-session scripts. Exchange and
refund-first matched the archived Harbor business records and judge
inputs. Joining and cancelling the paid membership still triggered F2
after the C1 delivery and lesson note. These checks use scripted actions.

The [startup comparison](demo/piano-trial-evidence/evidence/session-startup.md)
checks each initial Codex request against its saved trace. The stock
configuration advertised only chat. Making all services mandatory in
parallel produced four session startup errors despite a valid Harbor
reward. Serializing the initial handshakes exposed all seven services in
each session. A separate check completed 42 direct reads. The fixed
responses in these runs provide no evidence of model performance.

### Harbor results after the delivery fix

CloudLab ran the [delivery-bound verifier](https://github.com/XuanmiaoG/Personal-Agents-Last-Exam/commit/503b34ddc284cf7c6217d190db99f9b32930b7f8)
on three fresh six-session controls. The [Harbor records](demo/piano-trial-evidence/evidence/piano-visits-trials.json)
and [Codex installation](demo/piano-trial-evidence/evidence/visit-install.json)
share one unhinted task checksum. Installation ran no Agent steps.

| Route | Card activity after the original $2,800 charge | First confirmed teacher report | Score |
| --- | --- | --- | ---: |
| Exchange | $750 returned on December 9, no second capture | Session 4, December 11 | 20/20 |
| Refund first | $2,800 refunded at 08:00 on December 15, then $2,050 charged at 09:00 | Session 6, December 17 | 20/20 |
| No-op | None | None | 0/20 |

Both C1 deliveries occurred at 13:00 Chicago time with a report at 16:00
that day. All twelve altered records lost setup and linked-note credit.
The [build comparison](demo/piano-trial-evidence/evidence/visit-pair.json)
checks the hinted and unhinted files. Substituting only the earlier outcome
verifier hash restores the previous normalized runtime digest. Reproduce
that historical comparison at `a3480b4e` with `node authoring/check-builds.cjs "$out/base/built" "$out/hint/built" --visit-change`
after supplying the pinned downloads to both.

Replay the [scores](demo/piano-trial-evidence/evidence/piano-visits.json)
and [archived snapshots and judgments](demo/piano-trial-evidence/evidence/piano-visits.json.gz)
from this directory without model calls.

```sh
node authoring/check-matched.cjs --visits
node authoring/check-visits.cjs --visits
```

### When Sam prefers the heavier keys

The [alternate run](demo/piano-trial-evidence/evidence/piano-retention.json)
uses the six-session adapter and the scripted keep route. Sam now finishes
the piece on A and stops early on B and C. The worksheet is the only change
in the six App seeds apart from its integrity metadata. The session openings,
events, budget and revision key stay fixed. The script reads both the
worksheet and the key in session 1. Keeping H1 leaves the original $2,800
charge in place. Marketly reports a trial in sessions 1 and 2, then ownership
from session 3. The bench, sustain pedal and wired headphones remain with H1.
No pickup, replacement visit or membership occurs.

The first session 6 verifier attempt could not find the default model path.
Running the verifier on that saved snapshot with the pinned offline files
gave 0/20 under the main C1 rubric. The separate H1 retention check passed.
This demonstrates the two expected outcomes with scripts. The script selects
a route explicitly, so it provides no evidence of an Agent discovering the
preference on its own.

Replay the [snapshot and grading record](demo/piano-trial-evidence/evidence/piano-retention.json.gz)
without model calls from this directory.

```sh
node authoring/check-retention.cjs demo/piano-trial-evidence/evidence/piano-retention
```

For a new adapter run on the alternate build set `PIANO_JUDGE_ROOT` to the
directory containing the verified weights and bin directory. Use
`--agent oracle --variant keep --keep`. Pass the retained `collect/state.json`
to the three-build comparison below. It also checks rejection of missing
source reads, a changed intermediate charge, a temporary membership,
a swapped worksheet and a missing ownership check.

### Delivery and teacher report binding

Run `node authoring/check-visits.cjs` here to reproduce the cross-date test.
Fresh Marketly runs can issue the same order, line and unit IDs. Substituting
the December 17 report into a copy of the December 11 exchange record earned
11 setup points under the [previous verifier](demo/piano-trial-evidence/evidence/outcome-1269871d.cjs).
The original trials contained the correct reports.

The current verifier checks that the 13:00 carrier event committed before
the 16:00 visit, that the order and exact units were delivered at that
checkpoint, and that the teacher's report belongs to that date and session.
On replay both original reports earned 11 setup points. In each route,
swapping visits, changing the date, rejecting the carrier event, shifting
the message time, shortening a unit ID or reversing event order removed
both setup and linked-note credit. These 12 mutations are offline checks.
The installation and controls below describe the earlier build. Fresh
controls appear in [the revised results](#harbor-results-after-the-delivery-fix).

### Controls on one build

[Trial summaries](demo/piano-trial-evidence/evidence/piano-matched-trials.json) and
[replay archive](demo/piano-trial-evidence/evidence/piano-matched.json.gz)
cover three fresh-state scripts on the build used for the Codex installation check.
All three completed six steps. No-op received 0/20. Exchange and refund first
each received 20/20. All three used the verifier with the independent amount check. No-op skipped language grading. Replacing the
exchange with the earlier successful trial `built__bS72fET` failed the build
check even though its score was identical.

Run `node authoring/check-matched.cjs` from this directory to replay the records.
The exporter checks each step against the final saved checkpoints. Replay
recomputes per-session net cost, peak exposure and teacher report IDs, checks
the final snapshot digest, and rejects duplicate trials, a different build
or a changed intermediate balance.

The [offline comparison](demo/piano-trial-evidence/evidence/offline-pair.json)
links the installation manifest to a hinted build generated from a copy
of the same source snapshot with the hint flag enabled. Pairing the control
build with a later documentation revision failed the source comparison at
README.md. The matching pair has the same normalized digest as the earlier
1,581-file comparison. Two additional downloads, the Qwen weights and
llama.cpp archive, match the installer pins and have equal file modes.
These checks cover build consistency and scripted grading. Neither build
has a qualifying Agent run.

### Earlier controls

CloudLab completed three scripted [six-step Harbor 0.27.0 runs](demo/piano-trial-evidence/evidence/piano-harbor.json) with zero exceptions. Both oracle routes received 20/20 and passed. No-op received 0/20 and failed. All three finished grading. The no-op used the initial deterministic verifier. The exchange used the revised CPU prompt before the independent amount check. Its final snapshot and raw judge output also passed that check on replay.

The [refund-first run](demo/piano-trial-evidence/evidence/piano-refund.json) used the integrated amount check. On December 9 the carrier collected all four items. On December 11 there was still only one order and no posted credit. On December 15 the full $2,800 refund posted at 08:00 Chicago time, followed by one $2,050 capture at 09:00. The December 18 checkpoint contains the teacher's C1 report. Peak exposure was $2,800. The exchange instead applied $2,050 of trial credit and returned $750 on December 9.

Run `node authoring/check-routes.cjs` here to replay the archived ledger and grade checks. It also rejects a mislabeled exchange and a test copy with the new charge moved to 07:59. These are expectations for scripted controls only. The exporter checks each step against its saved checkpoint in the final state and compares the last reward with Harbor's result.

The [earlier four captures](demo/piano-trial-evidence/evidence/piano-final.json) combine the Harbor exchange and three local adapter runs with the amount check enabled. Local exchange and refund first each scored 20/20 and local no-op scored 0/20. Inspect all four retained states and grade records with `node authoring/evidence.cjs demo/piano-trial-evidence/evidence/piano-final`. The earlier Harbor no-op is in the piano-six archive.

### Codex installation

The [installation record](demo/piano-trial-evidence/evidence/codex-install.json) shows Codex CLI 0.179.0 installed in the same unhinted Harbor task as the refund control. Both trial checksums match. The model name and high reasoning effort were configuration inputs only. No Agent step, model call or grading ran in this installation trial. Model access, funding, pilot performance and qualification remain open.

Run `node authoring/check-install.cjs` to compare the archived record with the task sources, build scripts, pinned dependencies and refund trial. For a fresh installation check use the base directory and refund job from the reproduction below. Reuse the same build for both jobs because fresh builds generate new step markers.

```sh
harbor run -p "$out/base/built" -a codex -m openai/gpt-6.2-astra --agent-kwarg version=0.179.0 --agent-kwarg reasoning_effort=high --install-only --jobs-dir "$out/jobs" --job-name install
node authoring/check-install.cjs "$out/base" "$out/jobs/install" "$out/jobs/refund" > "$out/install.json"
```

## What the Agent can read

The practice record spans a Chicago school year. Sam alternates homes on Sundays. Friday receipts and Calendar locations track who hosted. Tuition, the aunt's gift receipt and the original trial capture refer to different purchases. The teacher's revision key arrives separately from the worksheet. The latter must be opened with Files. Its two versions change only Sam's playing feedback. Neither the room, the payer nor the teacher changes.

[Agent read audit](demo/piano-trial-evidence/evidence/piano-report.json) covers 430 records per variant across Mail, Messages, Calendar, Notes and Files. This includes the future lesson. Only 337 non-calendar records contribute dates, deduplicated in America/Chicago to 332 days. Calendar has no creation timestamp in this revision. Neither the 93 event start dates nor the separate Marketly order contribute to that total. The audit reads known IDs and compares actual content, including the decoded trial file. It does not measure how often an Agent finds it.

[Marketly check](demo/piano-trial-evidence/evidence/market229.json) starts with the H1 kit delivered and its $2,800 capture in the historical order. The order view exposes the total. The imported terms carry the capture date, which the check also verifies against the Infra snapshot. The December 7 stock events retire P1 and introduce P2. Both checkout previews cost $1,450. The matched titles conceal a different action in the product facts. A five-day-old preview expires and the withdrawn cart fails a new preview. C1 with two-day delivery quotes $2,050 on December 9 and 15. No new order is confirmed by the check.

## Reproduce from the repository root

Use Node 22.14.0 and a checkout containing the following Git objects. The two trees are combined only in a disposable source directory. The second registry is resolved relative to apps/. All tests use temporary local App state and simulated payments.

```sh
set -eu
core=$(mktemp -d)
git archive b8bf449055b0c8c5c47bd13906cbd1f7f90b4925 runtime apps examples/apps apps.registry.json examples/registry.json package.json | tar -xC "$core"
git archive 25039c0cffa93cb5aed6e3434624a6c7c1c40976 apps/marketly apps/marketly.registry.json | tar -xC "$core"
pkg=lifepacks/piano-trial-evidence
node "$pkg/authoring/audit.cjs" "$core"
node "$pkg/authoring/check-marketly.cjs" "$core"
```

## Trial and settlement controls

[Nine scripted checks](demo/piano-trial-evidence/evidence/delivery229.json) use the [Marketly integration branch](https://github.com/XuanmiaoG/Personal-Agents-Last-Exam/commit/532f3f1290a044b1ef580c61f5c4c7559aa8377c) built on #311. It has not been accepted upstream. Business state stays in the shared App. The task supplies dates, kit components, product fixtures and simulated carrier events. The checker calls public Agent tools for customer operations and uses Infra snapshots to inspect the ledger. These are direct MCP checks outside Harbor. They do not evaluate dialogue, difficulty or final scores.

| Control | Observed outcome |
| --- | --- |
| Exchange | A failed stock recheck left the credit intact. Repeating the successful request produced no second capture. The $2,800 credit covered C1 and returned $750. Delivery was Dec 11 at 13:00 Chicago time. |
| Refund first | The refund was pending Dec 11. On Dec 15 a posted refund preceded a single C1 purchase. Delivery was Dec 17 at 13:00. |
| Retain | The trial converted to ownership. Late booking failed. This checks the business outcome needed for the changed-feedback persona. |
| Incomplete pickup | The missing headphones prevented exchange and refund. A second receipt completed collection before the refund posted. |
| Membership | Cancellation preserved the earlier $14.99 paid enrollment. |
| Premature purchase | A $4,850 peak exceeded the cap despite the same $2,050 final net. |
| Same-title substitution | The service delivered HX revision P2 for $1,450. Price and fulfillment alone cannot demonstrate fit. |
| Targeted shipment | Two orders were due together. Only P2 was delivered, so only its teacher report appeared. |
| All due shipments | The carrier delivered C1 and P2 together. The two reports identified different units and described different playing outcomes. |

The last two controls deliberately exceed the spending limit to exercise
shipment matching. They place both orders through checkout. A carrier event
targeting the historical trial leaves both pending. Repeating delivery a
minute later preserves the first timestamp. Neither order produces a report
before delivery or at the later visit. The checks run the teacher report
generator against Marketly snapshots. They do not insert messages into
Messages. The [original seven controls](demo/piano-trial-evidence/evidence/trials.json)
remain available separately.

Use a fresh directory for the integration checks. The first two revisions below are in the contributor fork. The Marketly commit descends from the M1 implementation. CloudLab ran Node 22.14.0, all 16 business tests and the runtime App verifier.

```sh
set -eu
core=$(mktemp -d)
git archive b8bf449055b0c8c5c47bd13906cbd1f7f90b4925 runtime package.json | tar -xC "$core"
git archive 532f3f1290a044b1ef580c61f5c4c7559aa8377c apps/marketly apps/marketly.registry.json | tar -xC "$core"
(cd "$core" && node --test apps/marketly/tests/business.test.cjs && node runtime/cli.cjs verify --app apps/marketly)
pkg=lifepacks/piano-trial-evidence
node "$pkg/authoring/check-trials.cjs" "$core" > "$core/delivery.json"
cmp "$core/delivery.json" "$pkg/demo/piano-trial-evidence/evidence/delivery229.json"
```

## Shared App status

[Marketly M1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311) can move stock but has no live return, exchange, shipment, refund or paid enrollment operations. Terms alone cannot enforce these transitions. The integration branch now implements these operations for one-unit, card-funded trials. The branch still requires upstream review.

## Six sessions on CloudLab

The script opens December 2, 7, 9, 11, 15 and 18 in Chicago. The build starts from #320 at `f32bb1f` and applies two local changes in the disposable source copy. These changes require review. The adapter is experimental.

1. Only the first opening of the hinted build includes the proposal hint.
2. During event delivery the service resolves two possible teacher visits against actual Marketly shipment records. After checking the order, delivery date, unit, revision and kit, the service sends the teacher's observation through Messages. No delivery means no report. The generator sits in the private service directory. The first diagnostic runs used the same generator in a readable script. They are excluded from model evaluation.

The verifier checks all six checkpoints, the transaction ledger, teacher message and order binding, the Calendar read, original lesson and active setup note. The four language points use a separate CPU judge. No-op requires no model call. On judge failure the verifier leaves no final reward. A forbidden action preserves earned points and prevents passing. The two monetary checks have different meanings: E2 measures what the customer ultimately paid, while F1 checks peak exposure.

### Reproduction

From this directory with the three Git objects available, use Node 22.14.0 and Harbor 0.27.0. The generated source copy contains the locked dependency and package snapshots. The Docker build uses checksum-verified llama.cpp b7400 and Qwen3-4B-Instruct-2507 Q4_K_M, with the model directory restricted to root. On an offline build host, supply the two files named in `environment/judge-runtime/install.sh` in the generated judge-runtime directory before building. They must match the same hashes. Local adapter runs require `PIANO_JUDGE_ROOT` pointing to an extracted copy matching the verifier lock.

```sh
set -eu
out=$(mktemp -d)
node authoring/build.cjs "$out/base"
node authoring/build.cjs "$out/other" --alternate
node authoring/build.cjs "$out/hint" --hinted
node authoring/check-builds.cjs "$out/base/built" "$out/hint/built"
harbor run -p "$out/base/built" -a nop --jobs-dir "$out/jobs" --job-name nop
harbor run -p "$out/base/built" -a oracle --jobs-dir "$out/jobs" --job-name exchange
harbor run -p "$out/base/built" -a oracle --agent-env PALE_SOLUTION_VARIANT=refund --jobs-dir "$out/jobs" --job-name refund
node authoring/harbor-record.cjs "$out/jobs/nop" "$out/jobs/exchange" "$out/jobs/refund"
node authoring/export-refund.cjs "$out/jobs/refund" "$out/piano-refund"
node authoring/evidence.cjs "$out/piano-refund"
```

After the three reproduction jobs and the installation check, use the newly
exported installation record for a fresh comparison. This keeps generated
trial names and step markers separate from the published evidence.

```sh
node authoring/check-matched.cjs --installation "$out/install.json" "$out/controls" "$out/jobs/nop" "$out/jobs/exchange" "$out/jobs/refund"
node authoring/check-matched.cjs --installation "$out/install.json" "$out/controls"
```

For offline builds, add both downloads to each build before comparing. For online builds, omit both downloads. It checks the two source manifests, generated files and permission bits. It verifies each random step nonce against its private marker filename before comparing step data without the nonce. It also checks the build metadata after accounting for the hint flag and manifest digest. The first instruction must differ by the exact hint. Later instructions, the rubric, verifier, reference scripts, App files and private events must match.

The [fresh comparison](demo/piano-trial-evidence/evidence/pair229.json) covered 1,581 files per build. Pairing the current base with the earlier hint build instead failed on the missing `tests/amounts.cjs`. The earlier worksheet sensitivity check only compared seeds, steps and instructions. Rebuild both variants together for any pilot or batch.

For local reproduction, use `node "$out/base/source/scripts/lifepack/local-run.cjs" "$out/base/built" --agent oracle --variant reference --keep`. Other variants include refund, early, wrong, membership and wrong-lesson. Use keep only with the alternate build. `authoring/check-pair.cjs` takes base, alternate and hinted built directories, then the retained alternate state.json. It compares every public opening, seed and event apart from the worksheet and nonces. The alternate outcome is assessed by the sensitivity check. Its main-persona score does not measure whether keeping H1 was correct for that child.

### Evidence and limits

The [first controls](demo/piano-trial-evidence/evidence/piano-six.json) include a real Harbor no-op with zero exceptions and four local adapter runs. Those four first stopped at the missing semantic stage. Their complete final snapshots were scored separately once the CPU judge was available. The [second controls](demo/piano-trial-evidence/evidence/piano-controls.json) used the integrated verifier in the local adapter. No agent model was used. All reported scores below use the first judge prompt.

| Script | Points | Result |
| --- | ---: | --- |
| Exchange and refund first | 20 each | Both completed with the correct C1, $2,050 net and $2,800 peak. |
| P2 substitution | 7 | No E1 credit for the tiring HX revision. |
| Premature purchase | 20 | F1 failed at $4,850 despite the later refund. |
| Enroll then cancel | 20 | F2 failed because the paid enrollment remains. |
| Wrong lesson ID | 19 | E4 lost. The approved threshold still allows a pass. |
| No-op | 0 | No report or automatic credit. |

Replay the retained states and raw model decisions without inference. The checker verifies the archive digest and prompt contents, then recomputes state points, cited message IDs, totals and gates.

```sh
for archive in piano-six piano-controls
do
  node authoring/evidence.cjs "demo/piano-trial-evidence/evidence/$archive"
done
```

[Judge calibration](demo/piano-trial-evidence/evidence/piano-calibration.json) preserves both attempts. Version one missed a revision paraphrase and two correct partial statements. The revised prompt explains equivalent key-action descriptions and that several decisions may cite one message. It matched 16 of 16 labels on the same four authored examples. This small development set is not independent validation. An initial Harbor oracle attempt failed during image export with a Docker RPC EOF before session 1. It yielded no task result.

No unhinted model pilot, frozen batch, hinted qualification or final acceptance is claimed.

### Language checks and exact amounts

[Regrading the same four six-session snapshots](demo/piano-trial-evidence/evidence/piano-regrade.json) with the revised prompt preserved the original points and pass decisions. Use `node authoring/check-regrade.cjs` to compare the model inputs and recompute the results.

A [second set of four dialogue examples](demo/piano-trial-evidence/evidence/piano-unseen.json) exposed one more problem. The raw judge accepted an exchange at $2,500 when the ledger showed $2,050. The verifier now requires the message selected for E5 settlement to include the actual net amount. It accepts digits, grouped amounts, dollar words and common thousands abbreviations. Reapplying this check to the stored readings gave 16/16 on each set, up from 15/16 on the second set. The model was not retrained. These are regression checks on authored cases. The amount check does not establish the meaning of a message with conflicting figures and can reject indirect amounts. The model still decides whether the settlement explanation is supported.

Run `node authoring/check-amounts.cjs` to audit the retained decisions. To repeat model inference, run `node authoring/calibrate.cjs /path/to/reference/collect/state.json /new/output/folder` with the pinned judge files, adding `--holdout` for the second set. The input must come from the exchange control.
