# ReelPulse GUI layout comparison (`gui-layout-compare`)

Measured 2026-12-16 with `skills/env/skills/gui-layout-compare/scripts/{layout_facts.py,layout_compare.py}`, Google Chrome (Playwright `--browser chrome`), settle time 2800 ms for the reference and 2000 ms for ReelPulse. ReelPulse ran on the PALE Web Host with the full `datasets/history/seed.json` loaded.

## Reference account

The reference is the public Instagram account of the coffee creator James Hoffmann, [`@jimseven`](https://www.instagram.com/jimseven/) (verified, about 854K followers), opened without signing in. The earlier captures of `instagram.com/jameshoffmann` showed a different, private person's account; they have been deleted from this folder (`shots-ref/`, `shots-ref-mobile/`, `reference*.json`) and replaced by the captures below.

## Results

| Viewport | Profile | Post | Average | Result (pass mark 0.50) |
| --- | ---: | ---: | ---: | --- |
| Desktop `1280×900` | 0.58 | 0.53 | **0.55** | pass |
| Mobile `390×844` | 0.41 | 0.82 | **0.61** | pass |

| Pair | Reference page | ReelPulse page |
| --- | --- | --- |
| `profile` | `https://www.instagram.com/jimseven/` | `/` |
| `post` | `https://www.instagram.com/jimseven/reel/Dg-vEfblWEg/` | `/posts/post-pub-tue-grinder-1` |

Reports: [`report/index.html`](report/index.html) and [`layout-compare.txt`](layout-compare.txt) (desktop); [`report-mobile/index.html`](report-mobile/index.html) and [`layout-compare-mobile.txt`](layout-compare-mobile.txt) (mobile). Facts: `reference*.json`, `candidate*.json`; pictures: `shots-ref*/`, `shots-app*/`.

## Notes

- **Sign-up popup.** Signed out, Instagram shows a sign-up popup over the profile and the reel page. The page itself is fully laid out underneath (header, 3-across square grid, reel with comment column, "More posts" grid), and that is what the tool measures; its close button has no text, so `--click` cannot dismiss it.
- **Mobile profile (0.41).** Our phone header has three rows (brand and actions, section tabs, search), 112 px tall against Instagram's 60 px, and our 3-across tiles are narrower than the tool's 150 px card minimum, so they are not counted as a card grid. The desktop profile, where both pages show a 3-across square grid, scores 0.58.
- **Post page.** Both show the picture beside a comment column on desktop and a "More posts" grid of square tiles under it.

## Pages with no public reference (N/A)

| ReelPulse view | Instagram or TikTok counterpart | Why N/A |
| --- | --- | --- |
| Planner (`/planner`) | Meta Business Suite planner, TikTok Studio posts | Needs a signed-in creator account |
| Brand Deals (`/sponsors`) | Instagram branded content tools | Needs a signed-in creator account |
| Insights (`/insights`) | Instagram professional dashboard | Needs a signed-in creator account |
| Circles (`/circles`) | Instagram Close Friends list | Needs a signed-in account |

These pages are checked in `../gui-clickthrough.json` (written by `scripts/gui-clickthrough.cjs`) and in the screenshots in `../screenshots/`.
