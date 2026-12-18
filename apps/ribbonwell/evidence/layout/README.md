# Layout comparison

Measured with `pale-env:gui-layout-compare` (`skills/env/skills/gui-layout-compare`, on `main` at `40393ae`). Each side is laid out in a real browser and the structures are compared; nothing is judged from screenshots.

**Result: average 0.89 over five pairs, pass (mark 0.50).** Measured again on 15 December 2026 (UTC) after the links to product pages were removed; it was 0.90. Only `own_list` moved (0.82 to 0.81): its content width now measures 1161 against the reference's 1077, where it was 1082. Every workflow's main page is measured; none is N/A.

Not measured again after the re-review of 17 December. The scores and the Ribbonwell pictures in `report/` predate that round: the `others_list` picture still shows an old claim note, and the closed account panel is now also hidden (`visibility: hidden`, `inert`), which may change how the tool reads the right-hand rail described below. The current page is shown in `../screens/`.

| Pair | Workflow | Reference page (Giftster, signed in) | Ribbonwell page | Score |
| :--- | :--- | :--- | :--- | ---: |
| `group` | W1 groups and members | a group's page, Members tab | `#/home` | 0.98 |
| `own_list` | W2 the member's own list | My Lists, one list | `#/lists/lst-priya-family` | 0.81 |
| `others_list` | W3 shopping from someone's list | Shop For, a member's list, one item held | `#/lists/lst-tomas-family` | 0.79 |
| `shopping` | W3 the shopping list | Shop For, My Shopping List | `#/claims` | 1.00 |
| `draw` | W4 starting a name draw | a group's Secret Santa tab, "Start a Secret Santa Draw" | `#/exchanges/new/grp-family` | 0.89 |

## How the reference was measured

The reference pages exist only after sign-in, and the site answers an automated browser with a bot check. They were therefore measured in a signed-in Chrome session, on 2 December 2026:

- **Account.** A Giftster account with content made up for this purpose: the group "Maple Street Family", two child accounts with a wish list each, one list of the account holder, eleven invented items and one reservation. No invitation was sent and no draw was activated.
- **Viewport.** Each page was loaded in a same-origin frame of 1280 × 900 CSS pixels, so the site served its desktop layout at the viewport of the screenshots.
- **Facts.** The `FACTS` function of `scripts/layout_facts.py` was evaluated in that frame, unchanged, and its result is the page's entry in `reference.json`.
- **Pictures.** `report/shots/ref-*.jpg` are captures of that frame: the first screen of each page, scaled to 1280 × 900. The account holder's photo, name and email address are covered with grey boxes. Nothing else is changed.
- **Not committed.** No saved copy of the reference pages is in the repository. The page addresses in `reference.json` open only for the account that owns them.

Ribbonwell was measured with the skill's own commands, again on 11 December 2026 after the third review:

```sh
node runtime/web/server.cjs --app ribbonwell --registry apps/ribbonwell/registry.json --run layout --profile sandbox --port 4625
S=skills/env/skills/gui-layout-compare/scripts; H=http://127.0.0.1:4625
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --settle-ms 2000 --shots shots-app \
  --first "<access link printed by the Host>" others_list="$H/#/lists/lst-tomas-family" own_list="$H/#/lists/lst-priya-family" \
  shopping="$H/#/claims" group="$H/#/home" draw="$H/#/exchanges/new/grp-family"
python3 $S/layout_compare.py reference.json candidate.json --title "Ribbonwell and the original" --report report > layout-compare.txt
```

| | |
| :--- | :--- |
| App | Ribbonwell 1.0.0 at the implementation commit named in the PR's submission comment |
| Host | `runtime/web/server.cjs`, runtime 1.6.0 |
| Browser | Chromium through Playwright (Python) for Ribbonwell; Chrome for the reference |
| Viewport and settle time | 1280 × 900 on both sides; 2000 ms for Ribbonwell, 3000 ms after load for the reference |
| Account | `ribbonwell-priya`, the synthetic account of `fixtures/minimal.json`, at the fixture clock. A new run, no writes. |

## Files

- `reference.json`, `candidate.json`: the measured facts of each side.
- `layout-compare.txt`: the scores and the structure tables.
- `report/index.html`: the report page with both pictures of each pair. Open it from a checkout.

## Reading the tables

- **What agrees.** The top bar is 96 px on both sides. Both pages have a left column of 304 px for people, groups or exchanges, and the page itself to its right as a banner, a toolbar and rows.
- **The "side rail 304 right" row.** Both sites keep an account panel off the right edge of the window until the account name is pressed. The tool reads that panel as a rail on the right. Because of it, the tool does not compare the rows and columns of either side, so these scores rest on the top bar, the panel and where the text sits. The pictures in the report show the rows side by side.
- **Picture share, 0 against 9% on the two list pages.** The reference draws its banner with a background image. Ribbonwell's banner is a color with a CSS pattern, and its pictures are inline icons and initials avatars, which the tool does not count. Kept: the App ships no image files.
- **Content starts at 32 against 78 on `draw`.** Ribbonwell's left column lists the exchanges of every group with their dates, so its text starts further left than the reference's two short buttons. Kept: the list is how a member reaches an exchange.
- **"More alike the reference page shopping".** The three list pages of the reference share one frame, so the tool notes that a pair is close to a neighbouring page too. Each pair is the same page on both sides, as the pictures show.

Differences that are meant: Ribbonwell's own name, colors and wording; four sections in the bar instead of three, because the shopping list and the exchanges have their own; no product photos, since the reference rows in this state have none either; and the owner of a list never sees claims, which the page says on every row of the own list.
