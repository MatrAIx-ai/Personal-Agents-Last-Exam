# Layout comparison

Measured with `pale-env:gui-layout-compare` (`skills/env/skills/gui-layout-compare`, on `main` at `40393ae`). Each side is laid out in a real browser and the structures are compared; nothing is judged from screenshots.

**Result: 0.96 on the one measured pair, pass (mark 0.50).** Five planned pairs are N/A, with the reason below.

| Pair | Reference (live page, measured 2026-12-03) | Wrenboard page | Score |
| :--- | :--- | :--- | ---: |
| `jobs` | https://www.linkedin.com/jobs/search?keywords=data%20analyst&location=United%20States, signed out | Jobs with a search, `#/jobs?q=analyst` | 0.96 |

| Not measured | Wrenboard page | Reason |
| :--- | :--- | :--- |
| The Open to Work setting | Me, "Who can see that I am looking" | The original shows it only to a signed-in member, on that member's own profile. |
| The apply form | Apply | Signed-in members only. |
| My Jobs, applied | Applications | Signed-in members only; a capture would show a real member's applications. |
| Messaging | Messages | Signed-in members only. |
| Interview slots and offers | Interviews & offers | The original has no such page; this one is Wrenboard's own. |

The two help articles named in [`../README.md`](../README.md) describe the open-to-work setting. A help article is not the page of the step it describes, so neither is used as a layout reference. If an MHTML of each signed-in page, saved from a session, is provided, the same commands measure them; the MHTML itself stays outside the repository.

## Files

- `reference.json`, `candidate.json`: the measured facts of each side.
- `layout-compare.txt`: the score and the structure table.
- `report/index.html`: the report page. Open it from a checkout. It shows Wrenboard's picture. The reference side was measured on 3 December 2026 without `--shots`; a picture of the same page, captured on 6 December 2026 at 951 × 611, is in [`../reference/`](../reference/). The candidate side was measured again on 6 December 2026 after the page changed; the reference facts are the ones of 3 December.

## Commands

From the repository root, with Wrenboard served on the shared Web Host:

```sh
node runtime/web/server.cjs --app wrenboard --registry apps/wrenboard/registry.json --run layout --profile sandbox --port 4665
S=skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_facts.py reference.json --width 1280 --height 900 --browser chromium --settle-ms 5000 \
  jobs="https://www.linkedin.com/jobs/search?keywords=data%20analyst&location=United%20States"
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --settle-ms 2500 --shots shots-app \
  --first "<access link printed by the Host>" jobs="http://127.0.0.1:4665/#/jobs?q=analyst"
python3 $S/layout_compare.py reference.json candidate.json --title "Wrenboard and the original" --report report > layout-compare.txt
```

## What was measured

| | |
| :--- | :--- |
| App | Wrenboard 1.0.0 at the implementation commit named in the PR's submission comment |
| Host | `runtime/web/server.cjs`, runtime 1.6.0 |
| Browser | Chromium 153 through Playwright (Python) |
| Viewport and settle time | 1280 × 900, the viewport of the screenshots; 5000 ms for the reference and 2500 ms for Wrenboard |
| Account | `wrenboard-maren`, the synthetic candidate of `fixtures/minimal.json`, at the fixture clock. A new run, no writes. |
| Reference state | Signed out; the sign-in prompt the site lays over the page was not answered. No personal data is on the page or in the facts file. |

## Reading the table

| Fact | Wrenboard | Reference | Note |
| :--- | ---: | ---: | :--- |
| Top bar height | 142 | 142 | The bar with the name, the search and the sections, and the strip of filters under it. |
| Columns, widest column | 2, 607 | 2, 607 | The list of postings and the chosen posting. |
| Cards across, width, height | 1, 504, 161 | 1, 504, 161 | One card per posting in the list. |
| Content starts at | 100 | 148 | Kept: the list starts at the page margin, as the bar does. |
| Content width | 751 | 578 | Kept: follows from the line above. |

Differences that are meant: Wrenboard's own name, colour and wording; department seals for federal employers and marks drawn by the page for invented ones, instead of employers' logos; filters for what the App stores (work mode, state, salary floor, source, saved); an alert row with a switch above the list where the original has it under the list; and no sign-in prompt.
