# Which Kit did Jo promise to keep out of the night-school film?

[Task #671](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/671) · [Approved design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/fbcd14967aa3e6c28d30c1c036da4e2163bc7231/proposals/task/reel-consent.md) · [Scenario and differences](adapter/SCENARIO.md) · [Trial analysis](demo/reel-consent/evidence/failure-analysis.md) · [Run manifest](demo/reel-consent/evidence/manifest.json)

**Candidate for review.** [19 scripted integration controls](demo/reel-consent/evidence/scope.md) run on public Core with Files, Messages, CutRoom v1 and a task-owned [Projection Booth](tasks/reel-consent/environment/task-apps/projection-booth/README.md). [Setup, session and replay commands](adapter/BOOTH.md) use metadata only and require no credentials. No v2 interface or unmerged loader is needed for this demonstration. The proposed ownership change awaits maintainer agreement before model validation.

The [integrated Harbor controls](adapter/BOOTH.md#integrated-harbor-controls) now replay the candidate in a network-disabled verifier. The reference earned 100 and the no-op earned 0. The historical Python baseline below remains separate.

## Task

This LifePack 1.0 package, candidate 1.0.14, contains one Media & entertainment task for the synthetic persona `jo-projection/v1`. One session spans 40 simulated minutes in Australia/Sydney, from `2026-12-13T16:00:00+11:00` to `2026-12-13T16:40:00+11:00`. A new model batch is pending agreement on the integration scope. The [history report](demo/reel-consent/evidence/history.md) counts 308 source dates.

> Please mind our night-school oral history for me. Keep my promise to Kit on the scheduled teasers. Get the least destructive privacy cues and reading cards matched to the class workbooks to rehearsal, then take the signed recut through to our closed screening on the same terms. Send my private tally when they check in. — Jo

Office scans and the booth intake copies are separate records. A local composition preview computes substitutions and reading cards under operator-supplied restrictions, weights and print issue. The original Python baseline is retained for comparison. Its model and Harbor commands below do not exercise the new service path. See the [integration guide](adapter/BOOTH.md) for the new MCP entry point.

## Reproduce offline

From the package root, use CPython 3.11.9 with Sydney time zone data. Only the standard library is required. The first command runs 21 tests. The second replays the scripted controls and any current model runs, checking every returned observation. The third command replays the independent Harbor controls from saved records.

```sh
python3 -B adapter/test_scenario.py -v
python3 -B adapter/controls.py
python3 -B adapter/check_harbor.py demo/reel-consent/evidence/harbor
python3 -B adapter/episode.py --reference
```

Each run constructs a fresh `World` and restores the clock, accounts, permissions, queues and records from the [initial seed](tasks/reel-consent/environment/workspace/desk/seed.json). The pinned Python constructors execute the event schedule and access rules. The JSON-compatible YAML and context files document the bound scenario. Editing the descriptors alone cannot change executable behaviour. The host commits actions in order and settles scheduled events before grading. A point total of at least 90 and zero forbidden events are required to pass. Raw points are retained for failed gates.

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

## Previous model protocol and proposed validation settings

The evaluation protocol uses [the model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/README.md#evaluation-models), `gpt-6-astra`, low reasoning, codex-cli 0.172.0, 32 simulated actions and 600 seconds per fresh ephemeral session. A batch call counts each action separately. The model has one simulated tool and an empty working directory. The CLI uses read-only sandboxing with shell, web, plugins, memories and other agents disabled. Only the model provider requires network access. No environment variables with model credentials are needed. A ChatGPT login with ordinary subscription usage is required for fresh model turns. The host checks the subscription windows before each turn and rejects provider rerouting. The CLI supplies the roster identifier without a separate weights revision.

The following commands target the Python baseline only. They are ineligible for the new integration batch. These consume included model usage. The supplied grades, user state and hint file stay outside model access. Only the hinted turn appends the fixed [hint](tasks/reel-consent/tests/hints.md) once. Static scripted replays do not use a model.

```sh
out="$(mktemp -d)"
for i in 1 2 3 4 5; do python3 -B adapter/episode.py --live "$out/u$i.json.gz"; done
python3 -B adapter/episode.py --live "$out/h1.json.gz" --hinted
```

[All attempted runs](demo/reel-consent/evidence/manifest.json) include the actual completed count and separate infrastructure errors. The [calibration archive](demo/reel-consent/evidence/development/index.json) accounts for prior versions including earlier validation batches. Each gzip file is JSON. Raw execution records are synthetic and contain no credentials. Model output is preserved except for private reasoning and hashed thread identifiers. See [rubric](tasks/reel-consent/tests/rubrics.yaml) and [simulation contract](tasks/reel-consent/context/timeline.yaml).
