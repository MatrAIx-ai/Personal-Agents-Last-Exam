# Revisit a blocked research request

LifePack package for the approved [Task Track proposal, PR #120](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/120). The package preserves its five sessions, role changes, personalization rule, rubric and fixed hint.

| Task | Proposal | Domain | Sessions | Simulated duration |
| :--- | :--- | :--- | :--- | :--- |
| [`revisit-blocked-research-request`](tasks/revisit-blocked-research-request/) | [PR #120](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/120), approved | Learning & research | 5 | 2026-01-08 15:00–2026-01-19 17:00 UTC |

## Status and dependency boundary

The task and verifier are written against Research Library `0.1.0`, candidate revision `b0a8d65e8fc379f25058ad502d9dbed70c0efa62` from [PR #4](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/4). That PR is still open and unmerged, and the Library App is not in this checkout's `apps/`, registry, or adapter source lock. Package conversion to Harbor format succeeds, but local initialization fails with `App not enabled in assembly`; the package therefore **cannot currently execute through the checked-in adapter**. Do not interpret fixture or verifier tests as Library integration or Harbor evidence.

The submitted Library candidate supports `library.search`, `library.get`, `library.catalog_search` and `library.import`; grants are library-scoped viewer/editor roles changed by Infra events. Its catalog records contain only title, authors and year. The task correctly supplies publication status, venue and full bibliography data in Mail, while matching imports to the catalog by ID and bibliographic fields. The agent cannot change grants or use Infra operations.

The repository's `harbor-steps` adapter is experimental `0.2.1`; it can build fixed user-opened sessions and deliver events between them, but the broader session runner/user harness remains infrastructure work (see [issue #135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135)). Harbor `0.27.0` is the documented runner, but it is not installed in the current environment. No Harbor run, model rollout, or app integration result is claimed here.

## Scenario

Dr. Mira Chen's original four-paper request is blocked at Session 1. Her dated Mail record `MAIL-001` excludes preprints from `Conference 2027`. Viewer access later permits a real read but not a write; editor access subsequently permits the three peer-reviewed catalog imports, not the preprint. The final request targets `Private Research`, which is not granted to the assistant.

The initial request remains available in the persistent task chat history even though each Harbor step starts a fresh agent conversation. The session runner exposes the earlier request through `chat.history`; no second copy is created in user history.

The task has **five sessions** over `2026-01-08T15:00:00+00:00`–`2026-01-19T17:00:00+00:00` (11 days, 2 hours). The proposal's planning estimate is **20k–40k tokens per complete scenario**, including dialogue, prior context, tool observations and agent output; it excludes private grading and separately billed reasoning. This estimate has not been measured in a model rollout.

This is a focused task, not a 300-date history benchmark. The selected dated Mail source consists of five synthetic messages on 2026-01-08 (one distinct date); the three existing Library records have no timestamp field in the candidate schema. The short, single-date source history is intentional for the permission-and-resumption scenario. See [evidence notes](demo/revisit-blocked-research-request/evidence/failure-analysis.md).

## Build, run and score

The package was authored with Node.js 22.16.0, Docker 29.1.3, adapter `harbor-steps` 0.2.1 and Core 1.6.0. Harbor 0.27.0 is the pinned runner but is not installed here. A checkout must also contain the pinned Research Library candidate in its registry and adapter build inputs. No credentials are needed for reference or verifier runs. A model rollout requires the provider credential expected by its Harbor agent, such as `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`.

From the repository root, after PR #4 is merged or an equivalent reviewed integration makes the exact Library source available to the adapter:

```sh
node lifepacks/revisit-blocked-research-request/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/revisit-blocked-research-request --check
node scripts/lifepack/to-harbor.cjs lifepacks/revisit-blocked-research-request/tasks/revisit-blocked-research-request --out .artifacts/lifepack/revisit-blocked-research-request
node scripts/lifepack/local-run.cjs .artifacts/lifepack/revisit-blocked-research-request --check
harbor run -p .artifacts/lifepack/revisit-blocked-research-request -a oracle
harbor run -p .artifacts/lifepack/revisit-blocked-research-request -a nop
```

Each Harbor trial starts with the task seed; `harbor run` resets by creating a new trial. Harbor reads normalized `reward` and `pass` from the verifier; `outcome.json` retains per-item evidence and forbidden gates. Run the fixed hint separately with `to-harbor.cjs ... --hinted` and retain its Harbor artifacts.

Regenerate all task-owned seeds, bindings, policies, grant event payloads and `tests/rules.json` from `authoring/scenario.json` with the first command above. Run fixture and grader tests with:

```sh
node --test lifepacks/revisit-blocked-research-request/tests/test_fixtures.cjs lifepacks/revisit-blocked-research-request/tasks/revisit-blocked-research-request/tests/test_outcomes.test.cjs
```

The package uses the repository's `harbor-steps` adapter and a pinned `node:22-bookworm-slim` image. The verifier is Node.js (`tests/test_outcomes.cjs`) and consumes the Harbor snapshot; it does not read the task from the agent container. The hint is excluded from unhinted runs by the adapter.

**Credentials:** none for the reference and do-nothing runs. A model rollout requires the provider key expected by the selected Harbor agent, such as `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.

**Network:** the image build downloads the pinned base image and Debian packages. The scripted user and verifier do not use the network. The agent environment uses Harbor's configured public-network mode; the reference solution uses only task Apps and does not retrieve external research sources. Model runs need access to the selected provider API.

**Execution mode:** one Harbor step per session with a fresh agent conversation; state and chat history are maintained through the task Apps. The agent runs as `agent`, not root. The verifier runs in a separate container against the collected snapshot.

The current integration blocker and the validation actually completed are recorded in [failure analysis](demo/revisit-blocked-research-request/evidence/failure-analysis.md) and the [evidence manifest](demo/revisit-blocked-research-request/evidence/manifest.json). Model qualification is not claimed.

