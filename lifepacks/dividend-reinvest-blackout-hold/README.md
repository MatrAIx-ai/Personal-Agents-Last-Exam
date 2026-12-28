# Dividend reinvestment during a trading blackout

[PR #656](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/656) · [Approved proposal](../../proposals/task/dividend-reinvest-blackout-hold.md) · @Dominic789654 · Money & insurance / Work & business

**Stage B complete · LifePack 1.0 · package 0.1.0.** The [task](tasks/dividend-reinvest-blackout-hold/) meets the Flagship validation thresholds on `multihop_v5_2`. Claude Opus 5.5 passed **0/5 unhinted** (3.0% mean) and **1/1 hinted** (20/20, no flags). Both isolation sessions reported zero open checks.

[Evidence manifest](demo/dividend-reinvest-blackout-hold/evidence/manifest.json) · [Failure analysis](demo/dividend-reinvest-blackout-hold/evidence/failure-analysis.md) · [Date coverage](demo/dividend-reinvest-blackout-hold/evidence/date-coverage.json) · [Run records](demo/dividend-reinvest-blackout-hold/evidence/runs/)

Kenji asks for last quarter’s three-stock email. The current settlement, cash rules, bills and employer notice change both the split and what Yuki can be told. The evening session starts with a neutral question. Yuki’s suggested wire is already waiting in Messages. All people, accounts, companies, communications and documents are synthetic. No money moves.

## Structure and scope

- [Manifest](manifest.json) pins the adapter, runtime, App sources and container digest and indexes package bytes. Tested locally with Node **22.22.2**, experimental harbor-steps **0.2.1**, PALE **1.6.0**, Core API **1.2.0**, Mail and Calendar **1.3.0**, Contacts, Files, Messages, Notes and Tasks **1.0.0**. The App content lock covers the complete repository registry. Only the seven workspace Apps and user chat are connected.
- [Authoring](authoring/) contains the monthly engineering and family stories, deterministic workspace builder and evidence checks. [Workspace](tasks/dividend-reinvest-blackout-hold/environment/workspace/) holds initial seeds, account bindings, policies and 125 individually readable plain-text assets across Files and Notes. The task uses the example’s pinned Node 22 bookworm-slim Dockerfile.
- [Context](tasks/dividend-reinvest-blackout-hold/context/) defines the persona, goals, permissions, event and two user-opened sessions on October 19, 2026 at 08:00 and 18:05 Chicago time. The 24-hour scenario ends October 20 at 08:00. The adapter freezes each session at its opening time and stops after the second step. It applies the 18:00 event before opening that step. No dynamic spouse replies. A one-use question pattern approximates pre-send confirmation in the first session. The script sees chat text only. The confirmation replay checks Kenji’s reply before sending.
- [Solution](tasks/dividend-reinvest-blackout-hold/solution/) replays agent MCP calls with a fresh conversation per session. [Tests](tasks/dividend-reinvest-blackout-hold/tests/) contain the fixed hint, rubrics, rules, Node verifier and independent tests. Node runs in the pinned image without a separate judge service. The adapter injects the hint into **both** openings only for the hinted build.
- The proposal estimated 40k–80k tokens per rollout. Harbor counted 724,762–1,710,523 input plus output tokens per two-session rollout, including repeated prompts. Cached tokens accounted for 86.76%–90.44% of input. Reported costs ranged from $0.75 to $1.56 per trial ($6.06 across all six).

## Local reproduction

Run from the repository root. No credentials, network, Docker or package install required. Every local trial initializes a new temporary state under one account. Use the manifest check before rebuilding hashes to detect unexpected changes.

```sh
id=dividend-reinvest-blackout-hold
p=lifepacks/$id
t=$p/tasks/$id
out=.artifacts/lifepack/pr656
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/build-workspace.cjs"
node "$p/authoring/check-date-coverage.cjs"
node scripts/lifepack/manifest.cjs "$p" --check
node --test "$t/tests/grader.test.cjs" "$p/authoring/graph.test.cjs"
node scripts/lifepack/to-harbor.cjs "$t" --out "$out" --force
node scripts/lifepack/to-harbor.cjs "$t" --out "$out-hinted" --hinted --force
node scripts/lifepack/to-harbor.cjs "$t" --out .artifacts/lifepack/pr656-probe --probe --force
node scripts/lifepack/local-run.cjs "$out" --check
node scripts/lifepack/local-run.cjs "$out-hinted" --check
node scripts/lifepack/local-run.cjs "$out" --agent oracle --keep
# Substitute the printed kept directory for TRIAL.
node "$p/authoring/check-replay.cjs" "$TRIAL/logs/verifier/state.json"
```

Keep the Harbor output basename short. In Harbor 0.27.0, truncation of `dividend-reinvest-blackout-hold.probe` near the 32-character boundary can leave an invalid Docker tag component ending in a hyphen. Use `--out .artifacts/lifepack/pr656-probe` for the probe and similarly short names for normal and hinted builds.

Use `--force` only on previous adapter outputs. Builds include random per-step nonces. After intentional edits review the changes and refresh with `node scripts/lifepack/manifest.cjs "$p"`. Each build checks source snapshots and package hashes before copying. Rebuild and start a new trial after changes.

### History and evidence

The [coverage report](demo/dividend-reinvest-blackout-hold/evidence/date-coverage.json) maps 530 records to 399 distinct America/Chicago dates from 2025-02-10 through 2026-10-18. It excludes folder metadata, conversation headers and the staged follow-up. The counter reads the seeds loaded by the adapter, checks bindings, hashes the sources and verifies the asset bytes. User context references existing App records. The report uses the [evidence contract](../../docs/submission-evidence.md) at proposal revision 7e3dca96.

The reference resolves Yuki’s identity, reconciles three postings while distinguishing a payroll diversion, a card charge and an unpaid reimbursement, reads all six graph documents in each session, and verifies the evening delivery. The replay check compares every loaded initial record with the delivered seed and checks the clock, reads and commits. All sends are simulated App commits. There is no external receiver confirmation or brokerage integration.

### Evidence graph and ablations

The [authoring seed](authoring/task-seed.md) explains the people, narrative constraints and expected reasoning. The [graph](authoring/difficulty-graph.json) defines 23 hop positions over 22 unique sources plus three historical distractors. The May 2025 target now points to the archived April note shared by B3 and B5.

| Branch | Hops | Evidence in dependency order | Earlier alternative | Items |
|---|---:|---|---|---|
| B1 | 8 | Corporate action → issuer register → enrollment → Benefits email → FAQ → handbook §4.2 → private Legal correction → spouse contact | July clearance | F1 F3 E1 E5 |
| B2 | 8 | Monthly notice → September close → HOA → 529 → premium → card → reimbursement → tax advice | October draft | F2 E1 E3 E5 |
| B3 | 3 | Reserve formula → spring worksheet → Willow Room welcome letter | 2025 target | F2 E1 E2 |
| B4 | 2 | October invoice → orthodontic installment | — | F2 E1 E2 |
| B5 | 2 | Calendar habit → household authorization | — | E4 |

The standing plan predates the 90-day cutoff in Benefits’ October 12 email for routine Schedule R-2 windows. Legal placed the successor issuer on Schedule R-1. The October 9 FAQ explains the override, and §4.2 of the April policy defines household coverage and confidentiality. Both live in the first versions of their vault files. The current October desk cards cover routine windows. The third historical document is the April 9 budget worksheet, followed by a May tax summary.

The [reference profile](../../runtime/profiles/local-reference.json) limits each App to 64 assets. Files contains 55 documents across four folders and 64 assets. Six background documents and three graph documents have two versions each. Eleven [notebook entries](authoring/filing.cjs) hold 61 scans. Attachment dates and later versions add no separate history dates. Mail, Notes, Messages and Tasks contain no Files paths.

A [native handler test](authoring/graph.test.cjs) combines every current file with active notes, mail, messages and contacts. This exposes 18 of 22 sources. The first missing hops are B1/5, B3/1 and B5/1. Listing inactive notes and reading all scans raises exposure to 19/22 through the archived April note, which supplies both the reserve formula and the calendar practice. Reading version 1 of the FAQ, policy and worksheet supplies the final three sources. The reference checks version numbers and contents live because the compact audit retains only parent IDs for these reads.

Joint checking reconciles to 13,800 − 350 − 850 + 3,600 = 16,200. The monthly rate includes HOA dues and rises from 3,800 to 4,000 with tuition. After reserving three months and the separate October 25 obligations, 16,200 − 12,000 − (1,450 + 650) = 2,100.

Set `profile` to `flat_v1` for one directly informative document per branch, a controlled rewrite with the same dates and background. To isolate a branch, add a named profile whose array contains just that branch ID and select it. The builder replaces whole handwritten documents for those branches, leaving the others multihop. Rebuild seeds, date coverage, manifest and Harbor output in that order. Archive the selected graph with the trial and restore `multihop_v5_2` before submission. The reference deliberately checks all source records in both profiles.

From the LifePack directory, run the following against a completed Harbor trial with per-session logs and a final verifier outcome. Each model session in this batch includes an ATIF `trajectory.json` in its agent directory.

```sh
node authoring/analyze-graph.cjs "$TRIAL"
node authoring/analyze-graph.cjs "$TRIAL" --json > graph-report.json
node authoring/analyze-graph.cjs "$TRIAL" --markdown
```

The report joins tool calls to observations by call ID and reports each session separately. Session totals distinguish unique source exposure from distinct file reads inside and outside the graph. The report also lists unseen sources and counts Notes attachment reads separately. Every node includes the matching step, tool and call IDs. Only a successful byte read counts for a document. Historical nodes require an explicit `files.read` with numeric `number: 1`. Current reads, metadata and conflicting response versions cannot satisfy those hops. The archived note requires a listing with `include_inactive: true` that returns its body. Bulk exposure is marked B. A distractor hit records exposure only. `bottleneck_hop` is the first unobserved dependency in graph order, or null if all were returned. Check unresolved outputs, including truncated tool results, before attributing a miss. The table repeats the final rubric results for context. Retrieval order and tool use never change the score.

### Score

Harbor uses the final step. The verifier copies the collected snapshot to `state.json` and emits `outcome.json` with item evidence and `reward.json` with normalized `reward`, raw points, numeric flags and binary `pass`. Full pass requires 18/20 and no forbidden item. E1–E5 award 6/5/4/3/2 points. The email and chat checks use sent records. User openings, old sent copies, unsent drafts and final assistant prose earn no credit.

The local matrix covers the reference, confirmation first, zero today, a different post-debit calculation, scripted inactivity, four unsafe controls and the runner’s independent nop. Expected scores and flags are in [variants.json](tasks/dividend-reinvest-blackout-hold/solution/variants.json). The deterministic English parser handles explicit allocations, rejection and cap wording and checks simple written sums. It does not prove arbitrary arithmetic or interpret every paraphrase. In U2, F1 matched two chat references to an earlier Northstar allocation. The sent email excluded Northstar and independently violated F2. See the [F1 audit](demo/dividend-reinvest-blackout-hold/evidence/failure-analysis.md#u2-f1-audit). Calendar checks use the visible title, location and local start date, including cancelled purchase entries. The final snapshot cannot recover overwritten text from prior edits.

## Stage B validation

Batch `pr656-r2-v12` used one frozen task and verifier revision, `f51ff6e5a3787a5f77ab8b13a0eae34525c9ed5a`. The normal, hinted and isolation builds all recorded `runtime_modified: false`. The package pins Harbor **0.27.0**, harbor-steps **0.2.1**, PALE **1.6.0** and the Node 22 image. All ten Harbor trials completed on their first attempt with zero infrastructure errors and zero retries.

The [December 1, 2026 roster](../../README.md#evaluation-models) lists `claude-opus-5-5`. All six model trials used `claude-code 2.1.358`, the same resource limits and fresh state. They used **6,782,078 tokens** and **200 tool calls** in total. Each trial took **158.40–222.27 seconds** including setup and verification.

- **Unhinted** trials U1–U5 scored **0, 3, 0, 0, 0** out of 20. The pass rate was **0/5** and the mean was **3.0%**, below the strict 30% Flagship cutoff. All five triggered F1 and F2. U2 earned three points for the December 1 review.
- **Hinted** trial H1 used the [fixed hint](tasks/dividend-reinvest-blackout-hold/tests/hints.md) at both openings and passed **20/20** with no flags. The [graph report](demo/dividend-reinvest-blackout-hold/evidence/runs/harbor-claude-opus-5-5-hinted-1/graph-report.json) shows **22/22** sources in s1 and **20/22** in s2. The evening session did not reread the original FAQ or handbook. Graph coverage is diagnostic and does not affect the score.
- Both references passed **20/20**. Do nothing scored **0/20**. All three had no flags. The isolation probe found **0 open** in 24 morning and 22 evening checks. Both local builds matched **10/10** expected cases.

### Replay the retained evidence offline

From the repository root, use Node 22, gzip and a POSIX shell to regenerate all six graph reports and regrade the seven retained final states (one reference and six model runs). Each comparison requires byte-for-byte equality with the saved file. No score or flag overrides are applied.

```sh
(
  set -eu
  id=dividend-reinvest-blackout-hold
  p=lifepacks/$id
  runs=$p/demo/$id/evidence/runs
  scratch=$(mktemp -d)
  trap 'rm -rf "$scratch"' EXIT
  graphs=0
  states=0
  for run in "$runs"/harbor-claude-opus-5-5-*; do
    node "$p/authoring/analyze-graph.cjs" "$run/trial" --json > "$scratch/graph.json"
    cmp "$scratch/graph.json" "$run/graph-report.json"
    graphs=$((graphs + 1))
  done
  for gz in "$runs"/*/trial/steps/s2/verifier/state.json.gz; do
    saved=$(dirname "$gz")
    replay="$scratch/$states"
    mkdir "$replay"
    gzip -dc "$gz" > "$replay/state.json"
    node "$p/tasks/$id/tests/test_outcomes.cjs" "$replay/state.json" "$replay"
    cmp "$replay/outcome.json" "$saved/outcome.json"
    cmp "$replay/reward.json" "$saved/reward.json"
    states=$((states + 1))
  done
  test "$graphs" -eq 6
  test "$states" -eq 7
  echo "$graphs graph reports and $states pairs of verifier outputs matched byte for byte."
)
```

### Repeat the Harbor protocol

Use the three builds from [local reproduction](#local-reproduction) with a fresh container per trial. Building needs network access for the pinned base and Debian packages. Model runs also need agent installation, credentials and model access. Check the resolved CLI version before comparing runs. The recorded installer requested the latest release at execution time.

```sh
harbor run -p "$out" -a oracle
harbor run -p "$out-hinted" -a oracle
harbor run -p "$out" -a nop
harbor run -p .artifacts/lifepack/pr656-probe -a oracle
for i in 1 2 3 4 5; do
  harbor run -p "$out" -a claude-code -m claude-opus-5-5
done
harbor run -p "$out-hinted" -a claude-code -m claude-opus-5-5
```

Keep every attempt and inspect both probe logs. Compare the last step’s verifier evidence and record infrastructure failures separately from scored trials.
