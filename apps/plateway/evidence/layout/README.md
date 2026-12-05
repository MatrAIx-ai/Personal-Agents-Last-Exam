# Layout measurement: pass at 1280 × 900 and at 390 × 844

The repository's GUI layout comparison ([`skills/env/skills/gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md)) measures, in a real browser, the structure of an App page and of the original product's page in the same state, and scores each pair from 0 to 1. Section 3 of the [GUI standard](../../../../docs/gui-standard.md#3-evaluate-the-gui-against-the-original-platform) asks for the main page of each GUI workflow. Plateway has eight measured pairs, each measured at both widths; the other workflows are N/A (below).

| Width | Pairs scored | Average | Result | Files |
| --- | --- | --- | --- | --- |
| 1280 × 900 | 8 of 8 | **0.63** | **pass** (pass mark 0.50) | [`reference.json`](reference.json), [`candidate.json`](candidate.json), [`layout-compare.txt`](layout-compare.txt), [report page](report/index.html) |
| 390 × 844 | 8 of 8 | **0.72** | **pass** (pass mark 0.50) | [`390/reference.json`](390/reference.json), [`390/candidate.json`](390/candidate.json), [`390/layout-compare.txt`](390/layout-compare.txt), [report page](390/report/index.html) |

Every requested pair was measured and scored on both sides, so both runs are complete. The report's “Pairs to check” counts the pairs whose Plateway page is more alike another reference page than its own (4 at 1280, 6 at 390): the skill's warning that a pair may not show the same page; it doesn't change a score. The report pages load nothing from elsewhere; GitHub shows them as source, so open them from a checkout. The ceiling is 0.97 and the pass mark 0.50, the skill's defaults. This is a layout result, not App acceptance.

## The pairs

The reference side of every pair is a DoorDash page that the contributor saved by hand as a single-file web page (MHTML), signed out, in a private browser window: at desktop width, and in Chrome's device mode with the iPhone 12 Pro preset (390 CSS px) for the phone files. The saved pages are kept by the contributor outside the repository, because the skill says that a saved page can hold personal data; the facts files are enough to score them again. Each was opened offline (below), and `url` in `reference.json` is its file name.

The saved pages don't all show the same delivery address; the table of saved files below gives each one. The pages saved on 5 December 2026 (UTC; the evening of 4 December in New York) show “Times Square Plaza”, an address that DoorDash suggested, whose stores are around Hudson, Florida (the contributor meant 1 Times Sq, New York). The pages of 3 December 2026 show 1 Times Sq, New York, and the cart page of 2 December 2026 shows 3001 Sherberth Rd, the public hotel address of the hand captures in [`../reference/doordash/`](../reference/doordash/captures.json). The address changes which stores are listed, not the layout of the page.

Each saved page is drawn at the device pixel ratio it was saved at: 2 for the desktop pages, except 1 for the cart page of 2 December, and 3 for the phone pages. At another ratio, a saved page asks for picture sizes that are not in the file and shows broken pictures. DoorDash replaces rows away from the screen with grey placeholder blocks, and a saved page keeps them: in most reference pictures, the rows below the first screen are DoorDash's grey placeholders, while the first screen is as DoorDash showed it. The closed store's page also has placeholders higher up: its Most Ordered block at both widths and, on the phone, its Featured Items cards.

Before each reference picture is taken, the script covers customer reviews with a grey box: every review card with a reviewer's name, photo, contribution count and review text, also behind an open window; the overall rating stays. It does this after the facts are read, so the measured facts don't change, and it stops if a contribution count is left uncovered. The store, closed store, dish and cart pages had their reviews covered (six cards each, at both widths); the other pages have none.

| Pair | Plateway page and state | Reference page (saved file, date) | 1280 × 900 | 390 × 844 |
| --- | --- | --- | --- | --- |
| `home` | Home, `#/restaurants`: the cuisine chips, Open now and the sort, the active order, Order again and the five restaurants that deliver to Home | DoorDash's home page, signed out (`dd-home-desktop.mhtml`, `dd-home-phone.mhtml`, 5 December) | 0.60 | 0.79 |
| `search` | Results for “chicken”, `#/restaurants?q=chicken`: Basil Row, Lantern Noodle House (closed), Masa Verde and Olive & Ember | Search results for “pizza” (`dd-search-desktop.mhtml`, 5 December; `dd-search-phone.mhtml`, 3 December) | 0.70 | 0.80 |
| `search-none` | Results for “zzqxkv”, `#/restaurants?q=zzqxkv`: “No restaurants found” | Search results for a text that matches no store; DoorDash shows other stores instead (`dd-search-none-desktop.mhtml`, `dd-search-none-phone.mhtml`, 3 December) | 0.32 | 0.08 |
| `store` | Basil Row, open, `#/restaurants/r-1` | The page of an open store, Papa Johns Pizza, with “Open now” and its Featured Items (`dd-store-desktop.mhtml`, `dd-store-phone.mhtml`, 5 December) | 0.60 | 0.87 |
| `store-closed` | Lantern Noodle House, closed until 5:00 PM, `#/restaurants/r-2` | Frangos Peri Peri while closed: “Closed · Order now, get it later”, “Opens 11:00 AM” (`dd-store-closed-desktop.mhtml`, `dd-store-closed-phone.mhtml`, 3 December). Its Most Ordered block (both widths) and the phone's Featured Items cards are DoorDash's grey placeholders | 0.59 | 0.76 |
| `dish` | The Green Curry window on Basil Row's page, nothing chosen: photo, two required option groups, quantity, label and Add to cart | The Pepperoni Pizza window over the open store's page: photo, “Choose Size” and “Choose Crust”, both Required, quantity and Add to cart. The contributor chose nothing; DoorDash preselects Small and Original Crust (`dd-dish-desktop.mhtml`, `dd-dish-phone.mhtml`, 5 December) | 0.60 | 0.83 |
| `cart-empty` | The empty cart, opened on Home | The cart with no items, “You have no open carts”, opened on the home page (`dd-cart-empty-desktop.mhtml`, 5 December; `dd-cart-empty-phone.mhtml`, 3 December) | 0.74 | 0.90 |
| `cart` | The cart with one Green Curry (Mild, Chicken), opened on Basil Row's page after the dish window closed | The cart with one item, opened on the store's page (`dd-cart-desktop.mhtml`, 2 December; `dd-cart-phone.mhtml`, 3 December) | 0.91 | 0.76 |

The search word on Plateway's side is “chicken”, which the App answers with four restaurants for Home, because the reference is a search with many results; the evidence sequence's “curry” returns one restaurant. The no-match search uses a made-up word, “zzqxkv”.

Each saved file's source page is the address it was saved from, as the file records it, without its query; the date is the day it was saved (UTC); the delivery address is the one in use when it was saved; the pixel ratio is the one it is drawn at.

| Saved file | Source page | Saved on | Delivery address | Pixel ratio |
| --- | --- | --- | --- | --- |
| `dd-home-desktop.mhtml` | https://www.doordash.com/home | 2026-12-05 | Times Square Plaza | 2 |
| `dd-home-phone.mhtml` | https://www.doordash.com/home | 2026-12-05 | Times Square Plaza | 3 |
| `dd-search-desktop.mhtml` | https://www.doordash.com/search/store/pizza | 2026-12-05 | Times Square Plaza | 2 |
| `dd-search-phone.mhtml` | https://www.doordash.com/search/store/pizza | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-search-none-desktop.mhtml` | https://www.doordash.com/search/store/zzzzqq%20sdada | 2026-12-03 | 1 Times Sq, New York | 2 |
| `dd-search-none-phone.mhtml` | https://www.doordash.com/search/store/zzzzqq%20sdada | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-store-desktop.mhtml` | https://www.doordash.com/store/papa-johns-pizza-hudson-418695/118528756/ | 2026-12-05 | Times Square Plaza | 2 |
| `dd-store-phone.mhtml` | https://www.doordash.com/store/papa-johns-pizza-hudson-418695/118528756/ | 2026-12-05 | Times Square Plaza | 3 |
| `dd-store-closed-desktop.mhtml` | https://www.doordash.com/store/frangos-peri-peri-new-york-752460/97673548/ | 2026-12-03 | 1 Times Sq, New York | 2 |
| `dd-store-closed-phone.mhtml` | https://www.doordash.com/store/frangos-peri-peri-new-york-752460/97673548/ | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-dish-desktop.mhtml` | https://www.doordash.com/store/papa-johns-pizza-hudson-418695/118528756/ | 2026-12-05 | Times Square Plaza | 2 |
| `dd-dish-phone.mhtml` | https://www.doordash.com/store/papa-johns-pizza-hudson-418695/118528756/ | 2026-12-05 | Times Square Plaza | 3 |
| `dd-cart-empty-desktop.mhtml` | https://www.doordash.com/home | 2026-12-05 | Times Square Plaza | 2 |
| `dd-cart-empty-phone.mhtml` | https://www.doordash.com/home | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-cart-desktop.mhtml` | https://www.doordash.com/store/little-caesars-kissimmee-1841317/31843581/ | 2026-12-02 | 3001 Sherberth Rd | 1 |
| `dd-cart-phone.mhtml` | https://www.doordash.com/store/claudio-pizzeria-new-york-222185/95126159/ | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-checkout-signin-desktop.mhtml` | https://identity.doordash.com/auth | 2026-12-03 | 1 Times Sq, New York | 2 |
| `dd-checkout-signin-phone.mhtml` | https://identity.doordash.com/auth | 2026-12-03 | 1 Times Sq, New York | 3 |

## Low scores and their reasons

Nothing on Plateway's pages was changed for this measurement; the scores are those of the pages as delivered. The worst rows of each structure table, in [`layout-compare.txt`](layout-compare.txt) and [`390/layout-compare.txt`](390/layout-compare.txt):

- **`search-none` (0.32 and 0.08).** DoorDash fills a search that matches nothing with other stores' cards; Plateway shows only what the App returns for the search, so the page says “No restaurants found” and has no cards and no pictures (cards across `-` against 3 at 1280 and 1 at 390; picture share `-` against 28 % and 31 %). Suggesting other restaurants would show restaurants the App did not return for that search.
- **`store` (0.60), `store-closed` (0.59) and `dish` (0.60) at 1280, the next lowest.** In the first 2,400 px that the tool measures, DoorDash's store page shows a carousel of Featured Items, four small cards across (190 × 250 px), then Reviews; Plateway's restaurant page goes from its delivery box to its menu, in named sections of framed dish cards two across, with the text on the left and the photo on the right (a list of rows 834 px wide with 2 cells). The App has no featured items, popularity or reviews of dishes, so there is nothing to put in such a carousel; DoorDash's own menu sections, further down its page, use framed two-column cards with the photo on the right (hand captures `16-closed-restaurant-desktop-3` and `-4` in [`../reference/doordash/`](../reference/doordash/captures.json)). Plateway's top band is taller (121 against 64 px) because its section bar stays under the top bar. The dish window is measured with the page behind it, so `dish` shares these differences. On the closed store, DoorDash's Most Ordered block is a grey placeholder (above); on the phone (0.76) its Featured Items cards are placeholders too, so its picture share is 11 % against Plateway's 18 %.

## N/A pairs

| Workflow | Why there is no measured pair | Evidence instead |
| --- | --- | --- |
| Checkout | DoorDash's checkout is a signed-in page of a real account, a private record (GUI standard section 3). Signed out, Checkout opens “Sign in or sign up to checkout” | The signed-out sign-in page, saved by hand on 3 December 2026 and drawn offline: [`not-measured/checkout-signin-desktop-1280.jpg`](not-measured/checkout-signin-desktop-1280.jpg) and [`not-measured/checkout-signin-phone-390.jpg`](not-measured/checkout-signin-phone-390.jpg) (not measured: it is a sign-in page, not the checkout page). Hand captures of the signed-in checkout form before Place Order (1 December 2026, an existing account with no card; nothing placed) are compared by eye in the [comparison tables](../README.md#checkout) (K1–K3, personal details covered): the proposed alternative |
| Orders | DoorDash's Orders page is a signed-in page of a real account, a private record (GUI standard section 3) | The hand capture of the signed-in, empty Orders page (1 December 2026), compared by eye in the [comparison tables](../README.md#orders) (O2): the proposed alternative |
| Order tracking, cancellation, problem reports and ratings | Each needs a placed order, that is a real purchase | Help Center images and hand captures, compared by eye in the [comparison tables](../README.md#order-details-and-progress) |
| Account | DoorDash's account page opens only when signed in. Every page here was saved signed out, and the signed-in account page, a private record of a real account, was not captured | The [comparison tables](../README.md#account) |

These N/A pairs await the reviewer's agreement.

## Commands

From the repository root, with the saved pages in a folder outside the repository. Python's `playwright` was not installed on the measuring machine, and no package was installed, so the skill's step 2 (`layout_facts.py`) runs as the skill allows for states reached by a script: [`../tools/layout.cjs`](../tools/layout.cjs) (Node, with the repository's Playwright) evaluates `FACTS` from `layout_facts.py`, read from that file at run time and unchanged, loads each page as `layout_facts.load` does, and writes the same JSON shape and the same pictures (the first 2,400 px at the window's width, JPEG quality 70, file names from `shot_name`); it removes the metadata segments the browser writes into each JPEG. Unlike `layout_facts.py`, which draws every page at device pixel ratio 1, it draws each saved page at the ratio it was saved at (above), because at ratio 1 a saved page shows broken pictures; the facts are in CSS pixels either way, and the pictures are taken at the window's size in CSS pixels. On the reference side (`reference` and `picture`) it covers customer reviews after the facts are read and before the picture is taken (above). The dish and cart states are windows with no address of their own, so the script opens them with the page's own controls; the other states are opened at their address. Step 3 and the report page use only Python's standard library. The report page copies the pictures it shows into `report/shots/` (`ref-` for DoorDash, `app-` for Plateway); the `--shots` folders that step 2 writes are not kept, because the skill lists the files to commit: the facts files, the comparison text, the report and this README.

```sh
S=skills/env/skills/gui-layout-compare/scripts
L=apps/plateway/evidence/layout
D=<folder with the saved pages>
node apps/plateway/evidence/tools/layout.cjs reference --dir $D --set desktop --out $L/reference.json --shots $L/shots-ref --width 1280 --height 900 --scales cart=1
node apps/plateway/evidence/tools/layout.cjs candidate --out $L/candidate.json --shots $L/shots-app --width 1280 --height 900
python3 -I -B $S/layout_compare.py $L/reference.json $L/candidate.json --title "Plateway and the reference product, 1280 x 900" --report $L/report > $L/layout-compare.txt
node apps/plateway/evidence/tools/layout.cjs reference --dir $D --set phone --out $L/390/reference.json --shots $L/390/shots-ref --width 390 --height 844
node apps/plateway/evidence/tools/layout.cjs candidate --out $L/390/candidate.json --shots $L/390/shots-app --width 390 --height 844
python3 -I -B $S/layout_compare.py $L/390/reference.json $L/390/candidate.json --title "Plateway and the reference product, 390 x 844" --report $L/390/report > $L/390/layout-compare.txt
node apps/plateway/evidence/tools/layout.cjs picture --file $D/dd-checkout-signin-desktop.mhtml --out $L/not-measured/checkout-signin-desktop-1280.jpg --width 1280 --height 900
node apps/plateway/evidence/tools/layout.cjs picture --file $D/dd-checkout-signin-phone.mhtml --out $L/not-measured/checkout-signin-phone-390.jpg --width 390 --height 844
```

`reference` opens `dd-<pair>-desktop.mhtml` or `dd-<pair>-phone.mhtml` from the folder for each of the eight pairs. `reference` and `picture` draw each page at device pixel ratio 2 on the desktop and 3 on the phone (`--scale`); `--scales` names the pages saved at another ratio, here the desktop `cart`, saved at 1. `candidate` starts the shared Web Host itself on a fresh state folder in the system's temporary directory, opens the access link it prints once, then measures every page in that browser context (as the skill's `--first`), and removes the state folder at the end. Each command takes `--limit`, a time limit in seconds (300 by default), after which it closes the browser and the Host. `python3 -I -B` writes no bytecode beside the skill's scripts.

## Versions and settings

- **App:** Plateway 1.0.0, the files of this commit; App load digest `292ff5b798a3c154a45735627382c76c2b110a5e0e25f049d45986af56f681d1`, the same as every capture in `evidence/`.
- **Host:** the shared Web Host `runtime/web/server.cjs` of public runtime 1.6.0 (runtime tree digest `7b2cb05fd841e0b8ab12206757f5f47e61e51a98d285ee0f79662bfb41b90ab9`) with `apps.registry.json`; runs `plateway-layout-1280` and `plateway-layout-390`, profile `sandbox`, synthetic account `plateway-p-1` held by the synthetic person `p-1`, seed `plateway-minimal-1` at Wednesday 18 November 2026, 12:00 in New York; only the local Host, `data:` and `blob:` were reachable (none was blocked).
- **Reference pages offline:** the browser context offline, service workers blocked, every request other than `file:`, `data:` or `blob:` aborted and counted, WebSockets closed and counted, every host name mapped to nothing and a proxy that answers nothing. None was blocked: each saved page made one `file:` request.
- **Browser:** Playwright's Chromium headless shell 141.0.7390.37 through the repository's Playwright 1.56.1, Node v25.8.1, Python 3.13.12; viewports 1280 × 900 and 390 × 844, device scale factor 1 on Plateway's side and the saved pixel ratio on DoorDash's side (above), locale en-US, time zone UTC; each page is measured after `domcontentloaded`, network idle (up to 20 s), `document.fonts.ready` and 1,200 ms.
- **Tool:** facts version 9; SHA-256 `layout_facts.py` `06ed1e14828ac91b18cb17045d3696eac411a40ec32dcb11f7140ea977351905`, `layout_compare.py` `c79f3ba8b3d7ec56f8f0066aaa834d02b5fbebc12c23aa885560da13d065c307`, `layout_report.py` `c22a480a2b136018cad6f792336fde4c3942ee47a3b5467001781c8f5188953d`.
- **Measured on** 2026-12-05 (UTC).

The reference pictures show DoorDash's pages, kept only as review evidence ([`../reference/NOTICE.md`](../reference/NOTICE.md)).
