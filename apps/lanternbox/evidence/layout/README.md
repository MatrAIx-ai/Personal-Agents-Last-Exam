# Layout comparison

Measured with `pale-env:gui-layout-compare` (`skills/env/skills/gui-layout-compare`, on `main` at `4d815e7`). Each side is laid out in a real browser and the structures are compared; nothing is judged from screenshots.

**Result: 0.97 on the two measured pairs, pass (mark 0.50).** Four planned pairs are N/A, with the reason below.

| Pair | Reference (live page, measured 2026-12-03) | Lanternbox page | Score |
| :--- | :--- | :--- | ---: |
| `browse` | https://www.netflix.com/browse/genre/34399, signed out | Home, `#/browse` | 0.95 |
| `title` | https://www.netflix.com/title/80057281, signed out | a series, `#/title/ttl-harbor-lights` | 0.99 |

| Not measured | Lanternbox page | Reason |
| :--- | :--- | :--- |
| Manage Profiles | Profiles | The original shows it only to a signed-in paying member. |
| Viewing activity; access and devices | Profiles, "Viewing history"; Plan and billing, "Devices" | As above; a capture would also show a real member's history. |
| Membership; Change plan | Plan and billing | As above. |
| Notifications | Notifications | As above. |

The help articles listed in [`../README.md`](../README.md) describe those four. A help article is not the page of the step it describes, so none is used as a layout reference. If an MHTML of each page, saved from a signed-in session, is provided, the same commands measure them; the MHTML itself stays outside the repository.

## Files

- `reference.json`, `candidate.json`: the measured facts of each side.
- `layout-compare.txt`: the scores and the structure tables.
- `report/index.html`: the report page. Open it from a checkout. It shows each pair side by side: the original's picture and Lanternbox's, both at 1280 × 900. The two pictures of the original (`report/shots/ref-*.jpg`) are captures of its public pages, signed out; they are evidence only, and the App loads nothing from this folder.

## Commands

From the repository root, with Lanternbox served on the shared Web Host:

```sh
node runtime/web/server.cjs --app lanternbox --registry apps/lanternbox/registry.json --run layout --profile sandbox --port 4615
S=skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_facts.py reference.json --width 1280 --height 900 --browser chromium --settle-ms 5000 --shots shots-ref \
  browse=https://www.netflix.com/browse/genre/34399 title=https://www.netflix.com/title/80057281
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --settle-ms 1500 --shots shots-app \
  --first "<access link printed by the Host>" browse="http://127.0.0.1:4615/#/browse" title="http://127.0.0.1:4615/#/title/ttl-harbor-lights"
python3 $S/layout_compare.py reference.json candidate.json --title "Lanternbox and the original" --report report > layout-compare.txt
```

## What was measured

| | |
| :--- | :--- |
| App | Lanternbox 1.0.0 at the implementation commit named in the PR's submission comment |
| Host | `runtime/web/server.cjs`, runtime 1.6.0 |
| Browser | Chromium 153 through Playwright (Python) |
| Viewport and settle time | 1280 × 900, the viewport of the screenshots; 5000 ms for the reference and 1500 ms for Lanternbox |
| Account | `lanternbox-okoro`, the synthetic account of `fixtures/minimal.json`, at the fixture clock, viewing as the account holder. A new run, no writes. |
| Reference state | Signed out, cookie notice not answered. No personal data is on the pages or in the facts file. |

## Reading the tables

| Fact | Lanternbox | Reference | Note |
| :--- | ---: | ---: | :--- |
| Top bar height, catalog | 72 | 72 | One bar with the name, the sections, search and who is watching. |
| Top bar height, title | 128 | 129 | The bar and the strip of anchors under it. |
| Poster cards across, width, height | 5, 196, 324 | 5, 196, 324 | One rail per genre, moved by its arrows. |
| Episode cards across, width, height | 3, 327, 232 | 3, 327, 232 | One rail per season. |
| Rail width | 976 | 976 | |
| Content width | 1149 and 1138 | 999 and 1001 | Kept: the billboard runs wider than the rails. |
| Picture share, catalog | 66% | 23% | Kept: every poster is drawn at once; the original loads its posters as the page is scrolled. |

Differences that are meant: Lanternbox's own name, colour and wording; posters and stills drawn by the page instead of artwork; no player, no trailers and no sign-up banner; and under each episode the buttons that set the stored progress, which the task workflows need.
