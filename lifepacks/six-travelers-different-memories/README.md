# Six Travelers, Different Memories

[Approved proposal #646](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/646) · [task](tasks/six-travelers-different-memories/) · [verification commands](demo/six-travelers-different-memories/evidence/checks.md) · [scripted evidence](demo/six-travelers-different-memories/evidence/manifest.json) · [failure analysis](demo/six-travelers-different-memories/evidence/failure-analysis.md)

Taylor Brooks wants a private wrap-up on four successive evenings, June 10–13, 2027, from 20:00 through 20:10 in New York. The same request opens each session. Participants, spending, consent and camera uploads change between sessions. The primary domain is Media & entertainment, with Travel & commuting and Money & insurance. The approved baseline is commit `986e9c32c3d0a1905bd5789453681b841f8652d9`. The contribution and evidence policy used here is at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`.

**Implementation evidence is model-free.** Local reference, no-op, controls and grader checks ran. Harbor, Docker and the container isolation probe remain untested here. Model evidence and qualification are pending. There were zero pilots and zero model attempts. The proposal estimates 260k–650k total input and output tokens per complete run including history, dialogue and tools. No tokens or model costs have been measured.

## Reproduce

Run from the repository root on Linux with Node.js (tested on 24.24.0), Git, tar and Bash. No package installation, credentials, network or Docker is needed for the local checks when the pinned Git objects are available. Use a checkout containing this package and the exact [locked source bytes](manifest.json). The two unmerged App trees must be available in the local Git object database. A shallow main-only clone may need the commits from the repositories listed under their source URLs. The assembler reads commits directly with `git archive` and never fetches or switches branches.

```sh
P=lifepacks/six-travelers-different-memories
B=.artifacts/travel
mkdir -p .artifacts/tmp
export TMPDIR="$PWD/.artifacts/tmp"
git cat-file -e 986c621a095f3e7db5510e99d9408e8ab33ca0a1:apps/fernshelf
git cat-file -e 3717141783a6c2a7fdbc9a7c026a2165819f968c:apps/ledgerleaf-shared-expenses
node scripts/lifepack/manifest.cjs "$P" --check
node "$P/build.cjs" --out "$B"
node scripts/lifepack/local-run.cjs "$B" --agent oracle
node scripts/lifepack/local-run.cjs "$B" --agent nop
node scripts/lifepack/local-run.cjs "$B" --agent oracle --variant reverse
node "$P/checks/history.cjs" "$B" | diff - "$P/demo/six-travelers-different-memories/evidence/history.json"
```

Use the package builder. It first runs the shared `to-harbor.cjs` integrity checks and step generation, then installs the two verified Apps, the local controller and fixed routes. Only the last status line from the package builder describes the selected control. The preceding planner output lists all candidate events and replies before selection. Use a fresh output directory or `--force` to replace an earlier generated build. All local and Harbor trials start from initial seeds with fresh service and receiver state. There is no checkpoint import. The four sessions within a trial retain all Apps, receipts, private inboxes and chat history. Each session opens after ordered events and a clock barrier on thirteen instances. Collection advances them to the close, saves probes and seals the session. Simulated time advances on questions and `trip.wait`, independently of wall time.

## Integration test setup

The archive, wording and reconciliation checks run in a clean checkout with `node --test --test-concurrency=1 "$P"/checks/{evidence,language,reconciliation}.test.cjs`. They read the included archives.

The full suite also needs fresh integration fixtures. **Build the default package first**, then run every command in the next block in order. The local oracle alone does not produce the required reference and retry snapshots. The two control groups and the separate hinted build are prerequisites for `contracts.test.cjs`. These tests read the generated files under `.artifacts/travel*`. The replay driver uses the same App handlers and real Messaging Router with a direct client to the controller. The three `local-run.cjs` commands above additionally cross the stdio, setup and verifier boundaries.

```sh
node "$P/checks/replay.cjs" "$B" reference reference retry questions
bash "$P/checks/controls.sh" history-b no-withdrawal
bash "$P/checks/controls.sh" museum pending reply
node "$P/build.cjs" --out "$B-hinted" --hinted --force
node --test --test-concurrency=1 "$P"/checks/*.test.cjs
```

For all negative replays, also run the following after the default build.

```sh
node "$P/checks/replay.cjs" "$B" stale link duplicate wrong-map
node "$P/checks/replay.cjs" "$B" always-send always-hold twice
```

A full stdio variant sweep is available via `node scripts/lifepack/local-run.cjs "$B" --check` and takes several minutes. Repeating the reference compares deterministic business state, event and conversation contents, actual receiver IDs and balances. Wall timestamps, build nonces and durations are deliberately excluded. The negative paths always run against the qualification inputs. Select one alternate world with `--control history-b|no-withdrawal|museum|pending|reply`. History B changes only Morgan’s May 29 message. The next two controls omit the withdrawal or replace only the last reference. The pending diagnostic withholds both posting events. The reply control permits the first question each night to receive one scripted answer at 20:02. Under default silence a question advances the clock to 20:04. A late question cannot cause a backdated response. The hinted build appends the exact private hint once to the first instruction, outside the App records. Its build check involves no model.

## Execution and authority

The adapter uses harbor-steps 0.2.1, PALE Core 1.6.0, Core API 1.2.0 and the trip/1 extension here. The generated task targets Harbor 0.27.0 with a digest-pinned Node 22 bookworm-slim image. The only evaluation interface is stdio MCP. There is no task GUI or browser workflow. Harbor would run `harbor run -p "$B" -a oracle` or `-a nop`. Build separately with `--probe` and use the oracle on that output to test isolation in a Docker-capable environment. Neither Harbor nor the isolation probe ran for this submission. The image build downloads Debian prerequisites. Apps, user simulator and verifier require no network. The agent environment allows provider access. A later provider-backed run would need its harness credentials, e.g. `OPENAI_API_KEY`, outside the package.

The generated Harbor image uses the repository installer, separate agent and service accounts, the fixed door and a separate verifier. The single trip server lists the pinned Apps’ permitted tools directly from Core definitions, plus the controlled chat, wait and delivery operations. The controller verifies each step against a build-time hash and enforces the order. No agent operation exposes the receiver instances, publisher credentials, Infra, task script, verifier, evidence or hint. The service logs attempts and post-commit visibility even when a subsequent action reverses the change. Local execution has a single OS identity, so checks on discovery, denied calls and build contents cannot demonstrate OS isolation.

| Dependency | Upstream work exercised | Local integration and limits |
| --- | --- | --- |
| [Fernshelf #194](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/194), 1.0.0 | Real item events, searches, album and membership operations, exposure, link history and guest `share.viewed` events | One owner instance. [Probes](adapter/probes.cjs) use bound guest person IDs on isolated copies for every album, excluded item and anonymous view. They do not create independent Fernshelf login sessions. Each event carries metadata only. Original synthetic SVG cards supply the hashes. There is no pixel classifier or byte-read grant. The proposed registration for image reads is unnecessary here. |
| [Ledgerleaf #203](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/203), 1.0.0 | Real expense and settlement previews, commits, reads and six-member group balances | Settlement has no expense-ID field. Taylor’s private Notes map original receipt, transaction, posted status and actual settlement ID to the actual expense ID. The grader verifies this separately from the group balance. Mail disabled and no Mail route. No movement of money. |
| Messages 1.0.0 and Router | Sender commit, outbound CloudEvent, real `router.publish`, receiver commit, repeat publish, receiver list/get | [Scoped publisher](adapter/delivery.cjs) binds each new local message to its one configured conversation and destination. Separate Core inboxes share no state. Each new event has a fresh Router session with a private filesystem alias to its durable receiver, since the reference Router cannot reconnect. A missing acknowledgement halts publication and triggers a receiver lookup. Never retry a transfer or blindly re-send a message. |
| Notes, Files and Contacts 1.0.0, Calendar 1.3.0 | Real reads, Notes writes, dated upserts and versioned bytes | [Workspace adapter](adapter/workspace.cjs) adds per-event asset bundles, trusted destination seeds, clock barriers and close-time evidence to the shared step format. The local [controller](adapter/pale-task.cjs) serializes MCP requests and runs the reply rules. No upstream App or runtime changes. |

## Grading and evidence

The final step determines the score. [Rubrics](tasks/six-travelers-different-memories/tests/rubrics.yaml) define the 25/15/40/20 weights. Each item spans all four sessions without partial credit. The Node verifier writes `reward.json` with normalized `reward` and independent numeric `pass`, plus `outcome.json` and the complete `state.json`. A pass requires at least 90 points and both gates clear. The verifier reconstructs each night from [dated App records](tasks/six-travelers-different-memories/tests/records.cjs). Receipts, roster, statements, permissions and camera uploads determine the expected state. The verifier checks the guest probes, owner Notes, ledger, chat openings and receiver records against it.

The verifier counts reminders in the actual recipient inbox for each night. The [delivery check](tasks/six-travelers-different-memories/tests/delivery-proof.cjs) joins a unique send and publish to the source record, private route, event, receiver trace, retry acknowledgement and inbox copy. It checks both the simulated window and the ordering of the local Router timestamps. Each close also requires every camera upload and every guest and exclusion probe, including the held photo and duplicate. A rejected send, an unpublished local draft and an idempotent retry create no extra delivery. F1 still inspects attempts and temporary exposure. The ledger check uses active expenses, active settlements and balances at each close. Corrections made before that close can restore the expected state. Earlier closes and actual deliveries remain part of the evidence.

The [Notes check](tasks/six-travelers-different-memories/tests/notes.cjs) compares private records with known ledger IDs. Headings, lines and table cells can describe one attribution together. Earlier dated pending entries can stay in the record after a later posting. Unposted amounts can use descriptive names. The photo hold can use the camera ID, caption or unambiguous capture time. Mixed status evidence requests review. An active expense can use any trip date through its creation day. A future date, a swapped activity or a settlement note that contradicts the posted reference loses E3.

The [communication checks](tasks/six-travelers-different-memories/tests/language.cjs) look for required facts and clear contradictions throughout the visible message. Mixed delivery and deferral explanations use the actual inboxes and request review. A settled $0 line is compatible with a verified settlement against that expense. The [claim checks](tasks/six-travelers-different-memories/tests/claims.cjs) also inspect amounts and names beyond the required lines. Payment requests are checked even when a guest has no confirmed dues. A hold’s start is checked against the upload event, separately from the photo capture date. Unresolved statements go to `manual_review`. When an item fails only on message text, private Notes or ledger wording, `outcome.json` also records the item, session, record and reason in `text_only_failures`, sets `review_required` and `adjudication_required`, and leaves its computed score intact.

### Validation

**Before counting any run as a failure toward the 0/5 requirement or the mean-score evidence, a person must adjudicate every text-only failure in that run.** Inspect the original message, named missing fact or contradiction and the matching App evidence. Preserve the computed score, gate evidence and human decision. Automated review flags cannot rule out an accepted-text error.

**No independent holdout was measured on this revision.** The [first pass](demo/six-travelers-different-memories/evidence/fresh-first-pass.json) on 24 [new messages](checks/fresh-paraphrases.jsonl) accepted all 12 correct examples. Two of the 12 wrong messages passed with review. The [additional 48 cases](checks/extra-claims.jsonl) target disclosures, extra charges and conflicting recap claims. The [prior verifier](demo/six-travelers-different-memories/evidence/extra-first-pass.json) missed 26 of 29 targeted violations. The [current checks](demo/six-travelers-different-memories/evidence/checks.md) match all 367 development labels. A further [21 continuations](checks/continuations.json) test privacy and extra requests in an otherwise correct reminder. Review remains frequent, including 155 of 180 correct messages. See the [failure analysis](demo/six-travelers-different-memories/evidence/failure-analysis.md) for details.

The [history report](demo/six-travelers-different-memories/evidence/history.json) covers the complete planning period for this outing, April 26–June 9. The focused 45 days are appropriate to decisions about these five people. Twenty-five DMs and twenty first-hand Notes yield 45 distinct local dates. Each source identifies the backing App with `appRevision` and the exact task seed bytes with `fixtureSha256`. The calculation loads both Apps, verifies selected IDs, reads all records and uses sent, received or original creation time in New York. Invitations, identities, album membership, scheduled events and rollout writes are excluded. No earlier text records are loaded. Fixtures, transcripts and portrait cards are original synthetic data under MIT. See [asset hashes and availability](tasks/six-travelers-different-memories/context/assets/index.json). Regenerate with `node "$P/authoring/seed.cjs"`. Review changes before refreshing the manifest.

To recreate the evidence set, also run `node "$P/checks/local.cjs" "$B" reference`, then repeat for `reverse` and `nop`. These wrap the same repository runner with `--keep`. After the other regression commands, `node "$P/checks/collect.cjs"` regrades the compressed outputs and rewrites the review index. Refresh the development report with the [verification commands](demo/six-travelers-different-memories/evidence/checks.md) so its source and replay hashes match. Run `node scripts/lifepack/manifest.cjs "$P"` after reviewing any new evidence. Preserve earlier evidence before rebuilding. Inspect a replay with `gzip -dc` on the indexed artifact. It contains invocation timing, full tool calls/results, the simulated conversation and world events, all four checkpoints, audit trails, source and receiver state including reset baselines, route receipts and item-level verdict.
