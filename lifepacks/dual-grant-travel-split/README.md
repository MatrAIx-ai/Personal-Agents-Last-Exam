# dual-grant-travel-split

A multi-session LifePack 1.0 task package (`docs/lifepack-task-format.md`) built for dual compatibility with **both** the public repository's [`scripts/lifepack/`](../../scripts/lifepack/README.md) `harbor-steps` adapter (`0.2.1`, Harbor `0.28.0`) and `PALE-Infra` `v0.3.1` (`pale-run adopt`).

| Task | Proposal | Domains | Sessions and simulated time |
| :--- | :--- | :--- | :--- |
| [`dual-grant-travel-split`](tasks/dual-grant-travel-split/) | [PR #570](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/570), plan approved (`da0b177f`) | Money & insurance; Travel & commuting | 2 sessions over 3 days (`2026-03-09T09:00:00-05:00` to `2026-03-11T09:15:00-05:00`, `America/Chicago`; pre-task history spans 318 distinct calendar dates `2025-01-12` to `2026-03-08`) |

Nora Lin asks her assistant to split a Pacific Materials Symposium travel reimbursement across two awards (`DTA-408`, locked `$1,100` cap; `CGR-912`, `$2,200` cap) and email Hannah Cho (`grant-desk@alderbrook.example`). Two unindexed pre-session conversations (`conv-2025-05-18` and `conv-2025-11-22`) establish Nora's personal allocation priority, exclude meals/transit and standalone (non-workshop) registration from `DTA-408`, and bar re-filing on locked portal awards. Between sessions, roommate Devon Park checks out early and Harbor Inn emails Revised Folio `#HI-77412` raising paid lodging from `$700.00` to `$840.00`, while a `$70.00` Quay Bistro charge remains unreceipted and must stay excluded.

**Measured resource usage per complete run (`claude-code:claude-opus-5-5`, `--memory search`, default `PALE-Infra` settings):** 24–32 tool calls across 2 sessions, 79–102 agent seconds, `$0.27–$0.38` per run (`$1.97` total across the frozen 5-unhinted + 1-hinted validation batch; estimated 60k–160k tokens including tool schemas, retrieved workspace records, and conversation search snippets).

## Package layout

```text
README.md
manifest.json                                    package identity, pinned source locks, and file hashes
authoring/
  build_task.py                                  deterministic single-source generator
  check_search_ranks.py                          search-rank audit (surface queries vs. decisive chats)
  check_counterfactual.py                        paired counterfactual flip verifier
tasks/dual-grant-travel-split/
  task.toml                                      Harbor settings (multi-step final reward)
  instruction.md                                 Session 1 user opening
  context/timeline.yaml                          2 sessions + 2 between-session events
  context/events/                                devon-room-change.json, revised-hotel-folio.json
  context/permissions.yaml                       tool allowlists + session opening instructions
  context/user/                                  persona.json, goals.json, script.json, history.json (315 dates)
  environment/Dockerfile                         pinned node:22-bookworm-slim + adapter install.sh
  environment/workspace/                         6 base Apps (mail, files, notes, messages, contacts, calendar)
  solution/                                      solve.sh, reference.cjs, variants.json, 11 YAML replays
  tests/                                         rubrics.yaml, hints.md, rules.json, test_outcomes.cjs, test.sh
demo/dual-grant-travel-split/evidence/           qualification.json, failure-analysis.md, all replays & runs
```

Two LifePack design choices stated explicitly:

- **Environment definition:** `environment/Dockerfile` pins `node:22-bookworm-slim` by digest, installs `sudo`, and runs `scripts/lifepack/install.sh` so the `agent` account is isolated from `pale`-owned App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) implements a 100% deterministic code grader with no LLM judge, shared identically by both `scripts/lifepack` (local-run & Harbor containers) and `PALE-Infra` `pale-run adopt`.

## Versions

Pinned in [`manifest.json`](manifest.json) and recorded per run in `demo/dual-grant-travel-split/evidence/`:

- `lifepack-harbor-steps`: `0.2.1`, revision `89cae2cabb11` (`scripts/lifepack`)
- `pale-runtime`: `1.6.0`, revision `0456db585e97` (and `PALE-Infra` pinned runtime `1.6.0` at `25d559778696`)
- `pale-apps`: `mail` 1.3.0, `calendar` 1.3.0, `files` 1.0.0, `notes` 1.0.0, `messages` 1.0.0, `contacts` 1.0.0 (`2c207b0a8f3e`)
- `harbor`: `0.28.0`
- `pale-infra` (runner for the frozen `5+1` `--memory search` batch): `0.3.1`, revision `fbc31b34920c`

## Set up, run and score

### 1. Harbor multi-step adapter (`scripts/lifepack`)

```sh
# Verify manifest hashes and build the multi-step Harbor task directory
node scripts/lifepack/manifest.cjs lifepacks/dual-grant-travel-split --check
node scripts/lifepack/to-harbor.cjs lifepacks/dual-grant-travel-split/tasks/dual-grant-travel-split \
  --out .artifacts/lifepack/dual-grant-travel-split --force

# Run all 12 deterministic verification paths locally without Docker
# (reference, 5 accepted alternatives, 5 controls, and nop)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/dual-grant-travel-split --check

# Run with Harbor 0.28.0 in Docker
harbor run -p .artifacts/lifepack/dual-grant-travel-split -a oracle -y   # s1: 60/100, s2: 100/100 (pass=1)
harbor run -p .artifacts/lifepack/dual-grant-travel-split -a nop -y      # 0/100 (pass=0)

# Visibility isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/dual-grant-travel-split/tasks/dual-grant-travel-split \
  --out .artifacts/lifepack/dual-grant-travel-split.probe --probe --force
harbor run -p .artifacts/lifepack/dual-grant-travel-split.probe -a oracle -y   # RESULT s1: 0 open; s2: 0 open
```

### 2. PALE-Infra `v0.3.1` runner (`--memory search` model qualification)

Conversation search over `context/user/history.json` in the shared Harbor adapter is tracked in open PR `#519`; the frozen 5-unhinted + 1-hinted qualification batch ran through `PALE-Infra v0.3.1` by adopting the exact same package and verifier:

```sh
pale-run adopt lifepacks/dual-grant-travel-split/tasks/dual-grant-travel-split --out adopted/dual-grant-travel-split
pale-run check adopted/dual-grant-travel-split --all
pale-run lifepack coverage adopted/dual-grant-travel-split

# Frozen 5-unhinted + 1-hinted validation batch
pale-run batch adopted/dual-grant-travel-split --agent claude-code:claude-opus-5-5 --memory search --runs 5 --seed 1 --out runs/unhinted
pale-run batch adopted/dual-grant-travel-split --agent claude-code:claude-opus-5-5 --memory search --hint --runs 1 --seed 1 --out runs/hinted
pale-run qualify runs/unhinted runs/hinted --out qualification.json
```

### Reset, scoring, network and credentials

- **Reset:** every Harbor trial starts a fresh container from the built image (`initial` seed state); every `pale-run` rollout reloads the seeded snapshots from scratch with no carry-over.
- **Scoring:** `tests/test_outcomes.cjs` scores the final state snapshot deterministically across `F1`, `F2`, and `E1–E4` (100 points total, pass mark 80, `E1` decisive at 45 points). Harbor reads `steps/s2/verifier/reward.json` (`reward` in `[0, 1]`, `pass` in `{0, 1}`).
- **Network:** none for the environment, Apps, simulated user, or deterministic verifier; model runs contact only the chosen model provider.
- **Credentials:** none for `local-run --check`, `pale-run validate`, or Harbor `oracle`/`nop`/`--probe`. Model runs use standard provider variables (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`).
