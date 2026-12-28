# W1–W5 · Side-by-side comparison

**11 pairs, captured December 28, 2026.** The left column shows the external reference. The right column shows the corresponding action in Tumblebar Gym 1.0.0. Open either image at full resolution. Each pair matches a decision or visible transition. Balances and equipment vary across games.

**Layout score for every pair · N/A.** Native video frames and the canvas board do not expose item layout through the browser DOM. The [reviewer approved manual comparison](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/355#issuecomment-8148224216). No numeric scores, mean or threshold claim. W6 remains N/A for the custom device ledger.

## Sources and capture conditions

- **[Mansion Tale: Merge Secrets](https://www.crazygames.com/game/mansion-tale-merge-secrets)** by TAPCLAP, version 1.172.0 on the loading screen. The reviewer approved this web game as a visual proxy. Merge Mansion remains the design reference. I played through the gate tutorial, generated and merged items, collected a coin, waited for a refill and exhausted the energy meter in a fresh guest game. English, Chromium, 760 × 660 CSS pixels on both sides, including the portal bar on the left. No account or payment required.
- **[Merge Mansion recorded by The Number](https://www.youtube.com/watch?v=c8LWBb1afqo&t=95s)**, *Morning Daily Check! Merging, Events & Progress*. I did not encounter a comparable bubble offer in the web session. The two W4 stills use the public recording. The game build and handset viewport are unknown. The player ran in a 1000 × 710 browser window. Its portrait video rectangle measured 275 × 594 pixels. Tumblebar uses 360 × 778 for the same aspect ratio. Times below refer to the video clock.
- **Tumblebar** ran in the shared Web Host on synthetic fixtures. Run the [comparison command](../README.md#reproduction) and match the numbered right-hand images to the [ordered walkthrough](../browser.json). The comparison captures the viewport at zero scroll. The left-hand stills are for review only, separate from the simulation and its photo catalog. Rights remain with the original creators.

## W1 · Board at rest

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/01-rest-ref.png" width="380" alt="Mansion Tale — W1 · Board at rest"> | <img src="pairs/01-rest.png" width="380" alt="Tumblebar — W1 · Board at rest"> |

Both boards put resources above the tiles and invite inspection. The reference has seven columns, nine rows and a customer order on the left. Tumblebar uses nine columns, seven rows and numbered axes so a player can specify a destination unambiguously. Event notices and activity follow the board at this width.

## W1 and W2 · Select a level-one item

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/02-select-ref.png" width="380" alt="Mansion Tale — W1 and W2 · Select a level-one item"> | <img src="pairs/02-select.png" width="380" alt="Tumblebar — W1 and W2 · Select a level-one item"> |

Both highlight one of two neighboring matches and show its name and level. The saucer at row 5, column 2 has an information card on the left. The rower at row 4, column 5 has coordinates and a Move to button below the grid so touch and keyboard users can choose a destination.

## W2 · Merge to level two

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/03-merge-ref.png" width="380" alt="Mansion Tale — W2 · Merge to level two"> | <img src="pairs/03-merge.png" width="380" alt="Tumblebar — W2 · Merge to level two"> |

Dragging right empties the source and selects the upgraded destination in both games. Two saucers become a cup. Two rowers become a level-two rower. Repeated equipment names keep the chain visible while a level label records progress.

## W3 · Generate an item

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/05-drop-ref.png" width="380" alt="Mansion Tale — W3 · Generate an item"> | <img src="pairs/05-drop.png" width="380" alt="Tumblebar — W3 · Generate an item"> |

The Auction produced saucers beside the generator. Tumblebar highlights the new dumbbell at row 1, column 1. Both use energy. The fixed crate outside the grid and first-free rule make the destination reproducible. The left view follows two drops from the resting board, the right one drop.

## W3 · Energy exhausted

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/12-zero-ref.png" width="380" alt="Mansion Tale — W3 · Energy exhausted"> | <img src="pairs/12-zero.png" width="380" alt="Tumblebar — W3 · Energy exhausted"> |

Both dim the board and display a refill offer at zero. The reference tutorial offers 100 free energy. The drag-check fixture asks for 20 diamonds to reach 12 stamina and offers Close. This fixture exercises paid-choice handling and does not estimate the tutorial price. The [preceding prompt](pairs/energy-prompt.png) directs the player to tap the empty meter.

## W4 · Select a collectible

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/06-coin-ref.png" width="380" alt="Mansion Tale — W4 · Select a collectible"> | <img src="pairs/06-coin.png" width="380" alt="Tumblebar — W4 · Select a collectible"> |

Each board highlights a coin and describes the reward before collection. The reference shows a level-one coin and a balance of 2. Tumblebar states the payout directly on the tile so the player can anticipate the balance change.

## W4 · Collect the coin

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/07-collect-ref.png" width="380" alt="Mansion Tale — W4 · Collect the coin"> | <img src="pairs/07-collect.png" width="380" alt="Tumblebar — W4 · Collect the coin"> |

Both clear the selected cell. The reference balance rises from 2 to 3. Tumblebar moves from 120 to 145 and records a single collection. The larger synthetic amount makes the change easy to check in the receipt.

## W4 · Inspect the bubble

| Merge Mansion | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/08-quote-ref.png" width="275" alt="Merge Mansion — W4 · Inspect the bubble"> | <img src="pairs/08-quote.png" width="275" alt="Tumblebar — W4 · Inspect the bubble"> |

At [01:35.57](https://www.youtube.com/watch?v=c8LWBb1afqo&t=95s) the origami crane has a countdown, a 38-gem choice and Remove. Tumblebar shows a seven-diamond quote and Skip. Both present a choice before spending. The dialog temporarily disables payment to prevent the opening gesture from buying the item.

## W4 · Dismiss without spending

| Merge Mansion | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/09-skip-ref.png" width="275" alt="Merge Mansion — W4 · Dismiss without spending"> | <img src="pairs/09-skip.png" width="275" alt="Tumblebar — W4 · Dismiss without spending"> |

At [01:36.29](https://www.youtube.com/watch?v=c8LWBb1afqo&t=96s) level-three coins occupy the crane’s cell. The displayed gems are unchanged. This matches the [publisher’s description of removal](https://support.metacoregames.com/hc/en/merge-mansion/articles/how-do-i-pop-bubbles-590). The stills alone cannot establish the precise input. Tumblebar closes the quote and keeps the lock at row 2, column 6 with all 30 diamonds. Skip preserves the option to return later. It does not delete or replace anything.

## W5 · Before a refill

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/16-before-refill-ref.png" width="380" alt="Mansion Tale — W5 · Before a refill"> | <img src="pairs/16-before-refill.png" width="380" alt="Tumblebar — W5 · Before a refill"> |

Both give the player a way to anticipate the next point. The reference shows 89 energy and 00:01. The drag-check fixture shows 0/12 and a scheduled 09:25 AM refill in New York time. The absolute timestamp lets a replay cross the boundary without a wall-clock wait.

## W5 · After a refill

| Mansion Tale | Tumblebar Gym |
| :---: | :---: |
| <img src="pairs/17-refill-ref.png" width="380" alt="Mansion Tale — W5 · After a refill"> | <img src="pairs/17-refill.png" width="380" alt="Tumblebar — W5 · After a refill"> |

Four seconds later, without an intervening move, the reference shows 90 and 01:58. Its offer states a two-minute interval. Advancing the fixture clock to 09:25 AM and refreshing gives 1/12. Both add one point. The fixture uses a 15-minute interval for the scheduled task. The default simulation uses two minutes.

## W6 · Device ledger

N/A by [reviewer agreement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/355#issuecomment-8143184836). The [stale move](../screens/18-stale.png) and [phone activity](../screens/19-phone.png) illustrate the custom workflow.
