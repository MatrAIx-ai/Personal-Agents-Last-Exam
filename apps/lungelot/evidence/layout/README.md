# Layout comparison of the Membership and Cancel pages (gui-layout-compare)

This folder is the measured layout evidence for the GUI reference comparison of `docs/submission-evidence.md` section 1. It was made with the repository's skill `skills/env/skills/gui-layout-compare` (`SKILL.md`, facts version 9). Both sides were measured in Chromium at 390 x 844 and scored from 0 to 1. [`../README.md`](../README.md) section 7 keeps the GUI evidence index.

**Result: the run is incomplete, not a pass.** The `membership` pair scores 1.00. The `cancel` pair is unscored, because its reference page has no structure the skill can score. The last line of [`layout-compare.txt`](layout-compare.txt) reads:

```
average 1.00 over 1 page(s), pass mark 0.50  ->  incomplete
```

Under the skill, a run passes only when every requested pair is scored and the average reaches 0.50. The `cancel` reference is a public page that opens without sign-in, so the skill's N/A rule does not apply to it. That pair stays in both facts files. Whether the reviewer accepts the scored pair together with the reason below is the reviewer's decision. Open [`report/index.html`](report/index.html) from a checkout; GitHub shows HTML as source. This is a layout result, not App acceptance.

| Pair | Score | Facts (Lungelot vs reference, agreement) |
| --- | --- | --- |
| `membership` | 1.00 (similarity 0.985, ceiling 0.97) | top bar 64 vs 64 (100%); content start 24 vs 24 (100%); content width 342 vs 320 (94%); cards 1 across vs 1 (100%), 342 vs 342 px wide (100%), 100 vs 97 px tall (97%); picture share 46% vs 45% (99%) |
| `cancel` | unscored: "the reference shows no content column, card grid or list" | top bar 64 vs 60; picture share 17% vs 28%; content column (24, 328 px wide), card grid (1 across, 342 x 233) and heading 34 px on the Lungelot page only |

**Why `cancel` is unscored.** The reference, B2 `/members/cancel`, is short:

- a hero picture with the headline set over it;
- one paragraph, one bulleted offer and one question;
- two centred choice buttons, each with a line under it;
- a footnote, then the site footer.

The facts need at least 12 pieces of text below the top bar, outside the footer and within the first 2400 px, before they name a content column. A diagnostic run of the same measuring code listed 10 on B2. B2 also has no card grid and no list, so `layout_compare.py` leaves the pair unscored whatever the Lungelot page shows. Lungelot's Cancel page was still shaped after B2, judged by eye (see "What was tuned").

**Before this tuning.** The same reference facts were measured against the pages of the first version (the GUI of `c3da3e4`), on the evaluation dataset at its clock. `membership` scored 0.67 (similarity 0.646):

| Fact | Lungelot | Reference |
| --- | --- | --- |
| Top bar | 56 | 64 |
| Content start | 16 | 24 |
| Content width | 358 | 320 |
| Cards | 2 across, 174 x 145 | 1 across, 342 x 97 |
| Picture share | 7% | 45% |

`cancel` was unscored for the same reason as now, and the run was incomplete.

## Files

- `reference.json`: the facts of the two reference pages. The strip step removed every `shot`. Each `url` is the path of the page the MHTML was saved from, read from the file's own `Snapshot-Content-Location` header. The file holds geometry, colours, type sizes and two paths, and names no site.
- `candidate.json` and `shots-app/`: the facts and pictures of the two Lungelot pages.
- `layout-compare.txt`: the comparison as `layout_compare.py` prints it.
- `report/`: the side-by-side report page. `report/shots/` holds a Lungelot picture only, and the reference panes read "no picture: measured without --shots".

**Not committed:**

- the MHTML files and their full-page screenshots;
- the capture log;
- the pictures of the reference pages.

They are third-party material and stay outside the repository, on the author's machine. A report with both sides' pictures, made from the same facts with the same scores, is kept with them for the PR conversation.

## How the reference pages were saved

- **When and how.** On 2026-12-15, from 06:50:39 to 07:00:32 UTC, seven public pages of references A and B were saved as single-file MHTML, each with a full-page screenshot. They were saved in the author's own browser session by a computer-use assistant the author operates:
  - one page at a time;
  - in phone emulation at 390 x 844;
  - not signed in;
  - non-essential cookies refused where a banner asked;
  - no location granted;
  - no form submitted and no membership choice activated.
- **The two scored references.**
  - A2 `/gym-memberships/`, saved 06:50:39 UTC.
  - B2 `/members/cancel`, saved 06:52:59 UTC.
  - Both times come from the Date field of each file.
- **The other pages saved** (A1, A3, A4, A6, and B's membership-options page) are help and information pages. They were measured into a separate facts file, outside this folder, for reading only and are not scored, because a help article about a step is not that step's page.
- **Masking.** Nothing personal showed, so nothing is masked.
- **The capture log.** Each capture is logged with:
  - the file and the URL;
  - the time saved (UTC) and the viewport;
  - the banners and prompts;
  - who saved it and what is masked.
- **Disclosures.**
  - This route departs from the plan's "human-captured" reference screenshots and from the reviewer's request to drive A's pages by hand.
  - A's terms of use have not been read yet.
  - B's terms of use restrict automated access. The author decided to save B's pages this way, and this is disclosed here.

**How they were measured.**

- **No network.** Both files were measured with the skill's `layout_facts.py` unchanged, in Chromium launched with an unreachable proxy, so nothing could be fetched. All 72 subresource requests of the two pages were answered from the archives, and none failed.
- **Fallback font.** The saved pages render here in a fallback font rather than the sites' web fonts, so their text wraps differently from the screenshots saved with them. At 390 px, A2 renders 9,565 px tall against 9,111 px in its screenshot, and B2 1,681 px against 1,663 px.
- **The A2 perk picture.** One picture in A2's perks section does not render from the archive. Its 342 x 342 box keeps its place and counts as a picture, as it does on the live page.

## Run and versions

| Item | Value |
| --- | --- |
| App | lungelot 1.0.0 (`apps/lungelot`). The working tree was measured before it was committed, on top of `c3da3e4`. The GUI files measured: `gui/style.css` SHA-256 `2aa9795fa3a9b88f5c4ca44b16311c0829587c82ffe0643fe636fec27378d689`, `gui/src/app.js` `7b1f9d2f01dbaf598b6116c7ccb50107bd4d6d3f45ff1cdca280b972464e2372`, `gui/index.html` `b4a6f4464bee7a3da17e00ba738afc041245cd6888e1f9623e6fe98717e4a35a`. |
| Host | the public Web Host `runtime/web/server.cjs` (runtime 1.6.0, profile `sandbox`), started by `examples/web-demo.cjs --seed default` on Node 22.23.5 |
| Run measured | the evaluation dataset `data/default-seed.json` (SHA-256 `b420494683384ef2b12eabeb4141e06b87d3eadfa5ecaf8695b28b967e4b49c2`) at its clock, 2026-11-18T09:00:00-07:00. Both pages were measured in one browser context opened with the access link (`--first`). |
| Browser | Chromium 141.0.7390.37, headless, from Python Playwright 1.56.0 (`--browser chromium`), the same on both sides |
| Viewport | 390 x 844 CSS px, device scale 1, on both sides: the phone width of the pages and of the saved references |
| Settle time | reference: 4,000 ms after each load. Lungelot: 2,500 ms after each load. |
| Measured | reference from 08:26:48 UTC on 2026-12-15 (both pages and five information pages until 08:27:23); Lungelot from 08:27:25 to 08:27:37 UTC. These are the final pages: the capture in [`../README.md`](../README.md) section 7 ran on the same GUI files and data |

## Pairs

Lungelot URLs start with the address the Host prints, `http://127.0.0.1:<port>/`. The README's provenance line maps the reference letters to the sites.

| Pair | Lungelot page and state | Reference page and state |
| --- | --- | --- |
| `membership` | `#page=membership&view=plans`: the plan comparison as it opens (row M1a, capture step 02): the two plan cards with "Current plan" on All Clubs, the included features, how prices are set, and four questions, all collapsed | A2 `/gym-memberships/`: the plan chooser as it opened, with non-essential cookies refused |
| `cancel` | `#page=cancel`: the Cancel page as it opens (row C0, capture step 43), "Before you cancel" with its three options | B2 `/members/cancel`: the page as it opened, with its retention offer and its cancellation choice, neither activated |

## N/A pairs

These pairs have no reference page, so they are left out of both facts files:

- **Freeze:** no public freeze page was found. B2 shows a retention offer and a cancellation choice and no freeze option, and none of the saved A pages is a freeze page. The Freeze page follows the Cancel page's frame, and [`../README.md`](../README.md) section 7 compares its rules with the reference pages' rule text.
- **Billing and receipts:** charges, cards, payments and receipts are signed-in pages at A, B and C. There is a rule comparison in [`../README.md`](../README.md) section 7. The page shares the frame measured here: the same header, padding and picture band.

## What was tuned

The sizes the facts depend on are custom properties in `gui/style.css`. Lungelot keeps its own brand, text, colours and drawn pictures: the references' white headers stand against Lungelot's dark one, and colours are listed but not scored.

| Property | Before | Now | Why |
| --- | --- | --- | --- |
| `--top-h` | 56px | 64px | A2's top bar is 64 px. B2's is 60 px; that is the difference kept, because Lungelot has one header for every page and only `membership` is scored. |
| `--page-pad` | 16px | 24px | A2's text starts 24 px from the edge |
| `--tile-cols` | 2 | 1 | see "The included features" below |
| `--tile-min-h` | 112px | 0px | see "The included features" below |
| `--band-h` | none | 184px | the picture band behind the Billing and Freeze titles |
| `--band-tall-h` | none | 380px | the taller band of the Cancel page |
| `--plans-hero-h` | 148px | removed | the separate 148 px plan picture became the band behind the plan cards |
| Body text | 15px | 16px | A2's body text is 16 px |
| Section titles | 17px | 21px | to match the references' larger headings by eye |

- **The included features** on the plan comparison are now a list one across, each row an icon, a title and a line, between rules. This follows A2's perk rows, which are one across and 342 x 97 px. Lungelot's rows are 342 x 100 px. Before, they were six tiles two across, 174 x 145 px.
- **Plan comparison.** As A2's H1 and both plan cards sit on one full-width picture band, the title, the lede, the Updated line and both plan cards now sit on a full-width band. It carries the drawn club-floor picture (`/media/hero/plans.svg`, scaled to cover the band under a tint). The "Current plan" label is a badge at the card's top right, where A2 has its own badge.
- **What the picture share is made of.** The totals agree (46% vs 45%), but they are made of different pictures:
  - A2: its band, 390 x 744 px from y 64, plus one 342 x 342 px picture in its first perk row.
  - Lungelot: one band, 390 x 1,100 px from y 160, which holds the full plan cards with their feature lists. There is no second picture.
  - These sizes come from a diagnostic run of the same measuring code.
- **Page colour.** The facts give the plan comparison's page colour as #0c3440 (unscored). The band is taller than the window, so the measuring code takes the band's background as the page colour. The page itself is #f1f4f3, as on the Cancel page.
- **Cancel.** As B2's headline sits on its hero picture, the title sits on a 380 px band with the drawing of the member's home club; the notice line follows under it. As B2's two centred choices are, the three "Before you cancel" options are centred, without card borders, each with a pill button. "Continue to cancel" is a solid pill.
- **Billing and Freeze.** They use the same title band with the home club's drawing. The overview keeps its own hero card with that drawing.
- **Kept difference in `membership`:** content width 342 vs 320 (94%). Lungelot's rows run to the column's edge, while A2's perk rows leave room for an expand arrow.

## Commands

From the repository root, with Python 3.9 or newer, `pip install playwright` and `python3 -m playwright install chromium`, and Node 18 or newer.

**Step 2, the Lungelot side.** Start the Host on the evaluation dataset. It prints the access link `http://127.0.0.1:<port>/#access=<token>`:

```sh
node apps/lungelot/examples/web-demo.cjs --seed default
```

Then, in a second shell, with the printed link:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/lungelot/evidence/layout/candidate.json \
  --width 390 --height 844 --browser chromium --settle-ms 2500 --shots apps/lungelot/evidence/layout/shots-app \
  --first "http://127.0.0.1:<port>/#access=<token>" \
  membership="http://127.0.0.1:<port>/#page=membership&view=plans" cancel="http://127.0.0.1:<port>/#page=cancel"
```

**Step 2, the reference side.** This step needs the saved MHTML files, which are not distributed. `A2.mhtml` and `B2.mhtml` stand for them, and `OUT.json` and `DIR` must be outside the repository. The second command removes the pictures and replaces each file URL by the path of the page the file was saved from:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py OUT.json --width 390 --height 844 --browser chromium \
  --settle-ms 4000 --shots DIR membership="file:///ABSOLUTE/PATH/A2.mhtml" cancel="file:///ABSOLUTE/PATH/B2.mhtml"
python3 -c "import json,sys; from urllib.parse import urlsplit, unquote
d=json.load(open(sys.argv[1]))
for v in d.values():
    v.pop('shot', None); u = urlsplit(v['url'])
    if u.scheme == 'file':
        head = open(unquote(u.path), 'rb').read(4096).decode('latin-1').splitlines()
        u = urlsplit(next(x for x in head if x.lower().startswith('snapshot-content-location:')).split(':', 1)[1].strip())
    v['url'] = u.path + ('?' + u.query if u.query else '')
open(sys.argv[2], 'w').write(json.dumps(d, indent=1) + '\n')" OUT.json apps/lungelot/evidence/layout/reference.json
```

**Step 3, the scores and the report page:**

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/lungelot/evidence/layout/reference.json \
  apps/lungelot/evidence/layout/candidate.json --title "Lungelot pages beside the reference pages (390 x 844)" \
  --report apps/lungelot/evidence/layout/report > apps/lungelot/evidence/layout/layout-compare.txt
```

The last line of `layout-compare.txt` reads `average 1.00 over 1 page(s), pass mark 0.50  ->  incomplete`.
