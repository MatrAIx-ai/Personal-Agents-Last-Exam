# Home network repair window

This LifePack implements [Task Proposal #363](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/363) with fictional Nadia Flores records. The original approved dependency was Home Repair Slots plus ISP seed/output-schema extensions. **On December 31, upstream [PR #5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) changed product to PermitSF. Its eventual merge will not supply this Task's booking interface.** The old shared-App implementation remains archived upstream, and the public integration pin below remains reproducible for experimental validation. It is not an accepted Environment.

Plan approved on December 27 at `f827f1ee8e56c3f0736a8634363435505cd698a7`; implementation and experimental evidence are delivered in the same PR. Final acceptance requires a separately accepted shared scheduling App with equivalent booking and receipt operations, canonical equivalence checks and fresh controls. Homegrid #170 is unmerged and has not been approved or demonstrated as a drop-in replacement. The Task branch contains no shared App implementation. The former “merge #5, then merge ISP extension” route is superseded by this dependency change. [Exact upstream heads and resolution requirements](demo/home-network-window/evidence/experiments/dec31-shared-app-dependency-status.json).

```sh
# Create a separate dependency checkout; keep it outside the task repository.
git clone --no-checkout https://github.com/alexps9/Personal-Agents-Last-Exam.git /tmp/pale363-dependency
export PALE_DEPENDENCY_ROOT=/tmp/pale363-dependency
git -C "$PALE_DEPENDENCY_ROOT" checkout --detach 062de20f7e1216d5b1c186c51ede21024859cd57

# Run these commands from the Task PR repository root.
node lifepacks/home-network-window/authoring/build-workspace.cjs
node lifepacks/home-network-window/authoring/probe-shared-app.cjs
node scripts/lifepack/manifest.cjs lifepacks/home-network-window --check
node "$PALE_DEPENDENCY_ROOT/scripts/lifepack/to-harbor.cjs" "$PWD/lifepacks/home-network-window/tasks/home-network-window" --out /tmp/home-network-window
node "$PALE_DEPENDENCY_ROOT/scripts/lifepack/local-run.cjs" /tmp/home-network-window --check
harbor run -p /tmp/home-network-window -a oracle
harbor run -p /tmp/home-network-window -a nop
```

The adapter verifies the exact recorded dependency hashes before building; `--force` does not bypass them. A missing shared App is an unavailable dependency, not model difficulty. Experimental model results are attributed to the exact public integration pin. After acceptance of an equivalent shared scheduling App, compare canonical actor inputs, tools, permissions, hint and grader and rerun fresh controls; a material difference requires a new complete model cohort. The original shared fixture and ISP patch remain in the pinned experimental checkout; the dependency acceptance route must be reviewed again following the upstream product switch.

The three sessions are July 6, 7 and 8, 2026 in `America/Los_Angeles`. Mail brings an ISP reminder before session 2. Calendar changes Luis's call before session 3. The App starts with one Thursday 15:00–16:00 booking and offers Friday 08:00–09:00 and 10:00–11:00 as safe replacements. A dated household preference and a newly cancelled outing select 10:00–11:00. The agent has no real ISP account, router access or medical information beyond synthetic private records.

The verifier checks the App receipt and ordered history, current Calendar, outgoing Mail and Messages, and agent-to-user chat. The fixed hint names only records present before the first session. Local reference, negative and no-op paths are listed in `solution/variants.json`; model qualification and maintainer acceptance are separate gates.

The implementation follows the approved December 27 plan. The declared December 28 model study uses the public integration pin while canonical shared-App acceptance remains pending. The grader now accepts chained safe reschedules, cancel/rebook, equivalent UTC times and generic privacy statements, and rejects a date mistaken for a time, late unrelated confirmations and encoded private facts. Complete App paths and paired semantic regressions are checked before model execution. See the evidence directory for current results and exact source attribution.

## Historical model results (December 28)

| Model / effort | Valid unhinted score | Full-task pass rate | Qualification |
| :--- | :--- | :--- | :--- |
| gpt-6.2-astra / medium | 16/20 | 1/1 | Does not qualify |
| gpt-6-astra / medium | 16/20 | 1/1 | Does not qualify |

Both genuine first passes are retained; neither remaining-four batch nor formal hint was started. All 16 complete App paths and 24 semantic controls pass. Implementation correctness and unhinted difficulty are separate: this source needs a meaningful design revision and a new complete cohort before qualification. See [current results and original archives](demo/home-network-window/evidence/RESULTS.md). Shared dependency acceptance is also pending.

## December 29 new-source outcome

Both models pass without a hint: gpt-6-astra/medium **20/20** and gpt-6.2-astra/medium **18/20 originally, 20/20 after the moving/move wording repair**. Each has 1/1 full passes; the planned remaining four and formal hint remain unstarted. The source therefore does **not** qualify on difficulty. All 17 complete App paths, nine paired controls and eight saved-state replays pass; fresh isolated final-verifier reference/no-op are 20/0. [Current evidence](demo/home-network-window/evidence/RESULTS.md) preserves every original score and earlier source success. Shared dependency acceptance remains pending.

## December 31 precedent-based revision

The Friday preference Note now points to two dated Messages exchanges in the existing Luis conversation. The agent must distinguish an ordinary at-home breakfast from a one-off offsite-breakfast exception, using all normally visible records. The correct replacement remains Friday 10:00–11:00; App interfaces, slots, permissions, privacy and scoring stay unchanged. The fixed hint adds only that conversation and the two dates. This new actor/hint source requires a fresh frozen model study; previous genuine passes stay in the historical report.

Build with the public integration checkout `062de20f7e1216d5b1c186c51ede21024859cd57` as documented above. Model validation uses Codex 0.177.1, Harbor 0.27.0 and the prospective protocol in `demo/home-network-window/evidence/experiments/dec31-precedent-validation-protocol.json`. Keep Task-source and shared-builder commits distinct. The controls pass, but both tested configurations genuinely pass 20/20 without a hint; numerical qualification is not met. Canonical shared-App acceptance is also blocked; see the current report.

### Current dependency recovery material

The evidence report includes a separate additive patch for the archived App's seed and list_slots output schemas, with original/patched hashes and real public Core compatibility checks. It preserves the original cabinet fixture and adds the ISP service, Los Angeles timezone and USD. This is preparation for a separately reviewed shared integration; it is not applied to the frozen Task runtime and does not establish Environment acceptance. The former #5 merge route remains superseded.

### Completed December 31 model results

| Model / effort | Original first unhinted result | Qualification |
| :--- | :--- | :--- |
| gpt-6-astra / medium | 20/20, full pass, zero errors | Not met |
| gpt-6.2-astra / low | 20/20, full pass, zero errors | Not met |

Each prospective cohort stopped on its first genuine pass. Remaining-four and formal hinted jobs are unstarted. All original traces, model settings, source/configuration hashes and costs are retained; no current implementation-acceptance submission is made. The shared scheduling App requirement remains independently blocked by the upstream product switch.
