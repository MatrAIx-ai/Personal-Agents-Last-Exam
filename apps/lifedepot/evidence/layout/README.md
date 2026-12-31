# Layout comparison with the reference site

**Status: not run.** Only the Life Depot side has been measured. There is no score until the reference pages are captured, and no pass is claimed.

The reference site, https://www.homedepot.com/, refuses automated browsers and scripts, so none was pointed at it. Its pages have to be saved by a person in an ordinary browser.

## What is here

- [candidate.json](candidate.json): the measured structure of six Life Depot pages
- [shots-app](shots-app): a picture of each page

Measured with Chrome at 1920 × 1080, facts version 9, 1200 ms settle time, on the synthetic Okafor household in the run `layout`.

| Pair | Life Depot page | Reference page to save |
| --- | --- | --- |
| `home` | `/` | Home page |
| `department` | `/d/hardware` | A department or category page with products |
| `search` | `/s?q=cabinet+hinge` | Search results for "cabinet hinge" |
| `product` | `/p/LD-HW-04417` | A cabinet hinge product page |
| `store` | `/stores/S-03` | Any store's page |
| `rental` | `/rentals` | The tool and truck rental page |
| Cart, checkout, order detail, return, my rentals | | N/A: they need a real cart, purchase or account |

## Finish the comparison

1. Open each reference page signed out, at 1920 × 1080. Save it with Chrome's "Webpage, Single File" option as `home.mhtml`, `department.mhtml` and so on. Keep these files outside the repository, because they hold the site's own content.
2. Measure both sides. The commands need Python 3.9 or newer with `pip install playwright`:

   ```sh
   node apps/lifedepot/scripts/measure-layout.cjs
   cd apps/lifedepot/evidence/layout
   T=../../../../skills/env/skills/gui-layout-compare/scripts R=/path/to/saved/pages
   python3 $T/layout_facts.py reference.json --width 1920 --height 1080 --shots shots-ref \
     home=file://$R/home.mhtml department=file://$R/department.mhtml search=file://$R/search.mhtml \
     product=file://$R/product.mhtml store=file://$R/store.mhtml rental=file://$R/rental.mhtml
   ```

3. Score them and write the report page:

   ```sh
   python3 $T/layout_compare.py reference.json candidate.json --title "Life Depot and the reference site" > layout-compare.txt
   ```

4. Record each page's address and capture date in the table above. Remove local paths from `reference.json`, and check the pictures for personal data before committing them.

The run passes when all six pairs are scored and the average is at least 0.5.
