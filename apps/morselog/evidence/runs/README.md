# Validation runs

`verify-node22.json` and `verify-node18.json` are the `app:verify` reports for App commit `47d619dd496163027b57ebe8170232e339fd5479` (70/70 checks each, package sha256 `336be71f9a45a44c…`). The package hash covers `apps/morselog/`, so it changes once evidence files are added; the code it was computed over is identical.

How they and the CI-equivalent results in [`../README.md`](../README.md) were made, from a clean clone:

```sh
git clone <this repository> cand && cd cand && git checkout 47d619dd496163027b57ebe8170232e339fd5479
BASE=2fab224d1a6fe66cf64ad4e5c1882ff47be5335a        # the branch's merge base with main

# The App's own tests, the walkthrough and the real-Core tests
node --test apps/morselog/tests/business.test.cjs     # 147/147
node apps/morselog/examples/run.cjs                   # passes
node --test apps/morselog/tests/mcp/core.test.cjs apps/morselog/tests/mcp/default-events.test.cjs apps/morselog/tests/mcp/mail.test.cjs   # 14/14
npm run contracts:check
npm run app:verify -- --app apps/morselog --with examples/apps/mail --output verify-node22.json   # 70/70

# public-runtime: selection, submissions, full suite
node runtime/ci/select-apps.cjs . $BASE               # {"full":false,"ids":["morselog"]}
node runtime/ci/verify-submissions.cjs . <out> $BASE  # morselog: PASS
npm test                                              # 22/22 stages passed

# base-runtime-compatibility: the base revision's validator against the candidate
git archive $BASE | (mkdir ../base && tar -x -C ../base)
node ../base/runtime/ci/verify-submissions.cjs . <out> $BASE   # morselog: PASS
```

Node 18 ran the same commands in `node:18-bookworm` (v18.20.8).

The browser tests ran in `mcr.microsoft.com/playwright:v1.56.1-noble`, one container for one to three tests, up to ten at a time. For Node 18 the `node` binary of `node:18-bookworm` was mounted at `/node18` and run as `/node18/node --test …`; the Host and its MCP servers run inside the test process, so all of it runs on Node 18. The control sweep ran one page at one width per container, on Node 22. While these run, start other containers with `--network none` or `--network host`: a new Docker bridge interface makes Chromium drop its open connections.

GitHub's own runs of the required checks on the PR head are the authoritative record.
