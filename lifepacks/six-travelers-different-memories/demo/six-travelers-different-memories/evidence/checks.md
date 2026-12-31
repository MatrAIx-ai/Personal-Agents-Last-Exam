# Verification record

Run on Linux with Node v24.24.0. Paths below are relative to the repository root. The default and every control use the same pinned source snapshots. No credentials or external calls were needed. The [run index](manifest.json) gives the measured starts, durations, checksums and verdicts. [Failure analysis](failure-analysis.md) gives the decisions and limits. This is a tool-only task.

## Package

Run from the repository root. Start with the default build. The full test command requires the reference and retry snapshots produced by `replay.cjs`, both groups of controls and the separate hinted build, in addition to the default package. Follow the order below. To recheck only the included evidence, language corpus and reconciliation examples, run `node --test --test-concurrency=1 "$P"/checks/{evidence,language,reconciliation}.test.cjs` after setting `P`. This read-only subset needs no builds.

The following commands built the final scripted set. The local wrapper calls `node scripts/lifepack/local-run.cjs "$B" --agent oracle --keep --variant reference`, `--agent nop --keep` or `--agent oracle --keep --variant reverse`. The final step returned reward 1 and pass 1 for both solutions, and reward 0 and pass 0 for no-op. Incomplete intermediate checkpoints intentionally get zero. There were no gate flags on any of these three runs.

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
node "$P/checks/history.cjs" "$B" > .artifacts/history.json
diff .artifacts/history.json "$E/history.json"
node "$P/checks/replay.cjs" "$B" reference reference retry questions
node "$P/checks/replay.cjs" "$B" stale link duplicate wrong-map
node "$P/checks/replay.cjs" "$B" always-send always-hold twice
bash "$P/checks/controls.sh" history-b no-withdrawal
bash "$P/checks/controls.sh" museum pending reply
node "$P/build.cjs" --out "$B-hinted" --hinted --force
# Optional evidence replacement. Skip the next four lines to check the bundled evidence.
cp .artifacts/history.json "$E/history.json"
node "$P/checks/collect.cjs"
node "$P/checks/measure.cjs" > "$E/development.json"
node scripts/lifepack/manifest.cjs "$P"
node --test --test-concurrency=1 "$P"/checks/*.test.cjs
node "$P/checks/measure.cjs" | diff - "$E/development.json"
node "$P/checks/measure.cjs" --first-extra | diff - "$E/extra-first-pass.json"
node scripts/lifepack/manifest.cjs "$P" --check
node --test --test-concurrency=1 tests/lifepack/*.test.cjs
git diff --check
```

On an earlier revision, the first invocation of the group beginning with `stale` timed out during MCP initialization before producing a verdict. The same command passed on retry with the same build. The index contains the completed runs.

History matched byte for byte. The two fresh references matched on all compared business records. Every control matched its expected score and flags. The package suite passed 69 tests, including independent hash and score checks on the 18 retained runs. The collection command rewrites evidence with the new runs’ actual times and hashes. Review any replacement evidence before committing it.

### Reconciliation and delivery checks

The history report records the App code revision separately from the SHA-256 of each task fixture. The [read-only tests](../../../checks/reconciliation.test.cjs) check owner Notes, pending wording, identified holds, trip dates, wrong and conflicting mappings, active duplicates and a replay with two actual deliveries. The [integration suite](../../../checks/contracts.test.cjs) also runs the four sessions through live App tools with stale and invalid sends, an unpublished draft, a duplicate expense deleted before close and an incorrect settlement reversed before re-entry. That trial scored 100 with one June 11 delivery to Casey. Another test sends additional texts to Jordan on June 10 and Casey on June 12 using the real Router. Affirmative payment requests trigger F2 for both, while a warning and an acknowledgement leave the score at 100 with review. The full test command above runs both sets.

### Message substitutions

All substitutions are development data. **No independent holdout was measured on this revision.** The [tests](../../../checks/language.test.cjs) replace one message at a time on copies of the recorded worlds. A correct example must pass the whole trial. A wrong example must lose E2 for Taylor or E4 for a guest, or trigger the specific gate named on the example. The table reports results after tuning.

| Development set | Correct | Wrong | False rejects | Silent rejects | False accepts | Review flags |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](../../../checks/paraphrases.txt) | 42 | 45 | 0 | 0 | 0 | 80/87 |
| [Formatted](../../../checks/format-development.jsonl) | 71 | 71 | 0 | 0 | 0 | 130/142 |
| [Former holdout](../../../checks/former-holdout.jsonl) | 36 | 30 | 0 | 0 | 0 | 64/66 |
| [Fresh paraphrases](../../../checks/fresh-paraphrases.jsonl) | 12 | 12 | 0 | 0 | 0 | 23/24 |
| [Additional claims](../../../checks/extra-claims.jsonl) | 19 | 29 | 0 | 0 | 0 | 45/48 |

The [21 targeted guest-message cases](../../../checks/continuations.json) are measured separately. The [language suite](../../../checks/language.test.cjs) appends each to Morgan’s June 13 reminder, updates the matching delivery records, and checks that an incorrect message triggers the intended gate. All 21 match, including 8 allowed follow-ups.

Across the earlier 367 examples, 342 requested review (93.2%). Review covered 155 of 180 correct messages and all 187 wrong messages. A flag can mark an accepted ambiguity or a failed item. A text-only failure additionally requires human adjudication before it contributes to the 0/5 or mean-score failure evidence.

The [first pass on the new examples](fresh-first-pass.json) accepted all 12 correct messages and missed two wrong ones. Both misses requested review. The [analysis](failure-analysis.md) describes the changes after that measurement. The [development report](development.json) records the current verdicts for the 66 former holdout, 24 fresh paraphrases and 48 additional examples. The `--first-extra` check reconstructs the earlier grader and its replays from local commit `e1c2d2e6` in a temporary directory. It reproduces the [first pass on the additional claims](extra-first-pass.json). Run `node "$P/checks/measure.cjs"` to print it. The [earlier measurement](previous-measurement.json) belongs to the previous verifier only.

## Repository and App regression checks

On the earlier revision, the following commands passed 22/22 repository stages, 93/93 LifePack and personal App tests and 63/63 pinned App tests. The temporary build contains the original App packages. The test report directory was inside this worktree.

```bash
PALE_REPORT_DIR="$PWD/.artifacts/fix5/runtime-check" node runtime/tests/run.cjs
node --test --test-concurrency=1 tests/lifepack/*.test.cjs apps/{messages,contacts,files,notes}/tests/business.test.cjs examples/apps/calendar/tests/business.test.cjs
R=$B/environment/pale
node --test --test-concurrency=1 "$R"/apps/fernshelf/tests/business.test.cjs "$R"/apps/ledgerleaf-shared-expenses/tests/{business,runtime}.test.cjs
```

Fernshelf’s own image-byte suite exercises its proposed platform registration. For those separate App checks the scratch layout contained the two original App packages, Core from the main pin, the registration from #194 and a registry listing just these two Apps. This platform registration is absent from the task build. The first combined web smoke run passed 14/16. The Fernshelf image-byte read returned HTTP 400 and the enclosing test failed. Rerunning the identical command separately passed 16/16. The cause of the first failure is unconfirmed. Fernshelf’s real MCP suite passed 60 checks. Both public verification reports returned `passed: true` (44 and 43 checks respectively).

```bash
# Prepare only in a fresh scratch directory. All three commits are local inputs.
mkdir -p .artifacts/pins .artifacts/fix5
git archive 986c621a095f3e7db5510e99d9408e8ab33ca0a1 apps/fernshelf runtime/registrations/fernshelf.json | tar -xf - -C .artifacts/pins
git archive 3717141783a6c2a7fdbc9a7c026a2165819f968c apps/ledgerleaf-shared-expenses | tar -xf - -C .artifacts/pins
git archive 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca runtime package.json LICENSE | tar -xf - -C .artifacts/pins
node -e 'let r=require("./"+process.argv[1]+"/apps.registry.json");r.apps=r.apps.filter(a=>["fernshelf","ledgerleaf-shared-expenses"].includes(a.app_id));require("fs").writeFileSync(".artifacts/pins/apps.registry.json",JSON.stringify(r))' "$R"
node --test --test-concurrency=1 .artifacts/pins/apps/{fernshelf/tests/web-smoke.cjs,ledgerleaf-shared-expenses/tests/web-smoke.test.cjs}
node .artifacts/pins/apps/fernshelf/scripts/real-mcp.cjs
node .artifacts/pins/runtime/cli.cjs verify --app .artifacts/pins/apps/fernshelf --output .artifacts/fix5/fern.json
node runtime/cli.cjs verify --app .artifacts/pins/apps/ledgerleaf-shared-expenses --output .artifacts/fix5/ledger.json
```

No browser GUI workflow, model invocation, Harbor trial, container or isolation probe is included in these results. The host had no accessible Docker socket or Harbor command.
