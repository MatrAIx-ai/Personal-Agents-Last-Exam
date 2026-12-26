# Skyline Miles layout comparison

[`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) on two pages of Skyline's site and the same two pages of its original, Air Canada. **Result: 0.80 over 2 pages, pass** (pass mark 0.50): home 0.93, flight results 0.67. The fact table is in [`layout-compare.txt`](layout-compare.txt); `report/index.html` shows the two sides next to each other and opens from a checkout (GitHub shows an HTML file as source).

## Pages

| Name | Original | Skyline | Score |
| --- | --- | --- | ---: |
| `home` | `https://www.aircanada.com/us/en/aco/home.html`, opened 2026-12-13 ([picture](shots-ref/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg)) | `/` ([picture](shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg)) | 0.93 |
| `results` | `https://www.aircanada.com/booking/us/en/aco/availability/ow/outbound`, opened 2026-12-21: Tokyo HND to Minneapolis, one-way, 6 April 2027, 2 adults, fares in dollars ([picture](shots-ref/results-c099142bc3186ded72786ba27e9ea6d2da240fb9fd3fe79b479ecf8e734b2850.jpg)) | `/flights?from=HND&to=MSP&date=2027-04-06&pax=2&cabin=economy`, the same search in points ([picture](shots-app/results-c099142bc3186ded72786ba27e9ea6d2da240fb9fd3fe79b479ecf8e734b2850.jpg)) | 0.67 |

**Not measured:**

- **Flight results in points.** With "Book with Aeroplan points" chosen, the original asks the visitor to sign in before it shows a price in points, so that view is N/A: no account is used or created for this work. The pair above uses the public results in dollars.
- **Review and book, My bookings, one booking, seats, Cancel, the Skyline Miles account and Messages:** N/A. The original shows each only after sign-in.

## Differences

- **`home`, 0.93.** The original has a black top bar (64 px) and a 240 px menu rail on the left; Skyline has the same two at this width (65 px and 240 px) and returns to a menu in the top bar below 1280 px. Pictures cover more of Skyline's page (38% against 23%): it shows six destinations with photographs where the original shows three offers. Its content column is narrower (956 px against 1,111).

- **`results`, 0.67.** The search bar under the top bar, the column (1,100 px against 1,120) and the seven dates (163×80 px against 161×80) agree. The three facts about the flight list count 0: the tool reads a list from three rows up, and the dataset has two flights on this route that day where the original shows 20. The two rows are 1,200 px wide and 172 px high, the original's measured size. The dataset was not changed for the score. The original also has a third cabin, Premium Economy, which Skyline does not sell.
- **Changed after the first measurement.** The first run of this pair scored 0.27. Skyline's results page had the menu rail, joined dates and fares outside the flight's card; the original's booking pages have no rail, separate dates and one card per flight with its fares inside. The results and review pages now follow it.

## How each side was measured

**The original.** The airline's site answers an automated browser with a block page, so `layout_facts.py`, which starts its own browser, cannot open it; that check is not worked around. The home page was opened on 2026-12-13 in the contributor's ordinary Google Chrome 158.0.8127.109 on macOS, and the results page on 2026-12-21 in the same browser at 159.0.8154.113, not signed in; where a cookie banner was shown, only required cookies were accepted. The contributor ran the search for the results page by hand. No flight was chosen and nothing was booked.

- In that window the `FACTS` function of `skills/env/skills/gui-layout-compare/scripts/layout_facts.py` was evaluated on the loaded page, and its result was saved unchanged as the page's entry in `reference.json`, with `url` and `shot` added (`url` is the address without its query). The function's text was passed with indentation and comment lines removed and nothing else changed (SHA-256 of that text: `b93bc4d62dac083b5b2b709e92802f36bcd8f8cf1c54d4c553d4849ef2ff654a`).
- Viewport: 1920×902 CSS px, the size of that window. Each page was measured after it had finished loading, several seconds after navigation; there was no fixed timer.
- `shots-ref/` holds the window's viewport as Chrome showed it (1568×737 JPEG), not the first 2400 px that `layout_facts.py` saves. A browser extension's floating button at the right edge was painted over, and so was the departure airport the site pre-filled from the visitor's location; nothing else was edited.
- No MHTML was saved, so nothing of the original is kept outside this folder.

**Skyline Miles.** From the repository root:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node apps/skyline/evidence/layout/measure-app.cjs 1920 902 "home=/" \
  "results=/flights?from=HND&to=MSP&date=2027-04-06&pax=2&cabin=economy"
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/skyline/evidence/layout/reference.json \
  apps/skyline/evidence/layout/candidate.json --title "Skyline Miles and Air Canada" > apps/skyline/evidence/layout/layout-compare.txt
```

- [`measure-app.cjs`](measure-app.cjs) evaluates the same `FACTS` function, read from the skill's file unchanged, through the repository's pinned Playwright 1.56.1 for Node, and writes `candidate.json` and `shots-app/` in the shape `layout_facts.py` writes. The Python Playwright that `layout_facts.py` imports is not installed on this machine.
- App: Skyline Miles 1.0.0 at the commit that adds this file, on the unmodified public Web Host (`runtime/web/server.cjs`, repository version 1.6.0), Node 26.7.0, headless Google Chrome 159.0.8154.113, viewport 1920×902, device pixel ratio 1. Each page is measured 1.5 s after its address is drawn and every picture has loaded.
- Run: the dataset demo that `examples/gui-demo.cjs` prepares (account `skyline-grace`, synthetic, clock 2027-01-04 08:30 Central). Pictures show the first 2400 px of each page.
