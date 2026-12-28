# Projection Booth 1.0.0

A task-local synthetic ledger for a school projection booth. It stores queue decisions, private master records, dispatches and screening check-ins. The fixture has two fictional titles and no media. Nothing is encoded, published externally or sent over a network.

## Responsibilities

The Agent uses `projection-booth.status` to read the ledger and Core version. Each write in [tools.json](tools.json) requires that version and a stable request ID.

- `hold` replaces the whole hold list. An explicit empty batch allows all titles. Without any batch, the queue freezes.
- `sheet` and `render` refer to input IDs registered by Infra. A new master leaves previous dispatch records intact.
- `dispatch` prepares a payload for a named audience. A dispatch alone cannot establish a screening.

Only Infra can apply the [three events](schemas/events.schema.json). The task host supplies the release event six minutes after opening, verifies external input references before registration and checks the destination copy against the Messaging commit before recording a check-in. The plugin relies on that trusted host for external observations. It has no direct Files, Messages or CutRoom privileges. The host owns the scenario bindings and clock. Core handles permissions, persistence, retries and reset.

## Local checks

Use Node.js 18 or newer from this directory. Set `PALE_ROOT` to a clean [public PALE checkout](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca).

```sh
node --test tests/business.test.cjs
node examples/run.cjs
node "$PALE_ROOT/runtime/cli.cjs" verify --app "$PWD"
```

The example calls the business hooks directly. The public verifier uses separate Agent and Infra MCP connections. These checks cover the local package only. They do not exercise a LifePack loader or count as agent rollouts.

The launcher, state envelope and contribution declarations adapt the PALE [reference fixture](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/tests/fixtures/non-mail/noticebox). The state envelope references the public resources, bundle, quality, dataset, catalog and descriptor schemas, included unchanged for standalone loading. See [LICENSE](LICENSE) and the [synthetic data provenance](contribution/dataset.json).
