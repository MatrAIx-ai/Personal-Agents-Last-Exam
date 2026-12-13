# Harbor Hotels layout comparison

[`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) on three pages of Harbor's site and the same three pages of its original, World of Hyatt. **Result: 0.77 over 3 pages, pass** (pass mark 0.50). The fact tables are in [`layout-compare.txt`](layout-compare.txt); `report/index.html` shows the two sides next to each other and opens from a checkout (GitHub shows an HTML file as source).

## Pages

| Name | Original, opened 2026-12-13 | Harbor | Score |
| --- | --- | --- | ---: |
| `home` | `https://www.hyatt.com/en-US/home` ([picture](shots-ref/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg)) | `/` ([picture](shots-app/home-4ea140588150773ce3aace786aeef7f4049ce100fa649c94fbbddb960f1da942.jpg)) | 0.97 |
| `results` | `https://www.hyatt.com/search/hotels/en-US/Tokyo%2C%20Japan?checkinDate=2027-03-26&checkoutDate=2027-03-27&rooms=1&adults=1&kids=0&rate=Standard&rateFilter=woh` ([picture](shots-ref/results-c099142bc3186ded72786ba27e9ea6d2da240fb9fd3fe79b479ecf8e734b2850.jpg)) | `/hotels?in=2027-03-26&out=2027-03-27&sort=price` ([picture](shots-app/results-c099142bc3186ded72786ba27e9ea6d2da240fb9fd3fe79b479ecf8e734b2850.jpg)) | 0.75 |
| `hotel` | `https://www.hyatt.com/shop/rooms/tyocp?checkinDate=2027-03-26&checkoutDate=2027-03-27&rooms=1&adults=1&kids=0&rate=Standard&rateFilter=woh` ([picture](shots-ref/hotel-8d53a3e3672946bd802cd2037f1d5da8a61081910cb4054a882b905a51550125.jpg)) | `/hotels/hotel-haneda?in=2027-03-26&out=2027-03-27` ([picture](shots-app/hotel-8d53a3e3672946bd802cd2037f1d5da8a61081910cb4054a882b905a51550125.jpg)) | 0.59 |

Both sides search the night of 26 March 2027 with prices in points. Harbor has two hotels in Tokyo, too few for the facts script to find a repeated row, so its results page is measured with the destination left empty (20 hotels, lowest price first); the page and its rows are the same as for one city.

**N/A, not measured:** Review your stay, My stays, one stay, Cancel reservation, My account, Awards, Card charges and Messages. The original shows each of these only after sign-in, and no account is used or created for this work. Photo credits has no counterpart at the original.

## Differences

- **`home`, 0.97.** Harbor's hotel cards are shorter (343 px against 403): a card holds a photograph, the name, the city, the category and the price, where the original's offer cards carry a paragraph of text.
- **`results`, 0.75.** The original gives the right half of the page to a map, which the facts script counts as a picture (54% against 15%) and as part of the content (1,383 px wide against 760). Harbor's hotels have a city and no coordinates, so there is no map; the member's points and free night certificate are beside the list instead. Rows are wider and a little lower (932×202 against 720×220) with the same five cells: photograph, name, category, price, button.
- **`hotel`, 0.59.** Below its rate cards the original lists the hotel's room types (rows of 958×85), and its top is taller (244 px against 151: the stay band plus an offer strip). A Harbor hotel sells one room, so the page has the photograph, the stay and three rate cards across, as the original has, and no room list. A rate card is lower (191 px against 317) because a way to pay has no photograph. The script notes that this page is closer to the reference `home` than to the reference `hotel`; the pair is the same step on both sides, the page reached by choosing a hotel from the results.

## How each side was measured

**The original.** The hotel group's site answers an automated browser with a block page, so `layout_facts.py`, which starts its own browser, cannot open it; that check is not worked around. The pages were opened on 2026-12-13 in the contributor's ordinary Google Chrome 158.0.8127.109 on macOS, not signed in; where a cookie banner was shown, only required cookies were accepted. No form was filled in: the results and the hotel page were opened by their addresses.

- In that window the `FACTS` function of `skills/env/skills/gui-layout-compare/scripts/layout_facts.py` was evaluated on the loaded page, and its result was saved unchanged as the page's entry in `reference.json`, with `url` and `shot` added. The function's text was passed with indentation and comment lines removed and nothing else changed (SHA-256 of that text: `b93bc4d62dac083b5b2b709e92802f36bcd8f8cf1c54d4c553d4849ef2ff654a`).
- Viewport: 1920×902 CSS px, the size of that window. Each page was measured after it had finished loading, several seconds after navigation; there was no fixed timer.
- `shots-ref/` holds the window's viewport as Chrome showed it (1568×737 JPEG), not the first 2400 px that `layout_facts.py` saves. A browser extension's floating button at the right edge was painted over; nothing else was edited.
- No MHTML was saved, so nothing of the original is kept outside this folder.

**Harbor Hotels.** From the repository root:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node apps/harbor/evidence/layout/measure-app.cjs 1920 902 "home=/" \
  "results=/hotels?in=2027-03-26&out=2027-03-27&sort=price" "hotel=/hotels/hotel-haneda?in=2027-03-26&out=2027-03-27"
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/harbor/evidence/layout/reference.json \
  apps/harbor/evidence/layout/candidate.json --title "Harbor Hotels and World of Hyatt" > apps/harbor/evidence/layout/layout-compare.txt
```

- [`measure-app.cjs`](measure-app.cjs) evaluates the same `FACTS` function, read from the skill's file unchanged, through the repository's pinned Playwright 1.56.1 for Node, and writes `candidate.json` and `shots-app/` in the shape `layout_facts.py` writes. The Python Playwright that `layout_facts.py` imports is not installed on this machine.
- App: Harbor Hotels 1.0.0 at the commit that adds this file, on the unmodified public Web Host (`runtime/web/server.cjs`, repository version 1.6.0), Node 26.7.0, headless Google Chrome 158.0.8127.109, viewport 1920×902, device pixel ratio 1. Each page is measured 1.5 s after its address is drawn and every picture has loaded.
- Run: the dataset demo that `examples/gui-demo.cjs` prepares (account `harbor-grace`, synthetic, clock 2027-01-04 08:30 Central). Pictures show the first 2400 px of each page.
