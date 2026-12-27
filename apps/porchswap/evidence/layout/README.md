# Porchswap: layout measured against OfferUp

`docs/gui-standard.md` (section 3) asks for the pages to be measured against the original platform with the repository's `gui-layout-compare` skill. This directory is that run: OfferUp's live pages, opened signed out, beside the Porchswap pages in the same state, measured in a real browser and scored from 0 to 1.

| | |
| --- | --- |
| Result, 1280 by 900 | **average 0.91 over 5 pairs, pass** (pass mark 0.5; every expected pair scored) |
| Result, 390 by 844 | **average 0.90 over 3 pairs, pass** ([`phone/`](phone/)) |
| Report pages | [`report/index.html`](report/index.html) and [`phone/report/index.html`](phone/report/index.html): each pair's two pictures side by side, its score and its structure table. GitHub shows an HTML file as source; open them from a checkout |
| Skill | `skills/env/skills/gui-layout-compare/` of `main` at `4d815e7` (PR #319; facts version 9), ceiling 0.97, pass mark 0.5 |
| App | the commit that holds this file. The package was measured with `main` at `4d815e7`, whose Host serves an App's web root (the listing photos, PR #331); the branch has held that `main` since it was merged in on 4 December 2026 |
| Host and run | `runtime/web/server.cjs` with `apps/porchswap/web.registry.json`, run `porchswap-layout`, profile `sandbox`, a fresh state directory: `fixtures/minimal.json` (Dana Okafor's synthetic account) at 18 November 2026, 09:00 -08:00. Opened with `--first` and the Host's access link, so every page is measured in that session |
| Browser | Google Chrome 158.0.8127.36, headless, through Python Playwright (1.61.0 for OfferUp on 4 December, 1.64.1 for Porchswap on 12 December 2026). Device scale 1. Settle time 1500 ms for Porchswap and 2500 ms for OfferUp |
| Pictures | on both sides every picture box above 2400 px held a decoded picture when the page was measured and photographed (`picture_check` in the facts): at 1280 by 900, 30, 24, 24, 10, 36 OfferUp listing tiles and 39, 9, 3, 1, 4 Porchswap photo boxes on the start, search, category, listing and member pages (the listing page also holds its two map pictures, all four images decoded); at 390 by 844, 12, 16, 9 and 18, 9, 1 on the start, search and listing pages. One tile in the OfferUp search picture at 1280 is plain grey on OfferUp itself: a ticket listing that OfferUp shows without a photo (its tile holds no image at all, checked on the live page), not a picture that failed to load |
| Reference | offerup.com, measured live on 4 December 2026 (UTC), signed out, in a fresh browser profile, with OfferUp's own location cookies set to Seattle, WA. Porchswap's side was measured again on 12 December 2026, after the listings became real lots and the listing page got its maps, and on 24 December 2026, after members got profile pictures and the maps became OpenStreetMap tiles (every score and every compared fact stayed the same); OfferUp's facts and pictures of 4 December were kept |

## Pairs, 1280 by 900

| Pair | OfferUp page | Porchswap page | Score | Lowest rows (Porchswap / OfferUp) |
| --- | --- | --- | ---: | --- |
| home | https://offerup.com/ | `#/`, the start page | 1.00 | top bar height 128 / 137; picture share 0.605 / 0.623 |
| search | https://offerup.com/search?q=pair | `#/search?q=pair`, results for "pair" | 0.97 | picture share 0.32 / 0.51; top bar height 128 / 137 |
| category | https://offerup.com/c/furniture | `#/search?category=furniture`, the Furniture category | 0.88 | picture share 0.13 / 0.496; cards across 3 / 4 |
| item | the first listing on https://offerup.com/c/furniture (its address withheld) | `#/item/lst-0104`, a listing: waterproof commuter panniers | 0.86 | list row height 67 / 260; content starts at 24 / 89 |
| profile | the member page of that listing's seller (its address withheld) | `#/profile/mem-june`, a member's page: June Park | 0.85 | picture share 0.144 / 0.491; cards across 4 / 6 |

## Pairs, 390 by 844

| Pair | OfferUp page | Porchswap page | Score | Lowest rows (Porchswap / OfferUp) |
| --- | --- | --- | ---: | --- |
| home | https://offerup.com/ | `#/`, the start page | 0.92 | picture share 0.459 / 0.674; top bar height 117 / 165 |
| search | https://offerup.com/search?q=pair | `#/search?q=pair`, results for "pair" | 0.93 | picture share 0.48 / 0.76; top bar height 117 / 138 |
| item | the first listing on https://offerup.com/c/furniture (its address withheld) | `#/item/lst-0104`, a listing: waterproof commuter panniers | 0.83 | top bar height 117 / 57; card height 248 / 148 |

The lowest rows say where the pages still differ, and why:

- **Picture share.** Every picture on both sides had loaded when the pages were measured, so this row now compares the pages themselves. At 1280 the start pages agree (0.605 / 0.623). Elsewhere Porchswap shows less of its page as pictures because the fixture has fewer listings than OfferUp has near Seattle: nine results for "pair", three listings in Furniture and four on June Park's page, against grids of 24 and more. On a phone OfferUp's cards carry two lines of text under each photo and Porchswap's three, so photos take less of Porchswap's page. OfferUp's listing page adds thumbnails beside or under its photo and, further down, a map and more listings.
- **Top bar.** At 1280 the two differ by a few pixels (128 / 137 on the start page). On a phone OfferUp's start page has a third row, its For sale, Services, Jobs and Rentals buttons, so its top is taller (117 / 165); on a listing page OfferUp drops its search row and Porchswap keeps its header (117 / 57).
- **Fewer cards.** The Furniture category has three listings for sale in the fixture and June Park has four, so those grids are three and four cards wide where OfferUp's are four and six (3 / 4 and 4 / 6). The category page's content runs narrower for the same reason (870 / 1128).
- **A listing.** OfferUp puts a strip of thumbnails left of its photo, so its content starts further right (24 / 89); a Porchswap listing has one photo and no strip. Under the photo both now have a map of the seller's area; OfferUp's parts there are still taller (a long description, related searches), and Porchswap's are the description, the details, the area map and the meetup spots with their map.

The pairs are written as Porchswap / OfferUp. None of these is a missing page or a page in another state; the pictures in the report show each pair.

## Pages that are not measured

These are N/A: OfferUp shows them only to a signed-in member, and some only to two members dealing with each other or after a real payment. A help article or a store picture is not the page, so none stands in for one here. The screens of the same workflows that OfferUp and Mercari publish themselves are in [`../reference/`](../README.md#reference-comparison), compared by eye.

| Porchswap page | Why OfferUp's page cannot be measured |
| --- | --- |
| The form to sell (`#/selling/new`) | OfferUp asks a signed-out visitor to log in when Post is pressed (`reference/offerup-09-post-signed-out.png`) |
| My listings (`#/selling`, `#/selling/<listing>`) | needs an account with listings |
| Offers (`#/offers`, `#/offers/<offer>`) | needs an account; an offer received needs a second account that makes it (`reference/offerup-08-make-offer-signed-out.png` shows the log-in request) |
| Messages (`#/inbox`, `#/inbox/<conversation>`) | needs an account in a conversation with another member |
| Orders (`#/orders`, `#/orders/<order>`) | needs a real purchase paid with a card |
| Balance (`#/balance`) | needs an account with a balance from a real sale and a verified bank account |
| Notifications (`#/notifications`) | needs an account that has received notifications |
| Account (`#/account/...`), report and block | needs an account, and for report and block a conversation with another member |

## Commands

From the root of a copy of `main` at `4d815e7` with the package in `apps/porchswap`, with `pip install playwright` and Google Chrome:

```sh
# OfferUp, 1280 by 900 (and the same with --width 390 --height 844 into phone/, pages home, search and item)
python3 apps/porchswap/evidence/tools/measure-pages.py apps/porchswap/evidence/layout/reference.json --offerup --width 1280 --height 900 \
  --shots apps/porchswap/evidence/layout/shots-ref \
  home=https://offerup.com/ 'search=https://offerup.com/search?q=pair' category=https://offerup.com/c/furniture \
  item=https://offerup.com/c/furniture profile=https://offerup.com/c/furniture \
  --follow 'item=a[href*="/item/detail/"]' --follow 'profile=a[href*="/item/detail/"] -> a[href^="/p/"]' --redact item --redact profile

# Porchswap: start the Host on a new run, then measure in its session
node runtime/web/server.cjs --app porchswap --registry apps/porchswap/web.registry.json --run porchswap-layout --profile sandbox --port 4317
python3 apps/porchswap/evidence/tools/measure-pages.py apps/porchswap/evidence/layout/candidate.json --width 1280 --height 900 \
  --settle-ms 1500 --shots apps/porchswap/evidence/layout/shots-app --first "http://127.0.0.1:4317/#access=<the link the Host printed>" \
  'home=http://127.0.0.1:4317/#/' 'search=http://127.0.0.1:4317/#/search?q=pair' 'category=http://127.0.0.1:4317/#/search?category=furniture' \
  'item=http://127.0.0.1:4317/#/item/lst-0104' 'profile=http://127.0.0.1:4317/#/profile/mem-june'

# Score and write the report page
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/porchswap/evidence/layout/reference.json \
  apps/porchswap/evidence/layout/candidate.json --title "Porchswap beside OfferUp, 1280 by 900" > apps/porchswap/evidence/layout/layout-compare.txt
```

`measure-pages.py` runs the skill's own measuring code (`FACTS`, its bot-check test and its `shoot()`), loaded from `layout_facts.py`, on both sides, with what these pages need and the script has no option for:

- **Every picture loaded.** Both sites load a listing's picture only when its tile comes near the window, so a page measured as it first opens shows empty tiles further down. Before a page is measured, the window is scrolled down to 2400 px (what the picture covers) and back, and every picture box above that depth must hold a decoded picture: OfferUp's listing tiles, and Porchswap's photo boxes (`[data-photo]`, which also marks "No photo"). A page where one never does is not measured and gets no picture. What was found is in each page's facts, `picture_check`.
- **OfferUp's location cookies**, set to Seattle, WA, so that the place OfferUp guesses from the capturing machine's network address is in neither the page nor the picture.
- **Masks** for other people's photos, names, pictures and telephone numbers, for a seller's own description of a listing, and for the cookie notice, applied after the page is measured and before its picture is taken (a blur moves no box).
- **Bars fixed to the bottom of the window** (Porchswap's tab bar on a phone, OfferUp's Ask and Make offer bar) are hidden in the pictures of both sides, after measuring: a picture of the whole page would otherwise draw them part-way down, across the content.
- **`--follow`**, for the listing and member pages, which have no fixed address, and `--first`, to open Porchswap's access link in the same session.

Nothing was typed into OfferUp and no account was used. The measuring pictures are not kept: the report has its own copies in `report/shots/` and `phone/report/shots/`.

## Files

- `reference.json`, `candidate.json`: the measured facts of each page, 1280 by 900. The OfferUp listing and member pages are recorded with their IDs withheld (`/item/detail/<id withheld>`, `/p/<id withheld>`), and the member's name is withheld from the page title.
- `layout-compare.txt` (and `layout-compare.json`): the score of each pair, every compared structure, and the average.
- `report/`: the report page and its pictures.
- `phone/`: the same at 390 by 844.

In the OfferUp pictures, sellers' photos (served from `images.offerup.com`) and adverts are blurred, and so are members' names and pictures, the member's name on a member page wherever it is written, any telephone number, and the seller's own description on a listing page (it can say where they live); the cookie notice is hidden, not accepted. OfferUp's own category pictures (`static.offerup.com`), which show no one's belongings, are left as they are. What each picture had masked is in its facts, `masked_in_picture`.
