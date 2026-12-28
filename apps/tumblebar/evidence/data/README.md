# Data, timing and photographs

## Public anchors

The following pages were consulted on 2026-12-27. These are published rule observations and release metadata. No player record, reference artwork or original screen capture is included.

| Source and represented version | Fact used | Transformation |
| --- | --- | --- |
| [Producer guide](https://tipsandtricksfor.com/merge-mansion-tips-and-tricks-guide/), November 2026 guide identified in the plan | A producer can supply related families, and equal items progress through levels | Six gym chains with eight levels, a cyclic sequence and a synthetic first-free-slot rule |
| [Energy guide](https://gamingroute.com/merge-mansion-free-energy/), checked by its author on 2026-11-04, and [energy support](https://support.metacoregames.com/hc/en/merge-mansion/articles/where-do-i-buy-extra-energy-109), undated live help | One energy every two minutes to 100. Empty energy opens a purchase opportunity. The guide describes five gems for the first 100 and a daily doubling ladder, with conflicting reports about a ceiling | One point per crate tap. Default cap 100 and interval 120 seconds. The provisional simulation doubles from five until the account's local midnight, with no price ceiling. Refill clamps to the cap |
| [Bubble support](https://support.metacoregames.com/hc/en/merge-mansion/articles/how-do-i-pop-bubbles-590), undated live help | A premium-currency choice can claim a hidden item | A synthetic seven-diamond lock price and nonspending Skip. No ad system |
| [Release history](https://apps.apple.com/zw/app/merge-mansion-mystery-story/id1484442152), 26.09.01 on November 3 and 26.10.01 on December 15, 2026 | Seasonal update context | Original autumn and winter themes. All actual windows come from simulated dates, independent of release dates |

Direct observation of offers and timed reference play remains open. The twelve-point cap, fifteen-minute refill, twenty-diamond starting price in the drag example, rewards, costs for locks, play probabilities and visit lengths are synthetic. No game purchase was made.

## Replaying historical accounts

[months.json](months.json) describes three private, entirely synthetic partitions under [fixtures/history](../../fixtures/history). The reporting window spans January 1, 2025 through December 31, 2026 in America/New_York. The load clock is the following local midnight. The generator includes simulated dates after collection. It counts each session once by the local date of its start. Missing or invalid timestamps fail generation. Session IDs are unique within an account. The union of dates across accounts contains 532 days and 943 sessions. No observed personal records contribute to these totals.

| Account | Sessions | Active dates | First and last dates | Empty months | Longest visit |
| --- | ---: | ---: | --- | --- | ---: |
| Ellis | 435 | 367 | 2025-01-01 to 2026-12-30 | None | 510 s |
| Robin | 262 | 236 | 2025-01-03 to 2026-12-31 | August 2025 | 441 s |
| Sage | 246 | 193 | 2025-01-01 to 2026-12-30 | March 2026 | 400 s |

The [generator](../../scripts/history.cjs) uses deterministic draws seeded by 3551, 3552 and 3553. The profiles vary visit frequency and time of day. A second visit is possible. Weekend bursts last longer. Each account gets 24 windows with jittered starts, different boards and crate sequences. A phone or tablet event plays a bounded action on the current board. Desktop operations also collect rewards, skipping drinks at full stamina. This correction changes which actions are possible and which random draws are used. The previous 948-session history included wasted drinks. The generator pins each season to its original random state at entry (from the e79897da replay) so changes within one event leave later starting layouts intact. Use the new partitions and hashes together. All play uses the package handlers in memory. Full Core loading and querying are tested separately. No history session spends diamonds.

The report gives actual dates, lengths, gaps from the previous session, merges, stamina spent, last stored counters and seed, binding and ordered-log hashes. Gaps across months are assigned to the later session. Passive refill is projected at read time. Two planned long breaks remain visible. Repeated adjacent monthly counts are flagged for inspection. No constant lengths, fixed gaps or impossible spending were detected by the generator checks. These checks do not establish realistic human pacing.

From the checkout root, reproduce the exact seeds and report, or export the history prefix strictly before a task's first instant.

```sh
node apps/tumblebar/scripts/history.cjs --check
node apps/tumblebar/scripts/history.cjs --export .artifacts/gym-prefix 2026-05-16T09:10:00-04:00
node --test apps/tumblebar/tests/history.test.cjs
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/tumblebar
```

The export directory includes separate traces. Load only the selected account JSON and matching binding, with the cutoff clock. The live App log starts empty. Session summaries, archived layouts, current counters and notices survive import. This keeps the load well below the public transport limit. Full trace replay is available by exporting with the exclusive cutoff `2027-01-01T05:00:00Z`. The test verifies the source hashes, exact ordered prefix, all three loads, all returned sessions and notices, writes and reset. The private data checker operates at account level. It does not validate image licenses or the published tuning observations.

## UI photographs

[Credits](../../assets/credits.json) list file pages, Commons author fields, licenses, links, thumbnail URLs, retrieval dates, dimensions, byte sizes and SHA-256 values. The [catalog](../../contribution/assets.catalog.json) binds the same bytes to the package surface. The browser's Photo credits section provides the attribution links. Media are cached locally. No network is required for play.

The bundle holds 52 distinct Commons JPEG thumbnails, downloaded without further edits. There are 10 CC0 1.0, 30 CC BY 2.0, four CC BY 3.0 and eight CC BY 4.0 files. Total size is 242,596 bytes, with a largest file of 7,327 bytes. Each dimension is at most 128 pixels. A locked item reuses its underlying equipment picture. The drink is illustrated by lemonade and the stamina bubble by soap bubbles. Some equipment is shown in use or in context. The level labels define progression. The follow-up replaced ten photos across rowing machines, jump ropes, treadmills and mats. On December 28, the second follow-up replaced levels 3 and 8 of the jump rope chain and adjusted framing at levels 3, 7 and 8. The full set was inspected at thumbnail and board scale. Commons metadata for all 52 files matched the credited author and license links. Independent human review remains open.

## Comparing the December 27 review baseline

The [replay comparison](review-replay.json) includes both revisions' seed and trace hashes. The former generator collected the first reward even at capacity. The baseline contains 37 drink collections that added no stamina. The corrected generator skips ineligible drinks when choosing a target. This can leave a cell occupied, change the next eligible move and change whether the generator draws a random number for a reward. Later visit lengths and even which dates have visits can consequently diverge within a season. Sessions are counted from the resulting play. The net change of five fewer sessions does not represent five removed records.

| Scope | Sessions, before → after | Active dates, before → after | Full drink uses, before → after |
| --- | --- | --- | --- |
| Ellis | 426 → 435 (+9) | 364 → 367 (+3) | 14 → 0 |
| Robin | 270 → 262 (−8) | 239 → 236 (−3) | 14 → 0 |
| Sage | 252 → 246 (−6) | 201 → 193 (−8) | 9 → 0 |
| All accounts, union of dates | 948 → 943 (−5) | 527 → 532 (+5) | 37 → 0 |
| Before May 16, 2026 at 09:10 EDT | 641 → 642 (+1) | 358 → 361 (+3) | Full-window check only |

Both revisions cover 72 account-months with the same two empty months. For each account the 24 unsigned integer states in `scripts/history.cjs` came from the old generator immediately upon entering `windowAt(n)`, before drawing equipment or drops. The initial account seeds, clock and event schedule are unchanged. The pin at each boundary prevents a changed draw in January from regenerating the inputs for every later season. Only the random stream restarts. Counters, completed sessions and archived boards still flow through the normal event handler.

The following steps reproduce the observation in a disposable archive from the checkout root. The added line records the existing integer without consuming a draw. The [comparison driver](compare.cjs) replays both versions with their own handlers, verifies each recorded report and trace, counts full drink uses against a pre-action read and checks equality of all pins, starting boards, drops, notices and empty months. The stored result includes no live state or individual action trace.

```sh
temp=$(mktemp -d)
git archive e79897da34b593fe1738b98397f8f23ff1331b88 apps/tumblebar | tar -x -C "$temp"
base="$temp/apps/tumblebar"
node "$base/scripts/history.cjs" --check
sed '/function windowAt(n) {/a\    (profile.windows ??= [])[n] = random;' "$base/scripts/history.cjs" > "$base/scripts/observed.cjs"
node apps/tumblebar/scripts/history.cjs --check
node apps/tumblebar/evidence/data/compare.cjs "$base" > "$temp/result.json"
diff -u apps/tumblebar/evidence/data/review-replay.json "$temp/result.json"
```
