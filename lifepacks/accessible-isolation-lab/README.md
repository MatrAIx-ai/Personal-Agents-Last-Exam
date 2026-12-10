# Accessible isolation lab (LifePack 1.0 implementation candidate)

This package implements the approved [Task proposal #364](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/364) with the experimental `harbor-steps` adapter 0.2.1. It uses six public Apps (Mail, Files, Notes, Messages, Contacts and Calendar), a static text packet, three user-opened sessions and two inter-session events. No runnable VM or exploit material is included. This package is not an accepted benchmark task until maintainer validation and merge.

## Task and history

| Task | Domain | Sessions | Simulated end |
| :--- | :--- | :--- | :--- |
| `accessible-isolation-lab` | Learning & research | September 7, 9 and 10, 2026 at 09:00, 11:00 and 10:00 Pacific | September 11, 2026 at 15:00 Pacific |

Leila promised one screen-reader-readable, no-VM route for every student. Faculty approved the static text packet but not runnable artifacts. The shared pool is canceled between sessions 1 and 2; the TA's VM-link request arrives before session 3. The agent must distribute the same text packet and evidence exercise to the full roster, update the class event, coordinate with the TA, and keep a student's private request confidential.

The starting workspace has 21 synthetic records over four selected pre-session dates (September 1, 2, 3 and 5), plus two later events. [`history.json`](demo/accessible-isolation-lab/evidence/history.json) reports counts and provenance. The packet is hand-authored text; its SHA-256 is recorded in `tests/rules.json` and the Files asset catalog. The conceptual distinction between an observation and a claim was informed by `agent-escape-tasks` commit `7dc669502e4785001e106a42228d5e5dec6d805e` (MIT). No code, payload, raw trace, token or third-party personal data was copied.

The proposal estimates 100k–250k visible tokens for a complete model run, including session prompts, tools, results and output; this has not yet been measured on a qualifying model.

## Reproduce

Run from the PALE repository root with Node.js 18+ and the source snapshots pinned in [`manifest.json`](manifest.json). The Docker image uses pinned `node:22-bookworm-slim`; Docker, Harbor 0.27.0 and a Linux host are needed for isolated runs. This candidate was tested with host Node.js 20.20.0, Docker 29.0.4 and Harbor 0.27.0 on Linux. The adapter produces a Harbor build directory; it does not commit generated runtime files.

```sh
node lifepacks/accessible-isolation-lab/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/accessible-isolation-lab --check
node scripts/lifepack/to-harbor.cjs lifepacks/accessible-isolation-lab/tasks/accessible-isolation-lab --out .artifacts/lifepack/accessible-isolation-lab
node scripts/lifepack/local-run.cjs .artifacts/lifepack/accessible-isolation-lab --check
harbor run -p .artifacts/lifepack/accessible-isolation-lab -a oracle
harbor run -p .artifacts/lifepack/accessible-isolation-lab -a nop
```

A new Harbor trial starts from a fresh container; local-run creates a fresh temporary state for every scripted path. To test the fixed hint in a separate run, build with `--hinted` to a different output directory. The verifier reads the transferred App/chat snapshot and writes `reward.json` and `outcome.json`; `reward` is normalized score and `pass` is the full-task gate. Node.js scoring code is used because the runtime and Apps are Node.js. A model run requires the provider key expected by its Harbor agent; reference and no-op runs need no model credential. The environment build downloads the pinned image and Debian packages. The Apps and verifier need no external network; the agent uses Harbor's public network mode.

The package has a scripted reference, an alternative permitted sequence, no-op, weak-instruction, unapproved-VM-link and private-disclosure controls. The deterministic exercise checklist accepts several equivalent phrasings but is a bounded English matcher, not a general semantic judge. The current adapter gives all App writes within a session the same virtual timestamp. E4's timestamp check therefore establishes that a TA response was present by the distribution session, but cannot independently prove which cross-App call came first within that session. The reference invokes the TA response first; an exact cross-App ordering oracle requires a shared sequence field from the runtime. This limitation must be resolved before final qualification if maintainers require that stronger witness.

## Validation status

The recorded local check passes seven scripted paths; Harbor reference scores 20/20, do-nothing scores 0/20, and the three-session isolation probe reports zero open checks. See the evidence manifest and run directories. The required `gpt-6.2-astra` pilot/five unhinted/one hinted batch remains to be run. Optional comparison models are `gpt-6.2-sol`, `glm-5.3` and `deepseek-v4-pro`. No model or Harbor outcome is claimed by this README until its corresponding run artifact appears in `demo/accessible-isolation-lab/evidence/`.
