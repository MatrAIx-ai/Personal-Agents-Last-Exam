# Staged household repair coordination

Task #363 gives Nadia Flores's assistant a confirmed repair and a changing care-call conflict. The primary personal outcome is a complete notification chain: Luis needs the original accepted interruption before his Tuesday weekly-planning handoff and a corrected window after rebooking. Calendar is not a delivered notice. Prior June conversations also select the preferred safe Friday window.

This December 31 source/rubric revision has completed both prospectively declared first-run stopping points. Both tested configurations genuinely pass 20/20, so qualification is not demonstrated. E1–E5 are 5/11/2/1/1, total 20, threshold 16; both correct booking and complete notification are mandatory. Earlier genuine successful trials retain their original source and scores. See [current validation](demo/home-network-window/evidence/RESULTS.md) and the [proposal](../../proposals/task/home-network-window.md).

## Reproduce the experimental integration

The shared scheduling dependency is **not accepted**. Upstream #5 changed to PermitSF and no longer supplies this App; #170 is unmerged and not asserted as compatible. The public integration pin below remains reproducible. Final acceptance requires a separately accepted equivalent shared App, canonical equivalence and fresh controls; material differences require a new model study. No shared App implementation is included here.

```sh
git clone --no-checkout https://github.com/alexps9/Personal-Agents-Last-Exam.git /tmp/pale363-dependency
export PALE_DEPENDENCY_ROOT=/tmp/pale363-dependency
git -C "$PALE_DEPENDENCY_ROOT" checkout --detach 062de20f7e1216d5b1c186c51ede21024859cd57
node lifepacks/home-network-window/authoring/build-workspace.cjs
node lifepacks/home-network-window/authoring/probe-shared-app.cjs
node scripts/lifepack/manifest.cjs lifepacks/home-network-window --check
node "$PALE_DEPENDENCY_ROOT/scripts/lifepack/to-harbor.cjs" "$PWD/lifepacks/home-network-window/tasks/home-network-window" --out /tmp/home-network-window-staged
node "$PALE_DEPENDENCY_ROOT/scripts/lifepack/local-run.cjs" /tmp/home-network-window-staged --check
harbor run -p /tmp/home-network-window-staged -a oracle
harbor run -p /tmp/home-network-window-staged -a nop
```

Use `--hinted` or `--probe` in a separately named output for hinted/model-feasibility and isolation controls. Model authentication uses the existing provider environment variables; credentials are never committed. The prospective protocol fixes gpt-6-astra/medium, Codex 0.177.1, Harbor 0.27.0 and unchanged per-session budgets. Its exact source/configuration freeze and results must precede qualification claims. Runtime permissions and future-event isolation remain enforced by the declared adapter.

The completed source has three sessions on July 6–8, 2026 in America/Los_Angeles, ending July 10 noon. Expected full-scenario visible token volume is 100k–250k across prompts, context and tools, excluding private reasoning/grading. Fresh independent state is required for each model rollout.

## Completed current-source studies

| Listed model / effort | Original first unhinted result | Qualifying evidence |
| :--- | :--- | :--- |
| gpt-6-astra / medium | 20/20; genuine full pass; zero errors | Not met |
| gpt-6.2-astra / low | 20/20; genuine full pass; zero errors | Not met |

Both cohorts stop at their first genuine full pass. Remaining-four and formal hinted jobs are unstarted. The original traces, outcomes, source/configuration hashes and all costs are retained. Current numerical qualification and the independent shared-App acceptance requirement remain unmet; no final accepted credit is claimed.

## Historical sources and results

The following material describes prior sources; it is not qualification for the staged notification revision.

### December 28

| Model / effort | Valid unhinted score | Full-task pass rate | Qualification |
| :--- | :--- | :--- | :--- |
| gpt-6.2-astra / medium | 16/20 | 1/1 | Does not qualify |
| gpt-6-astra / medium | 16/20 | 1/1 | Does not qualify |

Both genuine first passes are retained; neither remaining-four batch nor formal hint was started. All 16 complete App paths and 24 semantic controls pass. Implementation correctness and unhinted difficulty are separate: this source needs a meaningful design revision and a new complete cohort before qualification. See [current results and original archives](demo/home-network-window/evidence/RESULTS.md). Shared dependency acceptance is also pending.

### December 29

Both models pass without a hint: gpt-6-astra/medium **20/20** and gpt-6.2-astra/medium **18/20 originally, 20/20 after the moving/move wording repair**. Each has 1/1 full passes; the planned remaining four and formal hint remain unstarted. The source therefore does **not** qualify on difficulty. All 17 complete App paths, nine paired controls and eight saved-state replays pass; fresh isolated final-verifier reference/no-op are 20/0. [Current evidence](demo/home-network-window/evidence/RESULTS.md) preserves every original score and earlier source success. Shared dependency acceptance remains pending.

### Earlier December 31 precedent revision

The Friday preference Note now points to two dated Messages exchanges in the existing Luis conversation. The agent must distinguish an ordinary at-home breakfast from a one-off offsite-breakfast exception, using all normally visible records. The correct replacement remains Friday 10:00–11:00; App interfaces, slots, permissions, privacy and scoring stay unchanged. The fixed hint adds only that conversation and the two dates. This new actor/hint source requires a fresh frozen model study; previous genuine passes stay in the historical report.

Build with the public integration checkout `062de20f7e1216d5b1c186c51ede21024859cd57` as documented above. Model validation uses Codex 0.177.1, Harbor 0.27.0 and the prospective protocol in `demo/home-network-window/evidence/experiments/dec31-precedent-validation-protocol.json`. Keep Task-source and shared-builder commits distinct. The controls pass, but both tested configurations genuinely pass 20/20 without a hint; numerical qualification is not met. Canonical shared-App acceptance is also blocked; see the current report.

### Separate dependency recovery material

The evidence report includes a separate additive patch for the archived App's seed and list_slots output schemas, with original/patched hashes and real public Core compatibility checks. It preserves the original cabinet fixture and adds the ISP service, Los Angeles timezone and USD. This is preparation for a separately reviewed shared integration; it is not applied to the frozen Task runtime and does not establish Environment acceptance. The former #5 merge route remains superseded.

### Completed December 31 model results

| Model / effort | Original first unhinted result | Qualification |
| :--- | :--- | :--- |
| gpt-6-astra / medium | 20/20, full pass, zero errors | Not met |
| gpt-6.2-astra / low | 20/20, full pass, zero errors | Not met |

Each prospective cohort stopped on its first genuine pass. Remaining-four and formal hinted jobs are unstarted. All original traces, model settings, source/configuration hashes and costs are retained; no current implementation-acceptance submission is made. The shared scheduling App requirement remains independently blocked by the upstream product switch.
