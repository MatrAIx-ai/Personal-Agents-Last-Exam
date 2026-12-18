# Skyline Miles layout comparison

[`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) on the home page of Skyline's site and the home page of its original, Air Canada. **Result: 0.93 over 1 page, pass** (pass mark 0.50). The fact table is in [`layout-compare.txt`](layout-compare.txt); `report/index.html` shows the two sides next to each other and opens from a checkout (GitHub shows an HTML file as source).

## Pages

| Name | Original, opened 2026-12-13 | Skyline | Score |
| --- | --- | --- | ---: |
| `home` | `https://www.aircanada.com/us/en/aco/home.html` ([picture](shots-ref/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg)) | `/` ([picture](shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg)) | 0.93 |

**Not measured:**

- **Flight results.** With "Book with Aeroplan points" chosen, the original asks the visitor to sign in before it shows a price in points, so the points results are N/A: no account is used or created for this work. The cash-fare results are public and have the same layout, but they are reached only by filling in and submitting the search form, and no form on the original was filled in during this capture; the results address opened directly returns the site's session-error page. This pair is still owed: it needs that search run by hand in an ordinary browser.
- **Review and book, My bookings, one booking, seats, Cancel, the Skyline Miles account and Messages:** N/A. The original shows each only after sign-in.

## Differences

- **`home`, 0.93.** The original has a black top bar (64 px) and a 240 px menu rail on the left; Skyline has the same two at this width (65 px and 240 px) and returns to a menu in the top bar below 1280 px. Pictures cover more of Skyline's page (38% against 23%): it shows six destinations with photographs where the original shows three offers. Its content column is narrower (956 px against 1,111).

## How each side was measured

**The original.** The airline's site answers an automated browser with a block page, so `layout_facts.py`, which starts its own browser, cannot open it; that check is not worked around. The pages were opened on 2026-12-13 in the contributor's ordinary Google Chrome 158.0.8127.109 on macOS, not signed in; where a cookie banner was shown, only required cookies were accepted. No form was filled in.

- In that window the `FACTS` function of `skills/env/skills/gui-layout-compare/scripts/layout_facts.py` was evaluated on the loaded page, and its result was saved unchanged as the page's entry in `reference.json`, with `url` and `shot` added. The function's text was passed with indentation and comment lines removed and nothing else changed (SHA-256 of that text: `b93bc4d62dac083b5b2b709e92802f36bcd8f8cf1c54d4c553d4849ef2ff654a`).
- Viewport: 1920×902 CSS px, the size of that window. Each page was measured after it had finished loading, several seconds after navigation; there was no fixed timer.
- `shots-ref/` holds the window's viewport as Chrome showed it (1568×737 JPEG), not the first 2400 px that `layout_facts.py` saves. A browser extension's floating button at the right edge was painted over, and so was the departure airport the site pre-filled from the visitor's location; nothing else was edited.
- No MHTML was saved, so nothing of the original is kept outside this folder.

**Skyline Miles.** From the repository root:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node apps/skyline/evidence/layout/measure-app.cjs 1920 902 "home=/"
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/skyline/evidence/layout/reference.json \
  apps/skyline/evidence/layout/candidate.json --title "Skyline Miles and Air Canada" > apps/skyline/evidence/layout/layout-compare.txt
```

- [`measure-app.cjs`](measure-app.cjs) evaluates the same `FACTS` function, read from the skill's file unchanged, through the repository's pinned Playwright 1.56.1 for Node, and writes `candidate.json` and `shots-app/` in the shape `layout_facts.py` writes. The Python Playwright that `layout_facts.py` imports is not installed on this machine.
- App: Skyline Miles 1.0.0 at the commit that adds this file, on the unmodified public Web Host (`runtime/web/server.cjs`, repository version 1.6.0), Node 26.7.0, headless Google Chrome 158.0.8127.109, viewport 1920×902, device pixel ratio 1. Each page is measured 1.5 s after its address is drawn and every picture has loaded.
- Run: the dataset demo that `examples/gui-demo.cjs` prepares (account `skyline-grace`, synthetic, clock 2027-01-04 08:30 Central). Pictures show the first 2400 px of each page.
