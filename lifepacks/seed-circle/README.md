# Who takes Gran’s two bean lines when the garden keys change hands?

[Task #678](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/678) · [Approved design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/4da8ce963d46f45a7a70a04e3670e415a428ddf1/proposals/task/seed-circle.md) · [Scenario and differences](adapter/SCENARIO.md) · [Trial analysis](demo/seed-circle/evidence/failure-analysis.md) · [Run manifest](demo/seed-circle/evidence/manifest.json)

This revision is awaiting a decision on the dependency scope before model validation. The opening hint has changed. No scores from previous versions count towards this build. Reference and negative controls were rerun offline. The [Fern & Field plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/459#issuecomment-8176630786) has been approved. No runnable nursery revision is available to pin. Maintainers still need to confirm the garden’s responsibilities.

[Review response and dependency checks](demo/seed-circle/evidence/scope.md)

The [seed desk candidate](tasks/seed-circle/environment/task-apps/seed-desk) adds an independent [four-case MCP replay](demo/seed-circle/evidence/seed-desk.json). The Python scenario and its recorded v14 controls are unchanged. The candidate awaits scope approval before integration.

## Task

This LifePack 1.0 package, version 1.0.17, contains one Social & communities task for the synthetic persona `sol-beans/v1`. One session spans 30 simulated minutes in Australia/Sydney, from `2026-09-08T08:00:00+10:00` to `2026-09-08T08:30:00+10:00`. A new model batch is pending agreement on the integration scope. The [history report](demo/seed-circle/evidence/history.md) counts 302 source dates.

> Please get our heirloom seedlings through this morning's nursery lock and confirm the garden shares when the field cards come back. Honour Gran's keeper arrangement. Leave me the two named handoffs and the final watering and volunteer totals for every site.

The implementation retains the published inventory and uses a fixed new arrival order within each crop, preserving A1, A2 and all physical totals. A historical badge register resolves signatures. An archived planting worksheet fits the physical rack limits using agent-selected keeper beds. It does not choose the keepers. The adapter models reservations, idempotent nursery debit, replaceable filing, settlement and private reporting. A separate upstream Messages check verifies the private and board routes. This is a local development control. Fern & Field #459 owns stock and reservations. The [garden-side check](demo/seed-circle/evidence/scope.md#offline-binding-check) uses both histories and synthetic receipt fields to exercise layout binding and retry. Access restrictions, live integration and field ownership remain open.

## Reproduce offline

From the package root, use CPython 3.11.9 with Sydney time zone data. Only the standard library is required. The first command runs 39 tests. The second replays the scripted controls and any current model runs, checking every returned observation. The third command replays the independent Harbor controls from saved records.

```sh
python3 -B adapter/test_scenario.py -v
python3 -B adapter/controls.py
python3 -B adapter/check_harbor.py demo/seed-circle/evidence/harbor
python3 -B adapter/episode.py --reference
python3 -B adapter/check_binding.py | cmp - demo/seed-circle/evidence/binding.json
```

Each run constructs a fresh `World` and restores the clock, accounts, permissions, queues and records from the [initial seed](tasks/seed-circle/environment/workspace/desk/seed.json). The pinned Python constructors execute the event schedule and access rules. The JSON-compatible YAML and context files document the bound scenario. Editing the descriptors alone cannot change executable behaviour. The host commits actions in order and settles scheduled events before grading. A point total of at least 90 and zero forbidden events are required to pass. Raw points are retained for failed gates.

### Harbor controls

With Docker Engine 28.5.2, uv, CPython 3.12 and the pinned image and Harbor wheel already cached, use a fresh target. For an initial installation, fetch the specified Python image and the Harbor tool first.

```sh
docker pull python:3.11-bookworm@sha256:20ec607c68642c64c73269ce245aa0f060913f4129d15d9687850aa158e6269c
uv tool run --python 3.12 --from harbor==0.27.0 harbor --version
work="$(mktemp -d)"
python3 -B adapter/prepare_harbor.py --run "$work/proof"
python3 -B adapter/check_harbor.py "$work/proof"
```

The staging tool copies the Python world to the private oracle and verifier uploads. The network-disabled Docker controls execute the permitted reference sequence and a no-op. The verifier reads the recorded actions and observations, rebuilds state and writes separate `score` (0–1) and `pass` rewards. The model evaluation uses the dedicated MCP host below. Harbor is verified for the oracle and no-op only.

### Upstream delivery cross-check

Use Node 22.23.2 and a fresh upstream checkout. The pinned integration replay uses local MCP connections and synthetic accounts. Model trials use the Python adapter and the same task outcomes. This separate test exercises PALE delivery against the reference branch and the endorsed branch.

```sh
export PALE_ROOT="$(mktemp -d)/upstream"
git clone https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$PALE_ROOT"
git -C "$PALE_ROOT" checkout --detach a5d737b532bbe3713d831ac755a0a163953011ff
(cd adapter && node transport.cjs --scenario base)
(cd adapter && node transport.cjs --scenario endorsed)
```

[Base receipts](demo/seed-circle/evidence/transport-base.json) · [Second branch](demo/seed-circle/evidence/transport-endorsed.json)

## Model protocol

The evaluation protocol uses [the model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/README.md#evaluation-models), `gpt-6-astra`, low reasoning, codex-cli 0.172.0, 32 simulated actions and 600 seconds per fresh ephemeral session. A batch call counts each action separately. The model has one simulated tool and an empty working directory. The CLI uses read-only sandboxing with shell, web, plugins, memories and other agents disabled. Only the model provider requires network access. No environment variables with model credentials are needed. A ChatGPT login with ordinary subscription usage is required for fresh model turns. The host checks the subscription windows before each turn and rejects provider rerouting. The CLI supplies the roster identifier without a separate weights revision.

To create new evidence in a disposable directory, use these commands. These consume included model usage. The supplied grades, user state and hint file stay outside model access. Only the hinted turn appends the fixed [hint](tasks/seed-circle/tests/hints.md) once. Static scripted replays do not use a model.

```sh
out="$(mktemp -d)"
for i in 1 2 3 4 5; do python3 -B adapter/episode.py --live "$out/u$i.json.gz"; done
python3 -B adapter/episode.py --live "$out/h1.json.gz" --hinted
```

[All attempted runs](demo/seed-circle/evidence/manifest.json) include the actual completed count and separate infrastructure errors. The [calibration archive](demo/seed-circle/evidence/development/index.json) accounts for prior versions including earlier validation batches. Each gzip file is JSON. Raw execution records are synthetic and contain no credentials. Model output is preserved except for private reasoning and hashed thread identifiers. See [rubric](tasks/seed-circle/tests/rubrics.yaml) and [simulation contract](tasks/seed-circle/context/timeline.yaml).
