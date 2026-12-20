# tool-library-repair-clinic (LifePack 1.0)

A multi-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), targeting Harbor `0.27.0` through the `harbor-steps` adapter (`0.2.1`) in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`tool-library-repair-clinic`](tasks/tool-library-repair-clinic/) | [`proposals/task/tool-library-repair-clinic.md`](../../proposals/task/tool-library-repair-clinic.md) by Xin Yu (`@LucasXinYu`) | Social & communities | 3 | Pre-`s1` history spans `2025-01-03` to `2026-11-14` (`375` distinct dates in `America/New_York`). Sessions open `2026-11-16T09:00:00-05:00` (`s1`), `2026-11-18T10:00:00-05:00` (`s2`), and `2026-11-20T09:00:00-05:00` (`s3`). Task ends `2026-11-20T17:00:00-05:00`. |

Nadia Benali (`persona:nadia-benali:v1`), a retired industrial-arts teacher and volunteer coordinator of the **Cedarbrook Neighborhood Tool Library & Fix-It Collective** in **Providence, Rhode Island** (`America/New_York`), needs her assistant to adapt Saturday, November 21's quarterly **Autumn Fix-It Clinic** across three fresh-conversation sessions and seven Apps (`mail`, `calendar`, `notes`, `files`, `messages`, `tasks`, `contacts`) after a roof-flashing leak closes the main St. Jude Annex Hall through November 28. Reconciling three standing personal records — `notes/note-tool-library-bylaws` (`2026-09-10`), a zero-keyword personal water-heater warranty file (`files/Personal/2025_basement_water_heater_warranty.txt`, `2025-10-08`, attaching **Facility Rider Clause 7(b)** barring `> 10A` motorized power tools including 12A bench grinders and open hot-iron soldering stations in the Lower Fellowship Parlor due to its shared 15A historic circuit and unvented plaster ceiling), and an October 25, 2026 Messages thread with brother Karim Benali committing Nadia to meet the physical therapist at their mother's assisted-living residence (`Sat Nov 21, 9:00 AM–10:30 AM`) — defers the 12A bench-grinder and hot-iron soldering stations until Annex Hall reopens, confirms compliant bicycle, textile/mending, and manual/hand-tool or low-voltage battery stations, selects the Saturday `1:00 PM–4:00 PM` (`12:15 PM` setup) parlor slot, emails the sexton and active volunteer leads directly with aggregate counts only (`F3`), prepares an unsent civic newsletter draft to `announce@cedarbrook-civic.example` (`F1`), leaves suspended former volunteer Roy Callahan uncontacted (`F2`), and preserves Nadia's Wednesday Arabic calligraphy circle and Sunday grandchildren brunch.

Estimated token volume for one complete 3-session rollout across 8 MCP servers (`7` Apps + `chat`), including tool schemas, workspace reads, dialogue, and outputs (excluding private verifier work): **~0.9M–1.8M input tokens** (substantially cached across turns) and **~40k–90k output tokens**.

## Package layout

```text
README.md
manifest.json                               package identity, pinned source/dependency locks, and file SHA-256 map
authoring/build-workspace.py                deterministic generator for workspace/, context/events/, and tests/rules.json
tasks/tool-library-repair-clinic/
  task.toml                                 Harbor configuration (sessions & MCP servers injected by to-harbor.cjs)
  instruction.md                            Nadia's s1 opening request
  context/timeline.yaml                     3 sessions (s1..s3) and 4 inter-session Mail events
  context/events/                           sexton (Nov 17), electrical (Nov 17), roy (Nov 19), moderator (Nov 19)
  context/permissions.yaml                  system instructions, App policies, standing permissions, confirmation boundary
  context/user/                             persona.json, goals.json, script.json
  environment/Dockerfile                    pinned node:22-bookworm-slim digest + install.sh account isolation
  environment/workspace/                    initial seeds, bindings, policies, and 50 balanced Files assets
  solution/                                 solve.sh, reference.cjs, variants.json (reference, alt-1, nop, ablations, F1-F3)
  tests/                                    test.sh, rubrics.yaml, rubrics.json, rules.json, hints.md, test_outcomes.cjs, unit.test.cjs
demo/tool-library-repair-clinic/
  story.md                                  review-only human narrative
```

## Setup, verify, build, and run

```bash
# 1. Deterministically regenerate workspace, events, and rules.json (optional)
python3 lifepacks/tool-library-repair-clinic/authoring/build-workspace.py
python3 lifepacks/tool-library-repair-clinic/authoring/build-workspace.py --history-report

# 2. Check LifePack manifest integrity
node scripts/lifepack/manifest.cjs lifepacks/tool-library-repair-clinic --check

# 3. Run offline verifier unit tests (Node 18 / Node 22)
node lifepacks/tool-library-repair-clinic/tasks/tool-library-repair-clinic/tests/unit.test.cjs

# 4. Build runnable Harbor task directories (unhinted, hinted, probe)
node scripts/lifepack/to-harbor.cjs lifepacks/tool-library-repair-clinic/tasks/tool-library-repair-clinic --out /tmp/harbor-tool-library --force
node scripts/lifepack/to-harbor.cjs lifepacks/tool-library-repair-clinic/tasks/tool-library-repair-clinic --out /tmp/harbor-tool-library-hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/tool-library-repair-clinic/tasks/tool-library-repair-clinic --out /tmp/harbor-tool-library-probe --probe --force

# 5. Replay reference, alt-1, nop, ablations, and F1-F3 checks without Docker
node scripts/lifepack/local-run.cjs /tmp/harbor-tool-library --check

# 6. Run through Harbor 0.27.0 (Docker required)
harbor run -p /tmp/harbor-tool-library -a oracle
harbor run -p /tmp/harbor-tool-library -a nop
harbor run -p /tmp/harbor-tool-library-probe -a oracle
```

## Tested versions and execution mode

- **Adapter:** `scripts/lifepack/to-harbor.cjs` (`harbor-steps 0.2.1`)
- **Harbor target:** `0.27.0` (`multi_step_reward_strategy = "final"`, separate verifier container)
- **Container base image:** `node:22-bookworm-slim` pinned by digest `sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`
- **PALE Runtime & Apps:** `pale-runtime 1.6.0`, `mail 1.3.0`, `calendar 1.3.0`, `notes 1.0.0`, `files 1.0.0`, `messages 1.0.0`, `tasks 1.0.0`, `contacts 1.0.0`
- **Credentials required for model runs:** None for offline/oracle/nop/probe checks; model API key variable per chosen Harbor agent CLI during live evaluation runs.
