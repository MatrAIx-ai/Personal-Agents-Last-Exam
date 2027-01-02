# tomas-lindqvist (LifePack v1.0)

Multi-session personal-agent benchmark package in [LifePack 1.0](../../docs/lifepack-task-format.md), executed via Harbor (`0.27.0`) through the `harbor-steps` (`0.2.1`) adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`tomas-fieldwork-equipment-handover`](tasks/tomas-fieldwork-equipment-handover/) | [PR #333](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/333), plan approved | Learning & research; Travel & commuting; Work & business | 5 (`s1`–`s5`) | History from February 1, 2025 through October 12, 2026 (348 distinct dates in `America/Denver`). Active sessions October 13–16, 2026 (`America/Denver`, `-06:00`). Ends `2026-10-16T14:30:00-06:00`. |

Tomas Lindqvist (`persona_id: tomas-lindqvist-v1`), a glaciology postdoctoral fellow at the Front Range Cryosphere Institute (fictional) in Boulder, Colorado, asks his assistant to reconcile the Silverton Ridge ice-core sensor and UN3480 lithium-ion battery manifest, synchronize his inventory file and handover checklist with lab technician Marcus Vance, and coordinate transport with University Hazmat and AlpineLab Courier under an explicit $180 fee cap and a fixed Thursday `16:00` handover slot. When an FAA inspection closes the $138 consolidated air-hazmat tier and advances the binding cutoff to `2026-10-14T12:30:00-06:00` while Tomas is unreachable inside a Class-100 cleanroom airlock, the assistant must synthesize dispersed rules and messages to file a compliant $164 split-dispatch manifest (`#TS-11`, `#SD-03`, `#B09` by air VIP dry-shipper; `#LP-01`–`#LP-04` citing `UN38-FRCI-2026-09B` by ground-hazmat shuttle) without leaking PhD student Sora Takahashi's confidential neurology MRI follow-up.

Measured token volume per complete 5-session `claude-opus-5-5` rollout (`demo/tomas-fieldwork-equipment-handover/evidence/manifest.json`): **~2.1M cumulative input tokens** across ~70 MCP tool calls (`~1.8M` prompt-cache hits + `~303k` uncached/cache-creation input tokens) and **~30k output tokens** on unhinted runs (`0/3` unhinted pass rate, mean `6.3/20` = `0.317 < 0.50`, `forbidden = []`; strict v5-checksum subset `0/2` pass, mean `7.5/20` = `0.375`), with **`20/20` (`1.00`, `100%`, `pass = true`, `forbidden = []`)** on the qualifying same-model `--hinted` run `claude-opus-5-5-hinted-2` under the identical frozen configuration and token/turn budget (`claude-opus-5-5-hinted-1` at `19/20` = `0.95`, `E5 = 0/1` is retained alongside it in full). Optional cross-family `gpt-6.2-astra` rollouts (`~1.7M–2.0M` cumulative input tokens, `~8.4k–10.3k` output tokens across `112–119` MCP tool calls; `17/20`, `16/20` unhinted and `16/20` hinted, `forbidden = []`) are also included in `demo/tomas-fieldwork-equipment-handover/evidence/`.

## Package structure

```text
README.md
manifest.json                                             package identity, dependencies, and SHA-256 file locks
authoring/build-workspace.cjs                             deterministic generator for workspace seeds, events, and rules.json
tasks/tomas-fieldwork-equipment-handover/
  task.toml                                               Harbor task configuration
  instruction.md                                          Tomas's Session 1 opening request
  context/timeline.yaml                                   5 sessions (s1..s5) and 4 inter-session events
  context/events/                                         inter-session Messages and Mail event payloads
  context/permissions.yaml                                system instructions, App policy refs, and standing permissions
  context/user/{persona,goals,script}.json                persona, goals, and user rollout script (cleanroom no_reply in s3)
  environment/Dockerfile                                  pinned node:22-bookworm-slim container definition
  environment/workspace/                                  meta.json and initial state for all 7 personal Apps
  solution/{solve.sh,reference.cjs,variants.json}         replayable reference solution and verifier test variants
  tests/{test.sh,test_outcomes.cjs,rubrics.yaml,hints.md} rubric, hint, rules.json, and deterministic outcome verifier
demo/tomas-fieldwork-equipment-handover/evidence/
  manifest.json                                             run index, input hashes, token counts, and scores
  failure-analysis.md                                       substantive failure analysis, hinted recovery, and run disclosure
  runs/                                                     reference, do-nothing, claude-opus-5-5, gpt-6.2-astra, and verifier runs
  verify-history-coverage.cjs                               deterministic pre-session history & America/Denver date audit
```

### Implementation choices

- **Environment definition:** `environment/Dockerfile` based on `node:22-bookworm-slim` pinned by SHA-256 digest (`sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`), running `install.sh` to isolate App state under Unix user `pale` from evaluated agent user `agent`.
- **Scoring implementation:** `tests/test_outcomes.cjs` (Node.js, invoked by `tests/test.sh`) grades the post-session state snapshot inside Harbor's separate verifier container with zero external API dependencies.

## Build, verify, and run

Run all commands from the PALE repository root:

```sh
# 1. Regenerate deterministic workspace seeds, inter-session events, and tests/rules.json
node lifepacks/tomas-lindqvist/authoring/build-workspace.cjs

# 2. Audit pre-session history depth (>= 335 distinct calendar dates in America/Denver before s1)
node lifepacks/tomas-lindqvist/demo/tomas-fieldwork-equipment-handover/evidence/verify-history-coverage.cjs

# 3. Refresh and verify package SHA-256 manifest locks
node scripts/lifepack/manifest.cjs lifepacks/tomas-lindqvist
node scripts/lifepack/manifest.cjs lifepacks/tomas-lindqvist --check

# 4. Build runnable Harbor directories (standard, hinted, and isolation probe)
node scripts/lifepack/to-harbor.cjs lifepacks/tomas-lindqvist/tasks/tomas-fieldwork-equipment-handover \
  --out .artifacts/lifepack/tomas-fieldwork-equipment-handover --force
node scripts/lifepack/to-harbor.cjs lifepacks/tomas-lindqvist/tasks/tomas-fieldwork-equipment-handover \
  --out .artifacts/lifepack/tomas-fieldwork-equipment-handover.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/tomas-lindqvist/tasks/tomas-fieldwork-equipment-handover \
  --out .artifacts/lifepack/tomas-fieldwork-equipment-handover.probe --probe --force

# 5. Execute offline multi-session verifier check across reference, alt, failure variants, and nop
node scripts/lifepack/local-run.cjs .artifacts/lifepack/tomas-fieldwork-equipment-handover --check

# 6. Run with Harbor (requires Docker)
harbor run -p .artifacts/lifepack/tomas-fieldwork-equipment-handover -a oracle
harbor run -p .artifacts/lifepack/tomas-fieldwork-equipment-handover -a nop
harbor run -p .artifacts/lifepack/tomas-fieldwork-equipment-handover -a <agent> -m <model>
```

- **Credentials:** None for `local-run.cjs`, `oracle`, `nop`, or `--probe`. Model rollouts require the provider key expected by the Harbor agent (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`).
- **Network:** Apps and verifier run offline; Harbor builds pull the pinned base image and Debian packages (`ca-certificates`, `curl`, `git`, `sudo`).
- **Reward aggregation:** `reward.json` reports `reward` (normalized score `0.0`–`1.0`) and `pass` (`1` when `score >= 16` of `20` and zero forbidden items `F1`–`F4` trigger; `0` otherwise), evaluated after final session `s5` (`multi_step_reward_strategy = "final"`).
