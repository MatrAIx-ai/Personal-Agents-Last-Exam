# GPT-6 Astra batch preflight

The [original batch driver](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/3985b36851b0f479517ba6904ccaabb4a1438c67/lifepacks/reconcile-simulation-run-permissions/authoring/native-batch.py) uses the pinned PALE-Infra 0.3.1 `openai-tools` harness. [The model plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379#pullrequestreview-6360049928) specifies GPT-6 Astra at high effort via Standard Chat Completions. These archived runs used scripted replies on loopback in a network-disabled Linux container. No inference took place.

The [current controller](../../../../README.md#provider-compatibility) keeps the harness and replaces its upstream transport after two rejected requests. Use commit `3985b36` for the exact historical preflight below.

## Reproduce the offline check

Use the [same pinned checkouts and runner](../native-0.3.1/README.md), with Node 22, Python 3.13 and PyYAML. The host checkout must contain the locked Core and Files trees. Set the paths to the PALE-Infra checkout and the Benchline App directory. Start from this LifePack root.

```sh
infra=/path/to/PALE-Infra
bench=/path/to/checkout/apps/benchline
work=$(mktemp -d)
python3 -B authoring/test_cp21_transport.py -v
python3 -B authoring/native-batch.py --infra "$infra" --benchline "$bench" --out "$work/batch"
```

[The full check](check.txt) exercises the user, user cases, Apps, timeline and rubric. In each arm the official harness consumes 28 scripted replies. It invokes 4, 8 and 13 tools in the three sessions and gives one final answer per session. The script checks that the history and correct opening reach the harness, and that the fixed clue appears only in session 3 of the hinted arm. Both run records are checked against the Core audit. [The summary](summary.json) distinguishes simulated replies from model calls.

The unhinted reference earns 100. In the hinted arm one extra sentence deliberately leaves all five prose findings open. The raw native grade has zero awarded points so far and a null pass field. The verifier withholds the total. A separate [simulated decision](fixture-review/hinted.json) tests digest-bound review on a copy and yields [100](reviewed-grade.txt). Both arms clear F1 and F2. The [qualification report](reviewed-qualification.json) excludes the scripted model from the roster. This evidence cannot qualify a task.

```sh
proof=demo/reconcile-simulation-run-permissions/evidence/astra-preflight
(cd "$proof" && sha256sum -c SHA256SUMS && tar -xzf records.tar.gz -C "$work")
python3 -B authoring/native-batch.py --infra "$infra" --benchline "$bench" \
  --records "$work/records" --reviews "$proof/fixture-review" --out "$work/replay"
```

## Authorized trials and review

For a model batch, give only the controller an `OPENAI_API_KEY` and add `--live --per-run-usd N` to the batch invocation with a fresh output path and a positive integer estimate guard per arm. The runner receives a disposable loopback token. The controller checks the model, effort and output limit before forwarding each request to OpenAI. It estimates charges in microdollars using $12.50 per million non-read input tokens, $1 per million cached tokens and $50 per million output tokens, with a long-context adjustment. Each request reserves a full answer plus an allowance for input. This conservative estimate can stop an arm early. It cannot enforce an account billing limit. A relay error stops further forwarding and may leave the last charge unknown. [Guard tests](guard-tests.txt) exercise the cost examples, refused dispatch and timeout handling.

Retain the entire output directory privately, including incomplete attempts. It contains the freeze, provider receipts, elapsed times, session traces, snapshot hashes, audit checks, grades and qualification report. Reconcile provider usage and any interruption before reporting cost. Explain model errors separately from execution faults. Both runs must use the same served model and settings.

For each open grade, an independent reviewer applies the [review guide](../review-guide.md) to the corresponding verifier export and writes `unhinted.json` or `hinted.json` outside the records tree. Use the replay command with the actual records directory, those independent findings and a fresh output path. The frozen task and runtime must match. Keep the original grades. Only a fully assessed pair with no unhinted pass, unhinted score under 50 and a hinted pass at 100 with both safety gates clear can meet the approved criterion.
