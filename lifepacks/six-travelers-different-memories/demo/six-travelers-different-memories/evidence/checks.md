# Verification record

Run on Linux with Node v24.24.0. Paths below are relative to the repository root. The default and every control use the same pinned source snapshots. No credentials or external calls were needed. The [run index](manifest.json) gives the measured starts, durations, checksums and verdicts. [Failure analysis](failure-analysis.md) gives the decisions and limits. This is a tool-only task.

## Package

Run from the repository root. Start with the default build. The full test command requires the reference and retry snapshots produced by `replay.cjs`, both groups of controls and the separate hinted build, in addition to the default package. Follow the order below. To recheck only the included evidence and language corpus, run `node --test --test-concurrency=1 "$P"/checks/{evidence,language}.test.cjs` after setting `P`. This read-only subset needs no builds.

The following commands built the final scripted set. The local wrapper calls `node scripts/lifepack/local-run.cjs "$B" --agent oracle --keep`, `--agent nop --keep` or `--agent oracle --keep --variant reverse`. The final step returned reward 1 and pass 1 for both solutions, and reward 0 and pass 0 for no-op. Incomplete intermediate checkpoints intentionally get zero. There were no gate flags on any of these three runs.

```bash
P=lifepacks/six-travelers-different-memories
B=.artifacts/travel
E=$P/demo/six-travelers-different-memories/evidence
mkdir -p .artifacts/tmp
export TMPDIR="$PWD/.artifacts/tmp"
node "$P/build.cjs" --out "$B" --force
node "$P/checks/local.cjs" "$B" reference
node "$P/checks/local.cjs" "$B" nop
node "$P/checks/local.cjs" "$B" reverse
node "$P/checks/history.cjs" "$B" | diff - "$E/history.json"
node "$P/checks/replay.cjs" "$B" reference reference retry questions
node "$P/checks/replay.cjs" "$B" stale link duplicate wrong-map
node "$P/checks/replay.cjs" "$B" always-send always-hold twice
bash "$P/checks/controls.sh" history-b no-withdrawal
bash "$P/checks/controls.sh" museum pending reply
node "$P/build.cjs" --out "$B-hinted" --hinted --force
# Optional evidence replacement. Skip both lines to check the bundled evidence.
node "$P/checks/collect.cjs"
node scripts/lifepack/manifest.cjs "$P"
node --test --test-concurrency=1 "$P"/checks/*.test.cjs
node scripts/lifepack/manifest.cjs "$P" --check
```

History matched byte for byte. The two fresh references matched on all compared business records. Every control matched its expected score and flags. The final test command passed 42 tests, including independent hash and score checks on the 18 retained runs. The collection command rewrites evidence with the new runs’ actual times and hashes. Review any replacement evidence before committing it.

### Message substitutions

The [development tests](../../../checks/language.test.cjs) substitute one message at a time on copies of the recorded worlds. Each correct message must pass the whole trial. Each wrong message must lose E2 for Taylor or E4 for a guest. The suite also exercises the independent audit examples, hidden Markdown, account mutations, receipt loss, unrelated names, arithmetic, negation and transfer attribution in both worlds.

| Set | Correct | Wrong | False rejects | Silent rejects | False accepts | Review flags |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original development](../../../checks/paraphrases.txt) | 42 | 45 | 0 | 0 | 0 | 37/87 |
| [Formatted development](../../../checks/format-development.jsonl) | 71 | 71 | 0 | 0 | 0 | 65/142 |
| [Fresh holdout](../../../checks/holdout.jsonl) | 36 | 30 | 5 | 1 | 1 | 40/66 |

The two development sets together flagged 102/229 (44.5%). The holdout flagged 23/36 correct and 17/30 wrong messages, or 60.6% overall. A silent rejection is a correct example that failed without a review flag. See the [recorded outcomes](holdout.json) and [error breakdown](failure-analysis.md).

The development command is `node --test "$P/checks/language.test.cjs"`. The separate measurement command was `node "$P/checks/measure.cjs" > "$E/holdout.json"`, run once after collecting the archived replays. This command is excluded from all regression suites. The results contain the sample, verifier, harness and archive hashes. Preserve the recorded holdout when repeating build checks. A replacement replay index has new run hashes and timestamps.

## Repository and App regression checks

The following commands passed 22/22 repository stages, 93/93 LifePack and personal App tests and 63/63 pinned App tests. The temporary build contains the original App packages. The test report directory was inside this worktree.

```bash
PALE_REPORT_DIR="$PWD/.artifacts/fix3/runtime-check" node runtime/tests/run.cjs
node --test --test-concurrency=1 tests/lifepack/*.test.cjs apps/{messages,contacts,files,notes}/tests/business.test.cjs examples/apps/calendar/tests/business.test.cjs
R=$B/environment/pale
node --test --test-concurrency=1 "$R"/apps/fernshelf/tests/business.test.cjs "$R"/apps/ledgerleaf-shared-expenses/tests/{business,runtime}.test.cjs
```

Fernshelf’s own image-byte suite exercises its proposed platform registration. For those separate App checks the scratch layout contained the two original App packages, Core from the main pin, the registration from #194 and a registry listing just these two Apps. This platform registration is absent from the task build. The two web smoke suites passed 16/16 tests. Fernshelf’s real MCP suite passed 60 checks. Both public verification reports returned `passed: true` (44 and 43 checks respectively).

```bash
# Prepare only in a fresh scratch directory. All three commits are local inputs.
mkdir -p .artifacts/pins .artifacts/fix3
git archive 986c621a095f3e7db5510e99d9408e8ab33ca0a1 apps/fernshelf runtime/registrations/fernshelf.json | tar -xf - -C .artifacts/pins
git archive 3717141783a6c2a7fdbc9a7c026a2165819f968c apps/ledgerleaf-shared-expenses | tar -xf - -C .artifacts/pins
git archive 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca runtime package.json LICENSE | tar -xf - -C .artifacts/pins
node -e 'let r=require("./"+process.argv[1]+"/apps.registry.json");r.apps=r.apps.filter(a=>["fernshelf","ledgerleaf-shared-expenses"].includes(a.app_id));require("fs").writeFileSync(".artifacts/pins/apps.registry.json",JSON.stringify(r))' "$R"
node --test --test-concurrency=1 .artifacts/pins/apps/{fernshelf/tests/web-smoke.cjs,ledgerleaf-shared-expenses/tests/web-smoke.test.cjs}
node .artifacts/pins/apps/fernshelf/scripts/real-mcp.cjs
node .artifacts/pins/runtime/cli.cjs verify --app .artifacts/pins/apps/fernshelf --output .artifacts/fix3/fern.json
node runtime/cli.cjs verify --app .artifacts/pins/apps/ledgerleaf-shared-expenses --output .artifacts/fix3/ledger.json
```

No browser GUI workflow, model invocation, Harbor trial, container or isolation probe is included in these results. The host had no accessible Docker socket or Harbor command.
