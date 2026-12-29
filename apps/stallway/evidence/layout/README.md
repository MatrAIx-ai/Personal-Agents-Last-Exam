# Comparison with Shop

Four public pages of [Shop](https://shop.com/) were opened signed out in a new browser on 26 December 2026 (27 December UTC) and compared with the matching pages of Stallway: by eye, and with the repository's `gui-layout-compare` tool at 1280 × 900.

| Page | Shop | Stallway | Score |
| --- | --- | --- | --- |
| Home | [picture](shots-ref/home.jpg) | [picture](shots-app/home.jpg) | 0.51 |
| Search | [picture](shots-ref/search.jpg) | [picture](shots-app/search.jpg) | 0.87 |
| Product | [picture](shots-ref/product.jpg) | [picture](shots-app/product.jpg) | 0.71 |
| Store | [picture](shots-ref/store.jpg) | [picture](shots-app/store.jpg) | 1.00 |
| **Average** | | | **0.77, pass, pass mark 0.50** |

The bag and checkout pages are described in [bag-checkout.md](bag-checkout.md). [pages.md](pages.md) goes through every page.

[report/index.html](report/index.html) shows each pair side by side; GitHub shows its source, so open it from a checkout. All measured rows are in [scores.txt](scores.txt), the facts in [reference.json](reference.json) and [candidate.json](candidate.json), and the addresses, times and hashes of Shop's pages in [captures.json](../reference/captures.json).

## Run it again

From the root of the checkout, after a change to the App:

```sh
python3 -m venv /path/to/venv && /path/to/venv/bin/pip install playwright    # once; Google Chrome and Node 18 are needed too
LAYOUT_PYTHON=/path/to/venv/bin/python python3 apps/stallway/evidence/layout/score.py
```

It starts the App on a free port with a temporary state folder, measures the four pages, stops the App, writes everything in this folder except `reference.json` and `shots-ref/`, and prints the table above. It opens no page of Shop. The table above: the App in this commit, Chrome 159.0.8154.113, Node 18.16.0, 2.5 seconds to settle, the seeded account of Renata Vega.

`score.py reference NAME=URL ...` captures pages of Shop again. Shop changes its pages, so new captures give other numbers.

## The state of each pair

| Page | Shop | Stallway | Still different |
| --- | --- | --- | --- |
| Home | Signed out | `#/`, the seeded account | Stallway has no signed-out page. Its parcels, "Buy it again", followed stores and saved items have no counterpart on Shop's page. Shop's banner changes by itself |
| Search | "boots", no filter | `#/search?q=boots`, no filter, a full first page of 24 out of 26 | Shop loads more while scrolling and mixes suggestions and stores into the results |
| Product | A suede ankle boot at its regular price, first size chosen | `#/product/casual-suede-ankle-boots?size=8`, a suede ankle boot at its regular price, size chosen, not saved, not bought before | One color against two, seven pictures against three |
| Store | The store of that boot | `#/store/tilde`, the store of that boot, no sale | Stallway's account follows the store |

No page shows a toast, a dialog or an error; the script refuses to measure a page of Stallway that does. Shop's advertisement for its phone app is closed first. In the pictures of Shop, dots replace the delivery ZIP code it guesses and the first names of reviewers.

## Reading the scores

- **Home is only just above 0.50, at 0.51.** The page follows Shop's signed-in home, but the attached picture and the measurement are of the signed-out one, which has a two-row top bar and other cards. The tool finds it slightly more like Shop's store page. Read the pictures, not only the number.
- Product: choices, description, delivery and reviews are in the right column as at Shop. The tool takes the row "You might also like" across the page for the cards of the page, so the start and width of the text differ in the numbers.
- Search: Shop's results are six columns that the tool reads as one card across.

## What was taken over, and what is different on purpose

- Taken over: layout, sizes and colors. Search in the middle of the header, round category links, a large banner, filters in a row, six or seven products across, a tall picture beside the choices, violet for actions, near-white surfaces, black sale badges.
- Different: name, mark, icons, wording and pictures. No sign-in, no "Ask" button, no search by image, no app advertisement. Stores show their shipping and return terms, because the tasks depend on them.

## Not compared

| Page | Reason |
| --- | --- |
| Checkout form | Not reached; see [bag-checkout.md](bag-checkout.md) |
| Orders, parcels, returns | Need an account with a real purchase. N/A |
| Phone width | Shop's phone version is a native app |

Orders, parcels, returns and the phone width follow general knowledge of such apps. The pictures of Shop remain the material of Shop and of the stores they show. They are here for comparison only and are not used by the App.
