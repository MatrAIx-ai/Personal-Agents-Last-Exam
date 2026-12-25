# Layout measurement: pass at 1280 × 900 and at 390 × 844

The repository's GUI layout comparison ([`skills/env/skills/gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md)) measures, in a real browser, the structure of an App page and of the original product's page in the same state, and scores each pair from 0 to 1. Section 3 of the [GUI standard](../../../../docs/gui-standard.md#3-evaluate-the-gui-against-the-original-platform) asks for the main page of each GUI workflow. Plateway has eight measured pairs, each measured at both widths; the other workflows are N/A (below).

| Width | Pairs scored | Average | Result | Files |
| --- | --- | --- | --- | --- |
| 1280 × 900 | 8 of 8 | **0.77** | **pass** (pass mark 0.50) | [`reference.json`](reference.json), [`candidate.json`](candidate.json), [`layout-compare.txt`](layout-compare.txt), [report page](report/index.html) |
| 390 × 844 | 8 of 8 | **0.84** | **pass** (pass mark 0.50) | [`390/reference.json`](390/reference.json), [`390/candidate.json`](390/candidate.json), [`390/layout-compare.txt`](390/layout-compare.txt), [report page](390/report/index.html) |

Every requested pair was measured and scored on both sides, so both runs are complete. The report's “Pairs to check” counts the pairs whose Plateway page is more alike another reference page than its own (4 at 1280, 7 at 390): the skill's warning that a pair may not show the same page; it doesn't change a score. The report pages load nothing from elsewhere; GitHub shows them as source, so open them from a checkout. The ceiling is 0.97 and the pass mark 0.50, the skill's defaults. This is a layout result, not App acceptance.

Both sides of every pair were measured on 25 December 2026 (UTC). The pictures now show each page from top to bottom (the reference pages are 4,156 to 15,321 px long at 1280 px and 844 to 53,977 px at 390 px) instead of its first 2,400 px. The facts are read from the first 2,400 px on both sides, because the skill reads them there.

**A correction of the reference side.** Eight of the sixteen sets of reference facts in the report before this one had been read from pages saved on 5 December 2026, while its pictures and its table of saved files showed the pages of 2 and 3 December: `home`, `search`, `store`, `dish` and `cart-empty` at 1280 × 900, and `home`, `store` and `dish` at 390 × 844. Facts, pictures and table now all come from the files of 2 and 3 December, listed below; the other eight sets are the same as before. That report gave 0.67 at 1280 × 900 and 0.83 at 390 × 844. Against the facts as they are now, its Plateway pages score 0.65 and 0.84, so that is what this version compares with.

## The pairs

The reference side of every pair is a DoorDash page that the contributor saved by hand as a single-file web page (MHTML), signed out, in a private browser window: at desktop width, and in Chrome's device mode with the iPhone 12 Pro preset (390 CSS px) for the phone files. The saved pages are kept by the contributor outside the repository, because the skill says that a saved page can hold personal data; the facts files are enough to score them again. Each was opened offline (below), and `url` in `reference.json` is its file name.

The saved pages don't all show the same delivery address. The files of 3 December 2026 show a public landmark the contributor typed, 1 Times Sq, New York; the five desktop files of 2 December 2026 (`home`, `search`, `store`, `dish` and `cart`) were saved with the delivery address of the hand captures in [`../reference/doordash/`](../reference/doordash/captures.json). The address changes which stores are listed, not the layout of the page. No picture shows either address (below).

Each saved page is drawn at the device pixel ratio it was saved at: 2 for the desktop pages, except 1 for the cart page of 2 December, and 3 for the phone pages. At another ratio, a saved page asks for picture sizes that are not in the file and shows broken pictures. DoorDash replaces rows away from the screen with grey placeholder blocks, and a saved page keeps them: in most reference pictures, the rows below the first screen are DoorDash's grey placeholders, while the first screen is as DoorDash showed it. The closed store's page also has placeholders higher up: its Most Ordered block at both widths and, on the phone, its Featured Items cards.

Before each reference picture is taken, the script covers two things with a grey box, on the whole page and also behind an open window: every review card with a reviewer's name, photo, contribution count and review text (the overall rating stays), and the delivery address wherever it stands. It does this after the facts are read, so the measured facts don't change, and it stops if a contribution count or the street of the address is left uncovered. The store, closed store, dish and cart pages had their reviews covered; the other pages have none.

| Pair | Plateway page and state | Reference page (saved file, date) | 1280 × 900 | 390 × 844 |
| --- | --- | --- | --- | --- |
| `home` | Home, `#/restaurants`: the cuisine chips with their icons, the filters, the active order, Reorder and the first 20 of the 404 restaurants that deliver to Home | DoorDash's home page, signed out (`dd-home-desktop.mhtml`, 2 December; `dd-home-phone.mhtml`, 3 December) | 0.66 | 0.85 |
| `search` | Results for “chicken”, `#/restaurants?q=chicken`: the first 20 of 151 restaurants | Search results for “pizza” (`dd-search-desktop.mhtml`, 2 December; `dd-search-phone.mhtml`, 3 December) | 0.68 | 0.77 |
| `search-none` | Results for “zzqxkv”, `#/restaurants?q=zzqxkv`: “No restaurants found”, and under it the restaurants that deliver to Home | Search results for a text that matches no store; DoorDash shows other stores instead (`dd-search-none-desktop.mhtml`, `dd-search-none-phone.mhtml`, 3 December) | 0.68 | 0.78 |
| `store` | Maya Taqueria, open, `#/restaurants/r-4` | The page of an open store with “Open now” and its Featured Items: Little Caesars at desktop width (`dd-store-desktop.mhtml`, 2 December) and Claudio Pizzeria on a phone (`dd-store-phone.mhtml`, 3 December) | 0.80 | 0.87 |
| `store-closed` | The Gyro Project at 11:40 PM, after its last order of the day (its page shows 10:00 AM - 11:39 PM every day), `#/restaurants/r-3`; the clock is moved there with `env.advance_time` and this pair is measured last | Frangos Peri Peri while closed: “Closed · Order now, get it later”, “Opens 11:00 AM” (`dd-store-closed-desktop.mhtml`, `dd-store-closed-phone.mhtml`, 3 December). Its Most Ordered block (both widths) and the phone's Featured Items cards are DoorDash's grey placeholders | 0.87 | 0.66 |
| `dish` | The Fajitas Platter window on Maya Taqueria's page, nothing chosen: its photo, one required group of choices, the label, and the quantity beside Add to cart | A dish window over the open store's page, with its photo, its option groups, the quantity and Add to cart, and nothing chosen: Cheesy Garlic Bacon & Ham on Little Caesars at desktop width, with “Recommended Sides And Apps” and “Recommended Desserts”, both optional (`dd-dish-desktop.mhtml`), and Regular Cheese Pizza - Large 18" on Claudio Pizzeria on a phone, with a recommended option and “Choose Toppings”, optional (`dd-dish-phone.mhtml`, 3 December); the desktop file is of 2 December | 0.84 | 0.94 |
| `cart-empty` | The empty cart, opened on Home | The cart with no items, “You have no open carts”, opened over the no-match search page at desktop width (`dd-cart-empty-desktop.mhtml`, 3 December) and on the home page on a phone (`dd-cart-empty-phone.mhtml`, 3 December) | 0.87 | 0.91 |
| `cart` | The cart with one Fajitas Platter (Steak), opened on Maya Taqueria's page after the dish window closed | The cart with one item, opened on the store's page (`dd-cart-desktop.mhtml`, 2 December; `dd-cart-phone.mhtml`, 3 December) | 0.78 | 0.93 |

The search word on Plateway's side is “chicken” because the reference is a search with many results. The no-match search uses a made-up word, “zzqxkv”.

Each saved file's source page is the address it was saved from, as the file records it, without its query; the date is the day it was saved, from the file's own `Date` header (UTC); the delivery address is the one the saved page shows, covered in every picture; the pixel ratio is the one it is drawn at. The three files saved on a Little Caesars store page are given as the brand alone, because that page's address names the area of the hand captures' delivery address.

| Saved file | Source page | Saved on | Delivery address (covered) | Pixel ratio |
| --- | --- | --- | --- | --- |
| `dd-home-desktop.mhtml` | https://www.doordash.com/home | 2026-12-02 | the hand captures' address | 2 |
| `dd-home-phone.mhtml` | https://www.doordash.com/home | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-search-desktop.mhtml` | https://www.doordash.com/search/store/pizza | 2026-12-02 | the hand captures' address | 2 |
| `dd-search-phone.mhtml` | https://www.doordash.com/search/store/pizza | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-search-none-desktop.mhtml` | https://www.doordash.com/search/store/zzzzqq%20sdada | 2026-12-03 | 1 Times Sq, New York | 2 |
| `dd-search-none-phone.mhtml` | https://www.doordash.com/search/store/zzzzqq%20sdada | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-store-desktop.mhtml` | a Little Caesars store page | 2026-12-02 | the hand captures' address | 2 |
| `dd-store-phone.mhtml` | https://www.doordash.com/store/claudio-pizzeria-new-york-222185/95126159/ | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-store-closed-desktop.mhtml` | https://www.doordash.com/store/frangos-peri-peri-new-york-752460/97673548/ | 2026-12-03 | 1 Times Sq, New York | 2 |
| `dd-store-closed-phone.mhtml` | https://www.doordash.com/store/frangos-peri-peri-new-york-752460/97673548/ | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-dish-desktop.mhtml` | a Little Caesars store page | 2026-12-02 | the hand captures' address | 2 |
| `dd-dish-phone.mhtml` | https://www.doordash.com/store/claudio-pizzeria-new-york-222185/95126159/ | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-cart-empty-desktop.mhtml` | https://www.doordash.com/search/store/zzzzqq%20sdada | 2026-12-03 | 1 Times Sq, New York | 2 |
| `dd-cart-empty-phone.mhtml` | https://www.doordash.com/home | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-cart-desktop.mhtml` | a Little Caesars store page | 2026-12-02 | the hand captures' address | 1 |
| `dd-cart-phone.mhtml` | https://www.doordash.com/store/claudio-pizzeria-new-york-222185/95126159/ | 2026-12-03 | 1 Times Sq, New York | 3 |
| `dd-checkout-signin-desktop.mhtml` | https://identity.doordash.com/auth | 2026-12-03 | 1 Times Sq, New York | 2 |
| `dd-checkout-signin-phone.mhtml` | https://identity.doordash.com/auth | 2026-12-03 | 1 Times Sq, New York | 3 |

## Pairs with fewer than eight of the thirteen facts

The skill compares a fact only when at least one of the two pages has it; a structure that neither page has is no evidence in either direction.

- **All eight pairs at 390 × 844 have seven facts.** Neither DoorDash's phone pages nor Plateway's have the structures of the other six. Three of them are the facts of a list, and the skill counts a block as a list row only when it is wider than 520 px, which no page 390 px wide can have. The other three are a side rail and columns side by side; both products stack everything in one column on a phone. The seven facts that remain are the top band, where the text starts and how wide it runs, the cards (how many side by side, their width and height) and the picture share.
- **`cart` at 1280 × 900 has five facts.** With the cart open, the skill reads the cart as a side rail (480 px on both pages) and only the 800 px left of it as the page. Neither page has three alike cards there that the cart doesn't cut, columns side by side or list rows, so the other eight facts have nothing to compare.

## Low scores and their reasons

These are the pairs under 0.80, and `store` and `dish`, which share a reason with one of them.

- **`home` (0.66) at 1280.** DoorDash's Home stacks sections as wide as the page: offers, “Quick essentials nearby”, “Convenience & drugstores”, “Local liquor stores”. The skill counts them as list rows (1060 × 330 px, two cells). Plateway has restaurants only, and the approved plan leaves promotions out, so its Home has one grid of restaurants under the active order and Reorder, and three facts count nothing. The cards agree: three across, 333 × 278 px against 321 × 274 px. Three of DoorDash's sections were saved before their stores had loaded and show grey placeholders, so the picture share is 43 % against 21 %.
- **`search` (0.68) and `search-none` (0.68) at 1280.** Below the fifth row of stores, DoorDash's saved pages have rows of grey placeholder blocks. The skill counts them as list rows (1028 × 192 px, without text), which Plateway has no counterpart for, so three facts count nothing; and there is no picture in them, so the picture share is 48 % against 33 % and 46 % against 28 %. The cards agree: three across, 333 px wide against 332 px.
- **`store` (0.80), `dish` (0.84) and `cart` (0.78) at 1280.** DoorDash's page of 2 December was saved after scrolling, with the band that then follows the top bar (the store's name and its search), so its top band is 141 px high; Plateway's is 64 px, because its page keeps the name and the menu search in place. DoorDash's page goes on with four Featured Items across (190 × 250 px), which are grey placeholders in the saved page, and Plateway's with the first section of the menu, three dishes across with their photos (267 × 307 px). That makes its picture share larger: 27 % against 8 % for `store`, 30 % against 8 % for `dish` and 27 % against 10 % for `cart`.
- **`store-closed` (0.66) at 390.** On six of DoorDash's eight phone pages (`home`, `store`, `store-closed`, `dish`, `cart-empty`, `cart`) the skill counts five layers of the size of the window as the page's cards (one across, 390 × 844 px); they lie over the page, and DoorDash draws its windows in them. That lowers the card facts of all six pairs. For the closed store Plateway's cards are the dishes of the menu, two across (173 × 244 px), so all three card facts differ. DoorDash's Featured Items and Most Ordered are grey placeholders in the saved page: the picture share is 38 % against 11 %.
- **`search` (0.77) and `search-none` (0.78) at 390.** DoorDash keeps its tabs and filters in the top band (217 px). On Plateway they stand in the page, under a band of 112 px, and their texts count for the content, which runs 342 px wide against 191 px on DoorDash's page, where only the short lines of the cards are left. Below the fourth store DoorDash's saved pages have grey placeholders: the picture share is 56 % against 30 % and 51 % against 31 %.

## N/A pairs

| Workflow | Why there is no measured pair | Evidence instead |
| --- | --- | --- |
| Checkout | DoorDash's checkout is a signed-in page of a real account, a private record (GUI standard section 3). Signed out, Checkout opens “Sign in or sign up to checkout” | The signed-out sign-in page, saved by hand on 3 December 2026 and drawn offline: [`not-measured/checkout-signin-desktop-1280.jpg`](not-measured/checkout-signin-desktop-1280.jpg) and [`not-measured/checkout-signin-phone-390.jpg`](not-measured/checkout-signin-phone-390.jpg) (not measured: it is a sign-in page, not the checkout page). Hand captures of the signed-in checkout form before Place Order (1 December 2026, an existing account with no card; nothing placed) are compared by eye in the [comparison tables](../README.md#checkout) (K1–K3, personal details covered): the agreed alternative |
| Orders | DoorDash's Orders page is a signed-in page of a real account, a private record (GUI standard section 3) | The hand capture of the signed-in, empty Orders page (1 December 2026), compared by eye in the [comparison tables](../README.md#orders) (O2): the agreed alternative |
| Order tracking, cancellation, problem reports and ratings | Each needs a placed order, that is a real purchase | Help Center images and hand captures, compared by eye in the [comparison tables](../README.md#order-details-and-progress) |
| Account | DoorDash's account page opens only when signed in. Every page here was saved signed out, and the signed-in account page, a private record of a real account, was not captured | The [comparison tables](../README.md#account) |

The reviewer agreed to these N/A pairs on 8 December 2026.

## Commands

From the repository root, with the saved pages in a folder outside the repository. Python's `playwright` was not installed on the measuring machine, and no package was installed, so the skill's step 2 (`layout_facts.py`) runs as the skill allows for states reached by a script: [`../tools/layout.cjs`](../tools/layout.cjs) (Node, with the repository's Playwright) evaluates `FACTS` from `layout_facts.py`, read from that file at run time and unchanged, loads each page as `layout_facts.load` does, and writes the same JSON shape and a picture of each page under the file name of `shot_name`. The picture shows the whole page at the window's width, taken in parts of 2,000 px that are joined to one JPEG file (quality 70). It removes the metadata segments the browser writes into each JPEG. Unlike `layout_facts.py`, which draws every page at device pixel ratio 1, it draws each saved page at the ratio it was saved at (above), because at ratio 1 a saved page shows broken pictures; the facts are in CSS pixels either way, and the pictures are taken at the window's size in CSS pixels. On the reference side (`reference` and `picture`) it covers customer reviews and the delivery address after the facts are read and before the picture is taken (above). The dish and cart states are windows with no address of their own, so the script opens them with the page's own controls; the other states are opened at their address. Step 3 and the report page use only Python's standard library. The report page copies the pictures it shows into `report/shots/` (`ref-` for DoorDash, `app-` for Plateway); the `--shots` folders that step 2 writes are not kept, because the skill lists the files to commit: the facts files, the comparison text, the report and this README.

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
# Plateway's side alone, with the reference pictures that the reports keep: these two lines in place of the two `reference` lines
node apps/plateway/evidence/tools/layout.cjs saved --facts $L/reference.json --report $L/report --shots $L/shots-ref
node apps/plateway/evidence/tools/layout.cjs saved --facts $L/390/reference.json --report $L/390/report --shots $L/390/shots-ref
node apps/plateway/evidence/tools/layout.cjs picture --file $D/dd-checkout-signin-desktop.mhtml --out $L/not-measured/checkout-signin-desktop-1280.jpg --width 1280 --height 900
node apps/plateway/evidence/tools/layout.cjs picture --file $D/dd-checkout-signin-phone.mhtml --out $L/not-measured/checkout-signin-phone-390.jpg --width 390 --height 844
```

`reference` opens `dd-<pair>-desktop.mhtml` or `dd-<pair>-phone.mhtml` from the folder for each of the eight pairs. `reference` and `picture` draw each page at device pixel ratio 2 on the desktop and 3 on the phone (`--scale`); `--scales` names the pages saved at another ratio, here the desktop `cart`, saved at 1. `saved` needs no saved page: it copies each reference picture from the report back to the `--shots` folder under the name that the facts file gives, so that a report written after a new measurement of Plateway's side shows all sixteen pictures again; the facts file is only read. `candidate` starts the shared Web Host itself on a fresh state folder in the system's temporary directory, opens the access link it prints once, then measures every page in that browser context (as the skill's `--first`), and removes the state folder at the end. Each command takes `--limit`, a time limit in seconds (300 by default), after which it closes the browser and the Host. `python3 -I -B` writes no bytecode beside the skill's scripts.

## Versions and settings

- **App:** Plateway 1.0.0, the files of this commit; App load digest `e573b305ee34ebeea5009567b327bbf56086c24d1f87b336f5823bb83c7bb5bc`, the same as every capture in `evidence/`.
- **Host:** the shared Web Host `runtime/web/server.cjs` of public runtime 1.6.0 (runtime tree digest `7b2cb05fd841e0b8ab12206757f5f47e61e51a98d285ee0f79662bfb41b90ab9`) with `apps.registry.json`; runs `plateway-layout-1280` and `plateway-layout-390`, profile `sandbox`, synthetic account `plateway-p-1` held by the synthetic person `p-1`, seed `plateway-minimal-1` at Wednesday 18 November 2026, 12:00 in New York; only the local Host, `data:` and `blob:` were reachable (none was blocked).
- **Reference pages offline:** the browser context offline, service workers blocked, every request other than `file:`, `data:` or `blob:` aborted and counted, WebSockets closed and counted, every host name mapped to nothing and a proxy that answers nothing. None was blocked: each saved page made one `file:` request.
- **Browser:** Playwright's Chromium headless shell 141.0.7390.37 through the repository's Playwright 1.56.1, Node v25.8.1, Python 3.13.12; viewports 1280 × 900 and 390 × 844, device scale factor 1 on Plateway's side and the saved pixel ratio on DoorDash's side (above), locale en-US, time zone UTC; each page is measured after `domcontentloaded`, network idle (up to 20 s), `document.fonts.ready` and 1,200 ms.
- **Tool:** facts version 9; SHA-256 `layout_facts.py` `06ed1e14828ac91b18cb17045d3696eac411a40ec32dcb11f7140ea977351905`, `layout_compare.py` `c79f3ba8b3d7ec56f8f0066aaa834d02b5fbebc12c23aa885560da13d065c307`, `layout_report.py` `c22a480a2b136018cad6f792336fde4c3942ee47a3b5467001781c8f5188953d`.
- **Measured on** 2026-12-25 (UTC), both sides.

The reference pictures show DoorDash's pages, kept only as review evidence ([`../reference/NOTICE.md`](../reference/NOTICE.md)).
