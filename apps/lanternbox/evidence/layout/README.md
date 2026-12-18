# Layout comparison

Measured with `pale-env:gui-layout-compare` (`skills/env/skills/gui-layout-compare`, on `main` at `ee1be4b`). Each side is laid out in a real browser and the structures are compared; nothing is judged from screenshots.

**Result: 0.92 over three pairs, pass (mark 0.50).** Four pairs are N/A, with the reason below.

Not measured again after the re-review of 18 December. The scores and pictures in `report/` predate that round: since then a card can grow with its text, body text is lighter and each profile has its own picture. The current page is shown in `../screens/`.

| Pair | Reference (live page, signed out, measured 2026-12-06) | Lanternbox page | Score |
| :--- | :--- | :--- | ---: |
| `browse` | https://www.netflix.com/browse/genre/34399 | Home, `#/browse` | 0.94 |
| `title` | https://www.netflix.com/title/80057281 | a series, `#/title/ttl-private-snafu` | 0.99 |
| `plans` | https://www.netflix.com/signup/planform after pressing "Next": the plans side by side | Change plan, `#/plans` | 0.83 |

The plans page is the one public page where the original shows its plans. It is the start of joining, so it shows no account; a member's "Change plan" page lays the same plans out the same way.

| Not measured | Lanternbox page | Reason |
| :--- | :--- | :--- |
| Manage Profiles | Profiles | The original shows it only to a signed-in paying member. |
| Viewing activity; access and devices | Profiles, "Viewing history"; Plan and billing, "Devices" | As above; a capture would also show a real member's history. |
| Membership | Plan and billing | As above. |
| Notifications | Notifications | As above. |

The help articles listed in [`../README.md`](../README.md) describe those four. A help article is not the page of the step it describes, so none is used as a layout reference. They can be measured with the same tool from a signed-in member's session if a reviewer agrees to that capture; nothing from such a session is in this repository.

## Files

- `reference.json`, `candidate.json`: the measured facts of each side.
- `layout-compare.txt`: the scores and the structure tables.
- `report/index.html`: the report page. Open it from a checkout. It shows each pair side by side: the original's picture and Lanternbox's, both at 1280 × 900. The three pictures of the original (`report/shots/ref-*.jpg`) are captures of its public pages, signed out; they are evidence only, and the App loads nothing from this folder.

## Commands

From the repository root, with Lanternbox served on the shared Web Host:

```sh
node runtime/web/server.cjs --app lanternbox --registry apps/lanternbox/registry.json --run layout --profile sandbox --port 4615
S=skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_facts.py reference.json --width 1280 --height 900 --browser chromium --settle-ms 6000 --shots shots-ref \
  browse=https://www.netflix.com/browse/genre/34399 title=https://www.netflix.com/title/80057281 plans=https://www.netflix.com/signup/planform --click plans=Next
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --settle-ms 2500 --shots shots-app \
  --first "<access link printed by the Host>" browse="http://127.0.0.1:4615/#/browse" title="http://127.0.0.1:4615/#/title/ttl-private-snafu" plans="http://127.0.0.1:4615/#/plans"
python3 $S/layout_compare.py reference.json candidate.json --title "Lanternbox and the original" --report report > layout-compare.txt
```

## What was measured

| | |
| :--- | :--- |
| App | Lanternbox 1.0.0 at the implementation commit named in the PR's submission comment |
| Host | `runtime/web/server.cjs`, runtime 1.6.0 |
| Browser | Chromium through Playwright (Python) |
| Viewport and settle time | 1280 × 900, the viewport of the screenshots; 6000 ms for the reference and 2500 ms for Lanternbox |
| Account | `lanternbox-okoro`, the synthetic account of `fixtures/minimal.json`, at the fixture clock, viewing as the account holder. A new run, no writes. |
| Reference state | Signed out, cookie notice not answered. No personal data is on the pages or in the facts file. |

## Reading the tables

| Fact | Lanternbox | Reference | Note |
| :--- | ---: | ---: | :--- |
| Top bar height, catalog | 72 | 72 | One bar with the name, the sections, search and who is watching. |
| Top bar height, title | 128 | 129 | The bar and the strip of anchors under it. |
| Top bar height, plans | 72 | none | Kept: the original's joining page has only its name on top; Lanternbox keeps its bar on every page. |
| Catalog cards across, width, height | 5, 196, 324 | 5, 196, 324 | One rail per genre, moved by its arrows. |
| Episode cards across, width, height | 3, 327, 232 | 3, 327, 232 | One rail per season. |
| Plan cards across, width, height | 3, 359, 640 | 3, 359, 686 | A coloured head and the plan's facts in rows. The original lists more facts per plan. |
| Rail width | 976 | 976 | |
| Rail height, title | 369 | 321 | Lanternbox's cards carry the year, kind, rating and availability under the name. |
| Picture share, catalog | 58% | 23% | Kept: Lanternbox's pictures are all loaded; the original loads its pictures as the page is scrolled. |
| Picture share, title | 43% | 51% | |

Differences that are meant: Lanternbox's own name, colour and wording; a small catalog of freely licensed films, so most pictures are frames of old black-and-white films; no player, no trailers and no sign-up banner; and under each episode the buttons that set the stored progress, which the task workflows need.
