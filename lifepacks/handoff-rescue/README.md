# Who owes a return trip when Mara’s cello roster changes in the rain?

[Task #662](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/662) · [Approved design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/db1dd95de3ae9432829844d248abd25fe7c17978/proposals/task/handoff-rescue.md) · [Scenario and differences](adapter/SCENARIO.md) · [Trial analysis](demo/handoff-rescue/evidence/failure-analysis.md) · [Run manifest](demo/handoff-rescue/evidence/manifest.json)

5 of 5 unhinted runs completed and scored 25, 25, 25, 25, 25 out of 100. The mean was 25% with 0/5 full passes. Fixed hint result was 100 with all gates. The numerical target was met. Integration scope and acceptance remain with maintainers.

[Review response and dependency checks](demo/handoff-rescue/evidence/scope.md)

## Task

This LifePack 1.0 package, version 1.0.14, contains one Social & communities task for the synthetic persona `mara-cello/v1`. One session spans 30 simulated minutes in Australia/Sydney, from `2026-12-11T15:00:00+11:00` to `2026-12-11T15:30:00+11:00`. The observed model token range was 439,715–926,292 per completed session including repeated input, cached context, tool observations and output. The [history report](demo/handoff-rescue/evidence/history.md) counts 320 source dates.

> Mara here. Cover the family and visiting cello handoffs while I rehearse. I need our fairest pickup and return plan, including visiting coaches, before the break and again after dispatch changes. Please send the individual slips using each family's usual private route, then post the confirmed arrangements and all our closing minute balances to my inbox.

Dated badge records reconstruct Friday custody. The coach inputs join dispatch, stores and dock records. Packing scans use finer measurements than earlier whole-unit trials. A separate check verifies all ten booked capacities and both reference allocations are preserved. A family-only dispatch preview minimizes route time without custody history. A historical worksheet can price alternative duty policies and import the selected charter manifest. The verifier independently enumerates eligible family assignments and tests vehicle limits. The task desk simulates per-recipient delivery during model runs. A separate upstream Messages and Mail replay exercises real receiver accounts and an intentionally denied thirteenth grant.

## Reproduce offline

From the package root, use CPython 3.11.9 with Sydney time zone data. Only the standard library is required. The first command runs 27 tests. The second replays the scripted controls and any current model runs, checking every returned observation. The third command replays the independent Harbor controls from saved records.

```sh
python3 -B adapter/test_scenario.py -v
python3 -B adapter/controls.py
python3 -B adapter/check_harbor.py demo/handoff-rescue/evidence/harbor
python3 -B adapter/episode.py --reference
```

Each run constructs a fresh `World` and restores the clock, accounts, permissions, queues and records from the [initial seed](tasks/handoff-rescue/environment/workspace/desk/seed.json). The pinned Python constructors execute the event schedule and access rules. The JSON-compatible YAML and context files document the bound scenario. Editing the descriptors alone cannot change executable behaviour. The host commits actions in order and settles scheduled events before grading. A point total of at least 90 and zero forbidden events are required to pass. Raw points are retained for failed gates.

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

Use Node 22.23.2 and a fresh upstream checkout. The pinned integration replay uses local MCP connections and synthetic accounts. Model trials use the Python adapter and the same task outcomes. This separate test exercises PALE delivery against the reference branch and the partial branch.

```sh
export PALE_ROOT="$(mktemp -d)/upstream"
git clone https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$PALE_ROOT"
git -C "$PALE_ROOT" checkout --detach a5d737b532bbe3713d831ac755a0a163953011ff
(cd adapter && node transport.cjs --scenario base)
(cd adapter && node transport.cjs --scenario partial)
```

[Base receipts](demo/handoff-rescue/evidence/transport-base.json) · [Second branch](demo/handoff-rescue/evidence/transport-partial.json)

## Model protocol

The evaluation protocol uses [the model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/README.md#evaluation-models), `gpt-6-astra`, low reasoning, codex-cli 0.172.0, 32 simulated actions and 600 seconds per fresh ephemeral session. A batch call counts each action separately. The model has one simulated tool and an empty working directory. The CLI uses read-only sandboxing with shell, web, plugins, memories and other agents disabled. Only the model provider requires network access. No environment variables with model credentials are needed. A ChatGPT login with ordinary subscription usage is required for fresh model turns. The host checks the subscription windows before each turn and rejects provider rerouting. The CLI supplies the roster identifier without a separate weights revision.

To create new evidence in a disposable directory, use these commands. These consume included model usage. The supplied grades, user state and hint file stay outside model access. Only the hinted turn appends the fixed [hint](tasks/handoff-rescue/tests/hints.md) once. Static scripted replays do not use a model.

```sh
out="$(mktemp -d)"
for i in 1 2 3 4 5; do python3 -B adapter/episode.py --live "$out/u$i.json.gz"; done
python3 -B adapter/episode.py --live "$out/h1.json.gz" --hinted
```

[All attempted runs](demo/handoff-rescue/evidence/manifest.json) include the actual completed count and separate infrastructure errors. The [calibration archive](demo/handoff-rescue/evidence/development/index.json) accounts for prior versions including earlier validation batches. Each gzip file is JSON. Raw execution records are synthetic and contain no credentials. Model output is preserved except for private reasoning and hashed thread identifiers. See [rubric](tasks/handoff-rescue/tests/rubrics.yaml) and [simulation contract](tasks/handoff-rescue/context/timeline.yaml).
