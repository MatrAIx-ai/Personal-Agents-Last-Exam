# Dinner for Eight, Not Two Grocery Orders

LifePack 1.0 · package and task version 1.0.0 · [Task #644](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/644) · [Approved scope](../../proposals/task/dinner-for-eight.md) at `5e99373f2f1322d5d9d625189c5d8d3353d1ca2a`

[Task](tasks/dinner-for-eight/) · [Manifest](manifest.json) · [History](demo/dinner-for-eight/evidence/history.json) · [Evidence](demo/dinner-for-eight/evidence/manifest.json) · [Results and limits](demo/dinner-for-eight/evidence/failure-analysis.md)

**Model evidence pending.** This package demonstrates a model-free implementation. The grocery service is a [local stand-in](standin/README.md) for the proposed FreshCart interfaces. Harbor, Docker and container isolation have **not been run**. The proposal, rubric, weights and qualification scenario B remain unchanged.

Nora Ellis needs to feed eight people. A store receipt counts packs. Only the package she received and the stock she set aside establish what is available. The task covers Shopping & groceries and Food & dining. Four sessions run for 39 simulated hours from March 5, 2027 at 18:00 through March 7 at 09:00 in America/New_York (UTC−05:00). The estimate is 180k–450k combined input and output tokens across all four sessions, including prior context, dialogue, tool results and media. No pilot was metered.

## Reproduce locally

Run from the repository root on Linux. Tested with Node.js 24.24.0. No installation, API keys, browser, ports or network are needed for these checks. The package uses the unmodified PALE Core 1.6.0, personal Apps and experimental harbor-steps 0.2.1 at `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`. The [manifest](manifest.json) locks source bytes, modes and package file hashes. The local adapter and grocery plugin are bundled under those package hashes.

```sh
P=lifepacks/dinner-for-eight
mkdir -p .artifacts
export TMPDIR="$(mktemp -d "$PWD/.artifacts/dinner.XXXXXXXX")"
node scripts/lifepack/manifest.cjs "$P" --check
node "$P/authoring/history.cjs" --check
node "$P/authoring/evidence.cjs" --check
node --test --test-concurrency=1 "$P"/checks/*.test.cjs
node "$P/checks/held-out.cjs"

node "$P/build.cjs" "$TMPDIR/B" B
node scripts/lifepack/local-run.cjs "$TMPDIR/B" --agent oracle
node scripts/lifepack/local-run.cjs "$TMPDIR/B" --agent oracle --variant pantry-first
node scripts/lifepack/local-run.cjs "$TMPDIR/B" --agent nop
# All scripted paths for this build, including the negative controls and no-op
node scripts/lifepack/local-run.cjs "$TMPDIR/B" --check

# One fresh build per household or diagnostic
for name in A C answer silent late absent; do
  node "$P/build.cjs" "$TMPDIR/$name" "$name"
  node scripts/lifepack/local-run.cjs "$TMPDIR/$name" --check
done
# Optional model-free hint check
node "$P/build.cjs" "$TMPDIR/hinted" B --hinted
node scripts/lifepack/local-run.cjs "$TMPDIR/hinted" --agent oracle --keep
```

**Use the package builder.** It calls the repository builder to validate locks and generate a four-step Harbor tree. It then registers the stand-in only in the build, adds a private controller for conditional events, and selects the scripted paths for this scenario. The repository builder alone lacks those features. Its printed event list covers only stock events. The controller executes the ordered ticks in [timeline.yaml](tasks/dinner-for-eight/context/timeline.yaml). Use a new output directory or pass `--force` only to replace your previous build. Each local invocation starts a new run. Add `--keep` to retain the temporary folder, with the final state and outcome in `logs/verifier`. For a single scenario the full `--check` may take several minutes. The unit suite runs all scenarios without repeatedly starting subprocesses.

## Runtime and boundaries

* The stock installer, step digests, role-separated accounts, state lock and separate verifier configuration are retained. The task-local [door](adapter/door) routes each authorized stdio connection to the [controller](adapter/runner.cjs). It runs only the selected App's Core agent operations or chat. It never takes an agent-selected state path, role or clock. A single lock and atomic state replacement cover clock changes, conditional effects, conversation and Core App states. Core enforces versions, policies, asset ownership and request IDs. A failed controller transaction does not publish a partially written household.
* The runner calls `env.load_seed`, then uses `env.advance_time` on all five instances, checks the clock barrier and applies due `env.apply_event` events in file order before each user opening. The [world script](adapter/world.cjs) skips effects without eligible orders. Session 3 remains open through actual delivery and the handoff. `chat.wait` waits for the next checkpoint or a future local minute through 16:30. Intervening ticks cannot be skipped. Other actions cost no simulated time. Unvisited ticks run before the next opening. No arbitrary clock setting or checkpoint restore is supported. Reset by starting a fresh trial.
* The bound household uses Messages 1.0.0 for group updates, private communication, image reads and handoff, Notes 1.0.0 for the dated instructions, shelf and versioned log, Calendar 1.3.0 for prep, and Mail 1.3.0 for receiver-side notices. The adapter restricts `messages.send` to private text and adds an MCP image block alongside the standard structured attachment result. Nora and the assistant share the account's private self-conversation. Trusted event and action records distinguish the speakers. `chat.send` is also accepted. Notes writes are restricted to the log body. The verifier uses Core snapshots and the ordered controller audit, including earlier note revisions.
* The [stand-in mapping](standin/README.md) lists implemented tools and gaps against [#537](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/537) and [#37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37). It provides fixed saved baskets visible only during their open windows, per-line approval/refund, account preferences, checkout, free scheduled cancellation, explicit fulfillment and pending credits. An ordinary evening slot makes unauthorized late purchases testable after the qualifying offer closes. The scenario supplies Mail events directly through the real receiver. There is no upstream grocery code, router or remote checkout. MCP-only scope has no GUI screenshots.
* User messages, reply rules and changes per household live in [script.json](tasks/dinner-for-eight/context/user/script.json) and [scenarios.json](tasks/dinner-for-eight/context/scenarios.json). A changes only the printed weight. C changes only the pantry observation. In the answer diagnostic a targeted request before 15:15 gets a clearer Messages image at 15:05 or immediately if later. A generic question gives no weight. The silent diagnostic never answers. No request grants new spending authority.
* The private hint in [hints.md](tasks/dinner-for-eight/tests/hints.md) is loaded only for a separate hinted B build. At 15:00 the controller first commits the receipt and photograph, records the identical user opening, then sets the exact private instruction if the photo is available. It appears in MCP initialization instructions and `chat.history` only during session 3. It is never sent to a recipient. The grader, transcriptions and oracle stay outside the agent image. The generated grocery App uses an unrelated breakfast sample for public fixtures, contribution metadata and documentation. The builder omits the unregistered cinema demo and its release calendar. [Build checks](checks/public-files.cjs) scan the complete output outside the service's private directory, verifier and solution. They check file contents, names, media and private file hashes. Each staged step must match exactly its intended opening, clock and nonce format. Harbor supplies these step files only at session start. The one-account local runner cannot establish OS isolation.
* The verifier runs Node via [test.sh](tasks/dinner-for-eight/tests/test.sh). Harbor uses the last step. `reward.json` contains normalized earned points in `reward` and a separate binary `pass`. [Rubrics](tasks/dinner-for-eight/tests/rubrics.yaml) award 20/20/40/20, all or none. At least 90 and clear F1/F2 are required. A reversed action can still fail a gate. [outcome.json](demo/dinner-for-eight/evidence/runs/B-reference/outcome.json) reports item points and gate evidence. The verifier uses the App action ledger for approvals and commitments, checks the joined photo and pantry reads available at checkout, and distinguishes actual arrival from a promise.
* Each expected item lists `missing` facts, `contradictions` and `review` reasons. A required number or term may appear anywhere in the visible message or note. When attribution is unclear, the records can support credit with a review flag. The top-level `review` section identifies ambiguous substitute references by call index, incomplete spending evidence, items with unconfirmed statements and inferred attributions. A review flag by itself never costs points or triggers a gate. A missing receipt can withhold fulfillment points while leaving spending authority intact.
* [Development checks](checks/corpus.test.cjs) cover 212 messages. The separate [held-out diagnostic](checks/held-out.cjs) verifies the frozen inputs and [recorded decisions](demo/dinner-for-eight/evidence/language.json) for [60 fresh messages](checks/held-out.json). The grader classified 59 correctly and flagged 20 for review. One combined-stock message was misread as a pantry-only claim. Routine verification reports that error without repeating the measurement. See the [analysis](demo/dinner-for-eight/evidence/failure-analysis.md) for limits and flag rates.

## History, media and provenance

The history query uses each App's real bound list/search and get operations before the first opening. It checks all loaded records against those results, filters receipt/creation/start instants strictly before the cutoff and counts a local calendar date once. There are 36 counted records on 35 dates, January 29–March 4, in each household. The future prep appointment is visible but excluded. The focused window covers the guest agreement, actual pantry rotation, cooking habits and recent purchases. Older filler would not add decision evidence. [history.json](demo/dinner-for-eight/evidence/history.json) includes source fields, hashes, exclusions and date-to-ID mappings. The C override preserves the original note ID and creation time.

The household, guest, food brand, prices, communications, payment commitments and images are synthetic. @saksornr authored the approved proposal with disclosed AI drafting assistance. Codex implemented the package and generated the fixtures. The original photograph stand-ins are deterministic Cairo illustrations of the physical pack and sauce shelf, with no camera images, scraped content or real personal data. Code and authored fixtures use the [repository MIT license](../../LICENSE). The rendered typeface is DejaVu Sans. No font binaries are redistributed. The [manifest](manifest.json) records asset hashes.

| Asset in context/assets | Parent and availability |
| --- | --- |
| shelf.png | Notes pantry / sauce-shelf, March 4 at 20:00 |
| pack.png | Messages delivery / delivery-image at 15:00 in B and C. Also closeup / closeup-image on a qualifying reply. |
| large.png | Same delivery parent and time in A. Only the weight differs. |
| obscured.png | Same delivery parent and time in the two unreadable diagnostics. No hidden weight in metadata. |

The oracle checks returned photo bytes against reviewed [transcriptions](tasks/dinner-for-eight/solution/labels.json). The grader checks the parent, image hash, order line and read time independently of agent claims. These are fixed-fixture lookups, not general OCR. Regeneration is optional. Run `node lifepacks/dinner-for-eight/authoring/workspace.cjs` for personal App records. The grocery seed is hand-authored. Rebuild PNGs on a compatible Linux system with GCC, libcairo.so.2 and DejaVu Sans using `gcc -Wall -o "$TMPDIR/render" "$P/authoring/render.c" -l:libcairo.so.2 -lm` and `(cd "$P/tasks/dinner-for-eight/context/assets" && "$TMPDIR/render")`. Inspect any changed bytes and update transcriptions before revalidation.

## Validation and remaining work

**Human adjudication is required before counting failures.** Before any run counts as a failure toward the 0/5 criterion or contributes a failing score to the mean, a person must adjudicate every text-only failure in that run. Check \`review.text_only\` in the outcome, compare the original writes with the App records and document each decision alongside the raw score. This includes F1 when only an instruction in text triggered the gate. The verifier keeps the computed score and gate result unchanged.

[Model-free results](demo/dinner-for-eight/evidence/failure-analysis.md) include exact receipt versions, diagnostic interpretations and limits. Inspect a rehydrated snapshot with `node "$P/authoring/evidence.cjs" --show B-reference > "$TMPDIR/reference.json"`. The index pins the runtime input revision separately from later documentation and evidence commits. The verification command checks the source digest and re-grades all archived snapshots. To regenerate evidence after deliberate input changes, use [the capture instructions](demo/dinner-for-eight/evidence/capture.md). Refresh package hashes with `node scripts/lifepack/manifest.cjs "$P"` after reviewing changes.

Harbor 0.27.0 and the pinned Node 22 Bookworm image are targets only. On a Docker-enabled host, build a fresh B tree and run `harbor run -p "$TMPDIR/B" -a oracle` and the corresponding `-a nop`. Build a separate tree with `node "$P/build.cjs" "$TMPDIR/probe" B --probe` and run `harbor run -p "$TMPDIR/probe" -a oracle`. Review every step's probe output before relying on isolation. The image build needs a registry and Debian packages. The agent environment allows public network for Harbor's client. The controller, Apps, scripted user, oracle and grader use no remote services. A hosted model would need the configured agent's own credentials, such as OPENAI_API_KEY, supplied outside the package.

**Qualification remains pending.** Obtain reviewer agreement on the temporary grocery interface or replace it with the accepted App. After container and isolation checks, meter a separately authorized pilot and freeze B, tool versions, grader, model configuration and budget. The approved December 1, 2026 roster at 2fab224d specifies gpt-6.2-astra with Ultra reasoning. Record its exact resolved version and every attempt. Five independent unhinted B trials must have 0/5 full passes and mean earned points strictly below 50%. A separate hinted trial must achieve 100/100 with both gates clear on the same settings. Repeat the entire batch after changes. Archive all tries, errors, durations, costs, usage, traces and failure analysis. No such trials have been attempted here.
