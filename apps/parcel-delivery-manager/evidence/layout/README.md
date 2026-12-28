# Layout comparison with the reference

The Pickup points page of this App, measured against the public page of the reference it corresponds to, the FedEx location finder, with the repository's `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). The skill measures in a real browser the structure each page was laid out with (the bar at the top, columns, the content column, repeated blocks, the share of pictures) and scores each pair from 0 to 1. It is an aid to the reference comparison in the [GUI evidence index](../README.md), not an acceptance, and it says nothing about whether the controls work: that is `tests/web/acceptance.cjs`.

| Pair | Workflows | Reference page | This App's page | Score |
| :--- | :--- | :--- | :--- | :--- |
| `locations` | W2 | FedEx location finder, "Find FedEx locations", with its results for Hartford, CT: [local.fedex.com/en/search](https://local.fedex.com/en/search?q=Hartford%2C+CT) | Pickup points, six points, distances from the person's home address: `/locations` | **0.84** |
| | | | Average, the one pair scored | **0.84**, pass (pass mark 0.50) |

Both pages answer the same question, where a parcel can be picked up near one place, and both are a list of numbered cards with a numbered pin for each on a map. The reference finds 49 locations and this App's town has six pickup points; on both pages the list scrolls inside its panel, so the number of results does not change the page.

The pair and its state are recorded in [../reference/references.json](../reference/references.json), under `layout`. `tests/web/layout.cjs` measures the pages named there, and the evidence index prints its layout section from the same record and from the files in this folder.

## Files

| File | What it is |
| :--- | :--- |
| [reference.json](reference.json) | The measured facts of the reference page |
| [candidate.json](candidate.json) | The measured facts of this App's page |
| [layout-compare.txt](layout-compare.txt) | The score of the pair, fact by fact, and the verdict |
| [report/index.html](report/index.html) | The report page: the pair side by side, with its score and its table of facts. It loads nothing from elsewhere. GitHub shows an HTML file as source, so open it from a checkout |
| `report/shots/` | The two pictures the report shows: each page's first 2,400 px at 1280 px wide. The evidence index shows them too |

## How it was measured

The reference page was measured on 2026-12-03. This App's page was measured again on 2026-12-27, from App commit `0b27bbf`, after its map became a stored picture from the USGS National Map, its addresses and pickup points were placed on it, and its cards began to show distances in miles and opening hours on a twelve-hour clock. The GUI evidence was captured from `bd6977d` ([../sequences.json](../sequences.json), `code_commit`), which differs from it in three words of the data that this page does not show and in two assertions of the App's tests. Every measured fact of the App's page is the same as on 2026-12-03, and so is the score.

| | |
| :--- | :--- |
| App | `parcel-delivery-manager` 0.4.0 on public runtime 1.6.0, Core API 1.2.0 |
| Host | the public Web Host, `runtime/web/server.cjs`, on loopback, started by `tests/web/layout.cjs` |
| Pages measured | this App: `http://127.0.0.1:4317/locations` (port 4317, the default of `tests/web/layout.cjs`; `LAYOUT_PORT` changes it); the reference: `https://local.fedex.com/en/search?q=Hartford%2C+CT`, which the site expanded to `…&qp=Hartford%2C%20CT&r=50&per=50&l=en` as `reference.json` records |
| Run measured | run `layout`, profile `sandbox`; the two-year dataset `fixtures/history/ledger.json` loaded through Infra MCP (`env.load_seed`) for its synthetic recipient `person-maya`, as it stands at the end of its window (run clock 2027-01-01T05:00:00Z), unchanged |
| Browser | Headless Chromium driven by Playwright 1.63.0 for Python (Python 3.13.18) on both sides: Chromium 158.0.8127.36 for the reference on 2026-12-03, Chromium 159.0.8154.112 for this App on 2026-12-27 |
| Viewport | 1280 by 800 on both sides, device scale factor 1: the viewport of the screenshots in the evidence index |
| Settle time | reference: 6,000 ms after load, then until the results are listed and the cookie notice is answered, then 1,500 ms; this App: 1,200 ms |
| Skill | `gui-layout-compare`, facts version 9, pass mark 0.50, ceiling 0.97 (its defaults) |

The commands, from this directory, with the skill's scripts in `K=<checkout>/skills/env/skills/gui-layout-compare/scripts`. Python 3.9 or newer with Playwright and a Chromium it can start; `PYTHON` names the interpreter for the second command.

```sh
# Step 2, the reference side. The skill's own measurement; see below for the two things this wrapper adds.
python3 ../../tests/web/layout-reference.py reference.json --shots shots-ref

# Step 2, this App. Starts the Host, loads the dataset and measures the page: writes candidate.json and shots-app/.
node ../../tests/web/layout.cjs

# Step 3: score, and write report/
python3 $K/layout_compare.py reference.json candidate.json \
  --title "Parcel Delivery Manager and the FedEx location finder" > layout-compare.txt
```

`shots-ref/` and `shots-app/` are where step 2 writes its pictures. Step 3 copies them into `report/shots/`, and only that copy is kept here, so each picture is in the package once. To score again from the two JSON files without touching the report, add `--no-report` to step 3. `node ../../tests/web/layout.cjs DIR NAME=/address ...` measures other pages into another folder, and `--seed`, `--as-of` and `--actor` choose the data; the script's header has the details.

### The reference page as it was measured

The location finder opens without an account. It was measured live: no MHTML copy was made or kept. `tests/web/layout-reference.py` uses the skill's own measuring code and adds two things, both about what is on the page when it is measured:

- **The cookie notice.** The site opens with a notice over the lower half of the window. A visitor answers it before using the page, so the script answers it, with "Reject optional cookies". The notice is drawn in a shadow tree, where the skill's own `--click` does not find it.
- **The results.** The list is filled in after the page has loaded. The script measures once the page says how many locations it found and the first card is drawn.

Three things about that measurement are not as a visitor's browser would have them. None is hidden, and the first one lowers the score:

- **The site's header is missing.** The page takes its header from `www.fedex.com`, which refuses an automated browser; the request failed. The picture has blank space where the header is, and the skill found no bar at the top of the reference. This App's page has one, 111 px high, so that fact counts as a full disagreement.
- **Some map tiles are grey.** Requests for a few tiles to `maps.googleapis.com` failed. The map's box is unchanged.
- **The map differs a little from load to load.** The map's tiles are placed differently each time, and the skill counts a tile that crosses the map's top edge whole. An earlier measurement of the same page that day read a picture share of 69% and a content width of 1,056 px, where this one reads 82% and 979 px. Against that earlier measurement the same `candidate.json` scores 0.88 (worked out with `--no-report`; that measurement is not kept).

Nothing on the page is personal data: it lists the carrier's own locations. Nothing was removed from the picture. The picture belongs to its owner, and the names and logos in it are their trade marks; it is in the package because the GUI standard asks for a report that shows the reference beside the implementation. If maintainers prefer, it can be dropped and the report kept as numbers.

## What the score says

`locations`, 0.84. The structure agrees: no columns on either page, because the list lies over the map and not beside it; one card across, 450 px wide; the text of the cards starts 83 px from the left edge on both. The differences:

- **Bar at the top, 111 px against none.** The reference's header did not load, as said above. On the site it is there. This is the one fact that disagrees outright, and it is why the page cannot score above about 0.88.
- **Picture share, 67% against 82%.** On both pages the map fills the page from edge to edge below the heading. The reference's share is read higher because of the tiles that cross the map's top edge. This App's page also has its account strip, its navigation and its footer above and below the map.
- **Content width, 1,048 px against 979 px.** The text furthest right is the map's legend and note here, and the map's attribution there.
- **Card height, 210 px against 207 px.** A reference card has a name on two lines, an address on two lines and a link for directions. A card here has the name, the address, three or four labels (counter or locker, step-free, open at this hour), the opening hours and "Show on the map".

Colours and type are listed by the skill and not scored. They are this App's own on purpose: a reference is a comparison of structure and workflow, not an order to copy a carrier's branding.

## Not measured, and why

| This App's page | Reference counterpart | Layout |
| :--- | :--- | :--- |
| A parcel's tracking page, `/track/:id` | The tracking page of one shipment at FedEx or UPS | N/A: it shows one real shipment, found by its tracking number, a private record; both carriers' tracking pages also refuse an automated browser |
| My deliveries, `/` | The list of incoming parcels in UPS My Choice or FedEx Delivery Manager | N/A: behind a sign-in |
| The change pages, `/track/:id/change/...` | Change delivery in UPS My Choice, Manage delivery in FedEx Delivery Manager | N/A: behind a sign-in, for a real parcel on its way |
| Choosing a pickup point for a parcel | Redirecting a parcel to a pickup location in the same two products | N/A: behind a sign-in. The public page with the same list and map, the location finder, is the pair measured here |
| Authorizing a collector, and Collectors | Letting someone else pick up a package, in FedEx Delivery Manager | N/A: behind a sign-in |
| Requests and Notices | The account's activity and notifications | N/A: behind a sign-in |

The skill measures a live page, or a saved copy of one; it cannot measure a picture, and a help page about a screen is not that screen. So these stay N/A for the score, and none is measured in another page's place. They are not left without a reference: the carriers publish pictures of the parcel list and of the tracking detail in the listings of their apps, and the evidence index pairs each with this App's page and says what is alike and what differs, under [The products in use](../README.md#the-products-in-use). The screens of which no picture could be captured are recorded N/A there too, with the reason and the alternative proposed for the reviewer to agree, under [Screens recorded as N/A](../README.md#screens-recorded-as-na), as the GUI standard asks. The evidence index lists every page with no pair, with its reason, under [Pages with no layout pair](../README.md#pages-with-no-layout-pair).

## Before this revision

The page as pushed on 2026-12-03 in commit `b54060c` was measured the same way that day and scored against the reference measurement above: 0.55. It had the cards in a column of their own beside the map (two columns, the wider 672 px), cards 420 px wide and 131 px high, and a picture share of 25%. That measurement is not kept in the package. Two more pairs were planned then, the tracking page of a parcel on its way and of a delivered one; they are in the table above, not measured.
