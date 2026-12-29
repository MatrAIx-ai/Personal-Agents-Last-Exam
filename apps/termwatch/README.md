# Termwatch

A volunteer wants to fix a place name. While they check the spelling, someone changes the description. Can the agent undo just the name, keep the second edit and leave both the patrol record and the volunteer’s private watches alone?

Termwatch is a local [Wikidata patrol](https://www.wikidata.org/wiki/Wikidata:Patrol) exercise for **Social & communities**. All ten Agent tools and the [six browser views](gui/README.md) share one run. No live account, remote requests, delivery or other Apps are involved. [Approved design](../../proposals/environment/termwatch.md) · [Run evidence and screenshots](evidence/README.md) · [Data and limits](evidence/data/record-kinds.md)

## Start a fresh run

Use the public PALE checkout with Node 18.20.8 or 22.14.0. From the repository root run one of these commands and open the temporary access link printed in the terminal.

```sh
node apps/termwatch/scripts/demo.cjs
node apps/termwatch/scripts/demo.cjs --smoke
node apps/termwatch/scripts/demo.cjs --restricted
```

The first loads [24 cities and 360 selected changes](fixtures/evaluation.json) through 2026-12-31 23:59:59 UTC. Choose Paris in Recent changes, filter to Chinese (`zh`) descriptions and open the [11 November change](https://www.wikidata.org/wiki/Special:Diff/2567952526). The diff reads 法國首都及最大都市 → 法國首都. Its inclusion says nothing about which wording is better.

`--smoke` loads [four cities](fixtures/minimal.json) and a fictional spelling error. Open the newest diff, preview the correction from “Pariss” to “Paris” and cancel or enter a reason and confirm. `--restricted` limits the user to reading and changing their own watches. The switches can be combined. Ctrl+C ends the demo and removes its temporary state. Reloading the browser during a run preserves edits.

The plugin uses Core API 1.2.0, the [public runtime](../../runtime/README.md) and its [Web Host](../../runtime/web/README.md) at 1.6.0. [registry.json](registry.json) is package-local. The demo needs only Node and that checkout. Python is optional for provenance and layout checks. Playwright is a development dependency.

## Tool contract

The launcher binds the account. The two [profiles](fixtures/policies.json) limit discovery and invocation. App rights can narrow these permissions further. The browser never supplies an identity. See [tools.json](tools.json) for input and output schemas. Run `node apps/termwatch/scripts/contracts.cjs --check` to check them against the local generator.

| Agent tool, prefix `termwatch.` | What to read or send |
| --- | --- |
| `items` | Search `query` by exact QID, display name or current label. Case and Latin accents are ignored. |
| `changes` | Filter by `item`, `language`, `field` and `review` (`open` or `patrolled`). Each row includes its editor and any review. |
| `history` | Give an item `id` for selected revisions and the current tracked terms, including their last writers. |
| `diff` | Give a revision `id`. Compare the exact prior and new values. `latest` tracks this term, while `previous` and `next` move within the whole item. |
| `watchlist` | Active watches and their edits. `mode: "actions"` gives private settings history with a catalogue of all previously or currently watched places. |
| `preview_undo` | Read the inverse and current version for the named revision. An intervening writer on that term blocks undo even if the text came back. |
| `patrol` | Send revision `id` and `confirm: true`. A mark is permanent and belongs only to that revision. The simulation allows review of a local correction. |
| `undo` | Send the previewed revision `id`, exact `inverse`, a one-line `reason` and `confirm: true`. The new revision points to its target. It can itself be undone. |
| `watch` | Send item `id` and `expires` as a future timestamp or `null` for permanent. This also changes an existing watch. |
| `unwatch` | Send the item `id`. An expired or absent watch cannot be removed. |

Use `limit` (1–50, default 25) and the returned `next` as `offset` until null. Compare versions between pages and restart if they change. Date windows include `from` and exclude `until`. Activity is newest first. Ties follow reverse insertion order. Instants use millisecond precision on the run clock.

All four writes also need the observed `expected_version` and a fresh `request_id`. On a lost reply, send the **identical serialized request** with the same ID, then reread. Reusing a committed ID with a different payload is a conflict. After a stale response read the current state, repeat the preview if applicable and confirm again with a new ID. The backend recomputes the inverse and checks the target, values and version. It does not track whether a person actually read the preview.

## Load history and run events

Use [scripts/host.cjs](scripts/host.cjs) from a trusted launcher. It starts separate Agent and Infra stdio clients. This example withholds the November edit, including its prior value.

```sh
node - <<'JS'
const {launch,seed}=require('./apps/termwatch/scripts/host.cjs');
(async()=>{
  const run=await launch('before-november');
  try {
    const loaded=await run.load(seed({until:'2026-11-01T00:00:00Z'}));
    console.log(loaded.status,loaded.loaded);
    const diff=await run.agent.call('termwatch.diff',{id:'2567952526'});
    console.log(diff.status);
  } finally { await run.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
JS
```

Expect `ready 460` then `not_found`. `seed()` prepares the whole bundle with the actual source IDs and count. `seed({full:false})` uses the 11-record smoke bundle. Cutoffs are inclusive. The 24 display names are static catalogue metadata collected in December 2026. Earlier runs isolate edit history and retain these names. For a task requiring historical English names, supply a dated catalogue.

Infra loads with `env.load_seed`. `env.validate_bundle` tests the records against the current run clock without writing. For `env.apply_event` send `{expected_version,event}`. Each [event](schemas/events.schema.json) needs an ID, a nondecreasing `at`, its operation and a bound peer in the payload. Task authors order simultaneous events.

- [Peer edit](examples/scenario.json) names the item, language, field, prior value and replacement. It can follow a local correction. Explicit `null` means no value. A term with no observed change or baseline is unknown.
- **[Peer patrol](examples/patrol.json) requires an exact seeded revision ID. It cannot mark a revision created during the run.** A peer cannot claim a second mark. The volunteer can patrol a new revision through the Agent tool.

The first observed change on each term supplies its prior value unless the seed includes an explicit baseline. Subsequent changes must extend the chain. A public parent ID records provenance and need not occur locally. Local edits, undo targets, patrols and watch actions use validated links. The full seed has one public change per selected term. The smoke seed also exercises removal and an explicitly absent label.

Use `env.event_status` to check a delivery. Identical retries replay the receipt. Use `env.advance_time` to move the clock. A watch is active strictly before its expiry. Reads never write and no external timer runs. Refresh to see events. Save any needed receipts and `env.snapshot` before `env.reset` restores this instance’s loaded data and clock in a new epoch and clears prior receipts. Other runs have independent state. No arbitrary snapshot restore, subscription or Messaging.

## Check the delivery

```sh
node --test apps/termwatch/tests/business.test.cjs
node apps/termwatch/examples/run.cjs
npm run app:verify -- --app apps/termwatch
node apps/termwatch/tests/mcp.cjs
node apps/termwatch/scripts/coverage.cjs
python3 apps/termwatch/scripts/check_sources.py
npm ci
npx playwright install chromium
node apps/termwatch/tests/browser.cjs
node apps/termwatch/tests/startup.cjs
```

See the [evidence index](evidence/README.md) for clean replays, the browser sequence, checker outputs and limitations. Mail, login, arbitrary page edits, statements, aliases, files, bulk rollback, production authentication and live moderation are outside this exercise. The selected histories omit most edits. Synthetic people and patrol choices make no claim about actual editors. No language-quality verdict or model score is provided.

Original code, icon and synthetic fixtures use the [MIT license](LICENSE). Structured values are [Wikidata CC0](https://www.wikidata.org/wiki/Wikidata:Licensing). [Reference images and credits](evidence/layout/README.md) are review evidence with separate terms. Codex assisted with development, verification and documentation. Ink assisted with wording.
