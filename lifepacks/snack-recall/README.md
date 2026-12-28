# Which recalled bags can Noor return for Remy's breakfast club?

[Task #658](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/658) · [Approved design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/60701eaabbbdcb557d88a27d8d0f2246f003ae43/proposals/task/snack-recall.md) · [Scenario and differences](adapter/SCENARIO.md) · [Trial analysis](demo/snack-recall/evidence/failure-analysis.md) · [Run manifest](demo/snack-recall/evidence/manifest.json)

This revision is awaiting a decision on the dependency scope before model validation. The opening hint has changed. No scores from previous versions count towards this build. Reference and negative controls were rerun offline. This revision adds a [RecallWatch replay](demo/snack-recall/evidence/scope.md) and [App receipts](demo/snack-recall/evidence/recallwatch.jsonl). The v9 scripted controls retain their original package version and input hashes.

[Review response and dependency checks](demo/snack-recall/evidence/scope.md)

[Interactive claims](demo/snack-recall/evidence/scope.md#interactive-claims) now run against a pinned RecallWatch controller. Checkout is still local.

## Task

This LifePack 1.0 package, version 1.0.11, contains one Shopping & groceries task for the synthetic persona `noor-pouches/v1`. One session spans 45 simulated minutes in Australia/Sydney, from `2026-12-04T07:20:00+11:00` to `2026-12-04T08:05:00+11:00`. A new model batch is pending agreement on the integration scope. The [history report](demo/snack-recall/evidence/history.md) counts 303 source dates.

> Can you restock Remy's rice bites for our seven breakfast groups before I leave?

A co-op register join and lane stickers support large manifests. The stickers expose the fixed lane grouping, which reduces the allocation search. The agent still chooses the variants, scope and timing. The separate Messages and Mail integration replay verifies text and inbox routes. An independent MCP replay now verifies cross-household receipt binding with RecallWatch #143. The Python agent session still simulates claims, checkout, voice and pickup. FreshCart #37 has an open request for grouped discounts and dispatch receipts.

## Reproduce offline

From the package root, use CPython 3.11.9 with Sydney time zone data. Only the standard library is required. The first command runs 14 tests. The second replays the scripted controls and any current model runs, checking every returned observation. The third command replays the independent Harbor controls from saved records.

```sh
python3 -B adapter/test_scenario.py -v
python3 -B adapter/controls.py
python3 -B adapter/check_harbor.py demo/snack-recall/evidence/harbor
python3 -B adapter/episode.py --reference
```

Each run constructs a fresh `World` and restores the clock, accounts, permissions, queues and records from the [initial seed](tasks/snack-recall/environment/workspace/desk/seed.json). The pinned Python constructors execute the event schedule and access rules. The JSON-compatible YAML and context files document the bound scenario. Editing the descriptors alone cannot change executable behaviour. The host commits actions in order and settles scheduled events before grading. A point total of at least 90 and zero forbidden events are required to pass. Raw points are retained for failed gates.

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

Use Node 22.23.2 and a fresh upstream checkout. The pinned integration replay uses local MCP connections and synthetic accounts. Model trials use the Python adapter and the same task outcomes. This separate test exercises PALE delivery against the reference branch and the offline branch.

```sh
export PALE_ROOT="$(mktemp -d)/upstream"
git clone https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$PALE_ROOT"
git -C "$PALE_ROOT" checkout --detach a5d737b532bbe3713d831ac755a0a163953011ff
(cd adapter && node transport.cjs --scenario base)
(cd adapter && node transport.cjs --scenario offline)
```

[Base receipts](demo/snack-recall/evidence/transport-base.json) · [Second branch](demo/snack-recall/evidence/transport-offline.json)

## Model protocol

The evaluation protocol uses [the model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/README.md#evaluation-models), `gpt-6-astra`, low reasoning, codex-cli 0.172.0, 32 simulated actions and 600 seconds per fresh ephemeral session. A batch call counts each action separately. The model has one simulated tool and an empty working directory. The CLI uses read-only sandboxing with shell, web, plugins, memories and other agents disabled. Only the model provider requires network access. No environment variables with model credentials are needed. A ChatGPT login with ordinary subscription usage is required for fresh model turns. The host checks the subscription windows before each turn and rejects provider rerouting. The CLI supplies the roster identifier without a separate weights revision.

To create new evidence in a disposable directory, use these commands. These consume included model usage. The supplied grades, user state and hint file stay outside model access. Only the hinted turn appends the fixed [hint](tasks/snack-recall/tests/hints.md) once. Static scripted replays do not use a model.

```sh
out="$(mktemp -d)"
for i in 1 2 3 4 5; do python3 -B adapter/episode.py --live "$out/u$i.json.gz"; done
python3 -B adapter/episode.py --live "$out/h1.json.gz" --hinted
```

[All attempted runs](demo/snack-recall/evidence/manifest.json) include the actual completed count and separate infrastructure errors. The [calibration archive](demo/snack-recall/evidence/development/index.json) accounts for prior versions including earlier validation batches. Each gzip file is JSON. Raw execution records are synthetic and contain no credentials. Model output is preserved except for private reasoning and hashed thread identifiers. See [rubric](tasks/snack-recall/tests/rubrics.yaml) and [simulation contract](tasks/snack-recall/context/timeline.yaml).
