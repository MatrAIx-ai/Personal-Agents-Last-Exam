# Layout comparison with the reference

**Status: incomplete.** This App's three pages are measured. The reference pages they are paired with are not captured yet, so no pair has a score and there is no report page. Nothing here stands in for a reference page.

The measurement is made with the repository's `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). It measures in a real browser the structure each page was laid out with (the bar at the top, columns, the content column, repeated blocks, the share of pictures) and scores each pair from 0 to 1. It is an aid to the reference comparison in the [GUI evidence index](../README.md), not an acceptance, and it says nothing about whether the controls work: that is `tests/web/acceptance.cjs`.

| Pair | Workflows | This App's page | Reference page | Score |
| :--- | :--- | :--- | :--- | :--- |
| `tracking` | W1, W4 | `/track/S1230`: a parcel on its way to a home address, with its estimated delivery date, progress and four days of tracking history | A carrier's public tracking page for a parcel that is on its way. Not captured yet | Not scored |
| `tracking-delivered` | W1 | `/track/S1215`: a delivered parcel, with where it was left and seven entries of tracking history | A carrier's public tracking page for a delivered parcel. Not captured yet | Not scored |
| `locations` | W2 | `/locations`: six pickup points as cards with address, distance and opening hours, beside the map with a numbered pin for each | A carrier's public location finder showing its results for one place. Not captured yet | Not scored |

The pairs and their state are recorded in [../reference/references.json](../reference/references.json), under `layout`. `tests/web/layout.cjs` measures the pages named there, and the evidence index prints its layout section from the same record and from the files in this folder.

## Files

| File | What it is |
| :--- | :--- |
| [candidate.json](candidate.json) | The measured facts of this App's three pages |
| `shots-app/` | A picture of each of those pages: its first 2,400 px at 1280 px wide |
| `reference.json`, `layout-compare.txt`, `report/` | Not present. They are written when the reference pages are measured and the pairs are scored. The report then keeps its own copy of every picture in `report/shots/`, and `shots-app/` is removed |

## How this App's side was measured

Measured on 2026-12-03, from the App code the GUI evidence was captured from: the commit that [../sequences.json](../sequences.json) records as `code_commit`.

| | |
| :--- | :--- |
| App | `parcel-delivery-manager` 0.3.0 on public runtime 1.6.0, Core API 1.2.0 |
| Host | the public Web Host, `runtime/web/server.cjs`, on loopback, started by `tests/web/layout.cjs` |
| Run measured | run `layout`, profile `sandbox`; the two-year dataset `fixtures/history/ledger.json` loaded through Infra MCP (`env.load_seed`) for its synthetic recipient `person-maya`, as it stands at the end of its window (run clock 2027-01-01T05:00:00Z), unchanged |
| Pages | `http://127.0.0.1:4317/track/S1230`, `http://127.0.0.1:4317/track/S1215`, `http://127.0.0.1:4317/locations`, in the one session the Host's access link opens |
| Browser | Chromium 158.0.8127.36, headless, driven by Playwright 1.63.0 for Python (Python 3.13.18) |
| Viewport | 1280 by 800, device scale factor 1: the viewport of the screenshots in the evidence index |
| Settle time | 1,200 ms after each page has loaded |
| Skill | `gui-layout-compare`, facts version 9 |

What was measured:

| Page | Bar at the top | Columns | Content | Cards | List rows | Pictures |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `tracking` | 111 px | 2, the widest 732 px | starts at 84 px, 951 px wide | none | 690 px wide, 66 px high, 3 cells | 2% |
| `tracking-delivered` | 111 px | 1, 1,057 px | starts at 84 px, 1,057 px wide | none | 1,070 px wide, 44 px high, 3 cells | 2% |
| `locations` | 111 px | 2, the widest 672 px | starts at 84 px, 926 px wide | 1 across, 420 by 131 px | none | 25% |

On a tracking page the two columns are the delivery details and tracking history beside the changes the parcel allows; a delivered parcel allows none, so its details span the page. The list rows are the rows of the tracking history: a time, what happened and the carrier's sentence. On the pickup points page the cards are the points, and the picture is the map.

## Commands

From this directory, with the skill's scripts in `K=<checkout>/skills/env/skills/gui-layout-compare/scripts`. Python 3.9 or newer with Playwright and a Chromium it can start; `PYTHON` names the interpreter for the first command.

```sh
# Step 2, this App. Starts the Host, loads the dataset and measures the three pages:
# writes candidate.json and shots-app/. This is the command that produced the files here.
node ../../tests/web/layout.cjs

# Step 2, the reference side. Not run yet. Each page is opened by hand in Chrome and saved with
# "Save as, Webpage, Single File"; the saved copies stay outside the repository.
python3 $K/layout_facts.py reference.json --width 1280 --height 800 --settle-ms 1200 --browser chromium --shots shots-ref \
  "tracking=file:///<folder>/tracking.mhtml" "tracking-delivered=file:///<folder>/tracking-delivered.mhtml" \
  "locations=file:///<folder>/locations.mhtml"

# Step 3. Not run yet: score the pairs and write report/.
python3 $K/layout_compare.py reference.json candidate.json \
  --title "Parcel Delivery Manager and the carriers' public pages" > layout-compare.txt
```

`node ../../tests/web/layout.cjs DIR NAME=/address ...` measures other pages into another folder, and `--seed`, `--as-of` and `--actor` choose the data; the script's header has the details.

## The reference side, when it is captured

- **Which pages.** The carriers the approved proposal cites publish two kinds of page that open without an account: the tracking page of one parcel, and the location finder. Each pair above is one of them in the state this App's page is in. The source address and the capture date of each go into `references.json` and the evidence index when the page is measured.
- **Saved copies, not live pages.** An automated session cannot open these sites: [../README.md](../README.md) records what one got from each cited page. The skill accepts a copy saved from a live session in Chrome, so the author saves each page by hand.
- **Personal data.** A tracking page shows a tracking number and where the parcel went. The saved copies are raw material and are not committed. A page is measured as it was saved; in the picture that goes into the report, the tracking number and any name or address are covered afterwards, so the facts are those of the unchanged page and only the picture differs.
- **If a page cannot be captured.** A pair whose reference page cannot be obtained is not replaced by another page. It moves to the list of pages with no pair, with the reason, and is left out of both measurement lists.

## Pages with no pair

The other pages of this App have their counterpart behind a sign-in, for a real parcel that is on its way to the signed-in recipient: the list of parcels, the change pages, choosing a pickup point for a parcel, authorizing a collector, change requests and notices. They are N/A for this measurement. The evidence index lists each with its counterpart and the reason, under [Pages with no layout pair](../README.md#pages-with-no-layout-pair), and compares them in words and by screenshot. A help page about a screen is not that screen, so none is measured in its place.
