# Inkwell: layout measured against Dropbox Sign

`docs/gui-standard.md` (section 3) asks for the pages to be measured against the original product with the repository's `gui-layout-compare` skill. This directory is that run: four pages of Dropbox Sign's web app, saved from the author's own account, beside the Inkwell pages in the same state, measured in a real browser and scored from 0 to 1.

| | |
| --- | --- |
| Result, 1280 by 900 | **average 1.00 over the 2 scorable pairs, pass on those two** (list 1.00, profile 1.00; pass mark 0.5). Counted over all four pages, as `docs/gui-standard.md` counts a run, 2 of 4 pairs are scored, which makes the run incomplete: the other 2, sign and completed, are visual-only: on Dropbox Sign's signing page and in its document viewer the document is a picture of the PDF page. They were measured all the same; their facts and pictures are in [`visual-only/`](visual-only/) and they are compared by eye below |
| Result, 390 by 844 | **no scorable pair**: both pairs, list and sign, are visual-only, because at this width no row of Dropbox Sign's documents list is as wide as a list row must be (520 px) and its signing page is a picture. Facts and pictures: [`visual-only/phone/`](visual-only/phone/) |
| Report page | [`report/index.html`](report/index.html): each scored pair's two pictures side by side, its score and its structure table. The visual-only pairs are shown in this file, from `visual-only/`. GitHub shows an HTML file as source; open the report from a checkout |
| Skill | `skills/env/skills/gui-layout-compare/` of `main` at `40393ae` (6 December 2026; facts version 9), merged into this branch; ceiling 0.97, pass mark 0.5 |
| App | the commit that holds this file. `main` at `40393ae` is merged into the branch (a merge, not a rebase), so the skill, the Host and the package were all run from the branch itself |
| Host and run | `runtime/web/server.cjs` with `apps/inkwell/web.registry.json`, run `inkwell-layout`, profile `sandbox`, a fresh state directory, on a free port (39463 in this run): `fixtures/minimal.json`, the synthetic account of Rowan Ellery (`inkwell-rowan`), at its clock, 18 November 2026, 09:00 PST (-08:00). Opened with `--first` and the Host's access link, so every page is measured in that session |
| Browser | Google Chrome 158.0.8127.36, headless, through Python Playwright 1.64.1 (Python 3.13). Device scale 1, locale en-US, time zone America/Los_Angeles. Settle time 2500 ms on both sides |
| Pictures | `picture_check` in the facts: every picture box above 2400 px held a decoded picture when the page was measured and photographed. On Dropbox Sign's signing page that is the one picture of the document page (at both widths), and in its document viewer the two pictures of the signed document's pages (see "How the Dropbox Sign pages were saved"); the other Dropbox Sign pages and every Inkwell page have none |
| Reference | Dropbox Sign's web app (`app.hellosign.com`), the author's own free account with three test agreements, saved on 10 December 2026 (05:39 UTC). How the pages were saved and what was hidden is below |

## Pairs, 1280 by 900

| Pair | Dropbox Sign page | Inkwell page | Score | Lowest rows (Inkwell / Dropbox Sign) |
| --- | --- | --- | ---: | --- |
| list | Documents, https://app.hellosign.com/home/manage | `#/envelopes`, the open envelopes (`gui/d01-envelopes-open.png`) | 1.00 | content starts at 48 / 32 (84%); content width 1136 / 1128 (99%) |
| profile | Settings, Profile tab, https://app.hellosign.com/home/myAccount?current_tab=profile | `#/account`, the profile (`gui/d12-account.png`) | 1.00 | content width 831 / 820 (99%); list row height 50 / 51 (98%) |
| sign | a document waiting for the account holder's signature, https://app.hellosign.com/sign/&lt;document ID withheld&gt; | `#/envelopes/env-rr-roof`, the roof repair agreement, waiting for Rowan's signature | visual-only | top bar 121 / 96, not scored |
| completed | a signed document in Dropbox Sign's document viewer, https://app.hellosign.com/editor/view/super_group_guid/&lt;document ID withheld&gt; | `#/envelopes/env-bm-renters`, the completed renters insurance policy (`gui/d06-completed.png`) | visual-only | top bar 121 / 128, not scored |

Every other row of both scored pairs agrees at 100%: top bar 57 / 57; on the list two columns, the widest 1040 / 1040, and list rows 992 px wide, 64 px tall, with 5 cells; on the profile a side rail of 240 px on the left, the content starting 24 / 24 px into the main area, and rows 992 px wide with 2 cells.

The lowest row, and why:

- **List, content starts at 48 / 32.** The skill takes the 5th percentile of the left edges of the text below the top bar. Both pages put their section names at 48 px and a link or two at the foot of that column at 32 px (Dropbox Sign has two, Pricing and Products; Inkwell one, "How signing works"). Inkwell's list has about twice as much text below the top bar, because each row has a second line with the sender and when it is due, so its 5th percentile falls on the section names at 48 px.

The pairs are written as Inkwell / Dropbox Sign. Neither is a missing page or a page in another state; the pictures in the report show each pair.

## Visual-only pairs

On Dropbox Sign's signing page and in its document viewer the document is a picture of the PDF page, so the page has no text column, grid or list for the skill to measure. `layout_compare.py` leaves such a pair unscored ("the reference shows no content column, card grid or list") and its report shows the reason without pictures. If they stayed in the measured lists, the skill's verdict would read "incomplete" whatever the other pairs scored, so they are kept apart: they were measured all the same, their facts are in `visual-only/reference.json` and `visual-only/candidate.json` (at 390 by 844 in `visual-only/phone/`), and their pictures are here. A picture is the page's first 2400 px, as the skill takes it, so an Inkwell picture runs longer than the window.

| Dropbox Sign | Inkwell | |
| :---: | :---: | :--- |
| <img src="visual-only/shots-ref/sign-0b6f395ca14ac202374d5cff678b71157d0bef7e00c3045e9b80aab4ffb85276.jpg" width="380"> | <img src="visual-only/shots-app/sign-0b6f395ca14ac202374d5cff678b71157d0bef7e00c3045e9b80aab4ffb85276.jpg" width="380"> | **sign, 1280 by 900.** Same: a bar above the document with how many required fields are left, a button that leads to the first one (Dropbox Sign's Get started, Inkwell's Start) and a menu of other actions at its right end, and the fields marked where they stand in the document (Dropbox Sign's "Click to sign" box, Inkwell's "Sign here" tag on the signature line). Different: Dropbox Sign's brand bar is dark and its toolbar holds only the count, the button and the menu (96 px); Inkwell keeps its white top bar and adds Back, the title and Save in its title bar (121 px). Dropbox Sign shows the PDF page nearly as wide as the window; Inkwell's document is text on a gray desk, with each field under its clause |
| <img src="visual-only/shots-ref/completed-4ddb3e96801a1ee2b77dc5247c0db478d5f97a93b90e7cdb09f5f51d43764b08.jpg" width="380"> | <img src="visual-only/shots-app/completed-4ddb3e96801a1ee2b77dc5247c0db478d5f97a93b90e7cdb09f5f51d43764b08.jpg" width="380"> | **completed, 1280 by 900.** Same: the top bar, a second bar with the document's title on the left and the download on the right, and the document centered on gray below. Different: Dropbox Sign also has Share and "Back to documents" in that bar (128 px); Inkwell has Back on the left and "Download a copy" (121 px), and puts the certificate of completion and the activity under the document. Dropbox Sign shows the signed PDF page itself, blurred in the picture; Inkwell's document is text, with the filled fields and the signature in place |
| <img src="visual-only/phone/shots-ref/list-a330395cc0a53ad1207736546afff4735940937564bbf75ce1edad40780d9139.jpg" width="250"> | <img src="visual-only/phone/shots-app/list-a330395cc0a53ad1207736546afff4735940937564bbf75ce1edad40780d9139.jpg" width="250"> | **list, 390 by 844.** Same: a top bar (52 / 49 px), the heading, the tab with the search box under it, the status filter, and one row per document with a status dot and a square icon button for its action. Different: Dropbox Sign keeps a "…" menu on each row and opens its sections from a menu button at the top left; Inkwell drops the row menu at this width, gives each row the sender, when it is due and the day it came, and has a bar of sections at the foot of the window (hidden in the picture, as the measuring tool hides any bar fixed to the bottom). The skill finds no content column, card grid or list on Dropbox Sign's page at this width (a list row must be wider than 520 px), so the pair is unscored; on Inkwell's it counts the rows as one column of cards 358 px wide |
| <img src="visual-only/phone/shots-ref/sign-0b6f395ca14ac202374d5cff678b71157d0bef7e00c3045e9b80aab4ffb85276.jpg" width="250"> | <img src="visual-only/phone/shots-app/sign-0b6f395ca14ac202374d5cff678b71157d0bef7e00c3045e9b80aab4ffb85276.jpg" width="250"> | **sign, 390 by 844.** Same: the count of required fields left and the button to the first one in one line above the document, and a menu of other actions. Different: Dropbox Sign shrinks the PDF page to the width of the phone (96 px of bars); Inkwell sets the document as text at a readable size (108 px of bars), so its page is longer. The small box under Dropbox Sign's "Click to sign" shows the name the test agreement gives its text field (文本框1, "Text box 1"), set when the agreement was prepared: the document's own field name, not the page's language |

## Pages that are not measured

The earlier 37 public screens in [`../reference/`](../README.md#public-screens-of-three-products) (DocuSign's guided tour, Acrobat Sign's tutorial videos, Dropbox's help article) are qualitative references only and are not in the measured lists: they are other products' screens, or Dropbox Sign's older interface, at other sizes and in other states, not the pages themselves. These Inkwell pages are N/A, with no Dropbox Sign page to measure them against:

| Inkwell page | Why there is no Dropbox Sign page |
| --- | --- |
| Permissions (`#/permissions`, `#/permissions/<permission>`) and New permission (`#/permissions/new`) | Dropbox Sign has no standing permission for an assistant: nothing in it lets someone else sign for the account holder within set limits |
| Notifications (`#/notifications`) | Dropbox Sign's web app has no in-app list of notifications; it notifies by email (the email settings are on the Profile tab) |
| The sign, decline and reassign questions (on `#/envelopes/<envelope>`) | each is a dialog over the signing page, not a page; the page under it is the sign pair |
| How signing works (`#/account/rules`) | Inkwell's own rules as a help page; Dropbox Sign's help is a separate help-center site, and a help article is not a page of the app |

The list with every envelope (`#/envelopes?status=all`) and the other envelopes are the list and sign or completed pages in another state.

## How the Dropbox Sign pages were saved

- **Account.** The author's own free Dropbox Sign account, holding three test agreements: two waiting for the account holder's signature and one signed. The sign pair is one of the two, the completed pair the signed one.
- **Signing in.** By hand, in an ordinary Google Chrome 158 window with a profile of its own, started with a local debugging port. Only after the author had signed in did a script attach to that window over the DevTools protocol, open the pages and save each with CDP `Page.captureSnapshot` (MHTML). Before saving, a short script in that window, at the author's request, chose English US as the account's display language on the Profile tab and pressed that form's own Save; nothing else on the form changed. The saving script itself typed, signed and sent nothing, and the agreement waiting for a signature was only opened. Dropbox Sign's cookie notice had been closed with its x button (not accepted) in this browser profile and did not show again; the measuring tool hides its frame in any case. The phone pages were saved from the same window emulating a phone at 390 by 844 (device scale 3, touch).
- **The drawn document pages.** Dropbox Sign's document viewer draws each page of the PDF on a `<canvas>`, and a saved page keeps the canvas but not what is drawn on it. Before each page was saved, every drawn canvas (two, both on the completed page) was replaced in place by an `<img>` of what it showed, at the same size and with the same class and style, so the saved page shows the signed document. The signing page shows its document as a picture already and needed nothing.
- **Where the saved pages are.** The six MHTML files (`list`, `sign`, `completed`, `profile`, `phone-list`, `phone-sign`) hold the account's name and email address, so they are kept on the author's machine, outside the repository, and are not committed. The facts files are enough to score again; measuring again needs the saved pages.
- **What was hidden.** `measure-pages.py --reference` measures each page first and then, before taking its picture, blurs (12 px) everything that shows the account holder: every picture (rendered document pages, avatars, drawn signatures), every element whose text or value holds the account holder's name, initials or an email address, and every label that names them. The terms come from a file kept outside the repository (`--private-terms`), one per line; they are not in any file here. A blur moves no box, so the facts are those of the page as it was. Each page's facts record what was blurred (`masked_in_picture`) and the search made afterwards (`mask_check`: the frames searched, the elements blurred, and `sharp`, the matches still sharp, which is 0 for every page). The tool refuses to take a picture while anything that matches is still sharp. Large text keeps its word shapes under the blur (the test document's own title, on the signing page and in the document viewer); none of it is personal.
- **Addresses.** The two document IDs (40 hexadecimal digits each) are withheld from the facts and from this file: the addresses read `<id withheld>`.
- **The check.** `INKWELL_PRIVATE_TERMS=<the same terms file> node apps/inkwell/scripts/check-private.cjs` searches every file of the package for the terms and for email addresses outside the example domains, fails on any saved page (`.mhtml`), and checks that every page in this directory's `reference.json` files records the blur and zero sharp matches, and that every reference picture here is one that measurement made. It passed on these files.

## Commands

From the root of the repository at the commit that holds this file, with `pip install playwright` and Google Chrome:

```sh
# Dropbox Sign, 1280 by 900: the four saved pages in one run, into a folder <out> outside the repository
cd <the folder with the saved pages>
python3 <repository>/apps/inkwell/evidence/tools/measure-pages.py <out>/reference.json \
  list=file://$PWD/list.mhtml sign=file://$PWD/sign.mhtml completed=file://$PWD/completed.mhtml profile=file://$PWD/profile.mhtml \
  --reference --private-terms <the terms file, outside the repository> \
  --source list=https://app.hellosign.com/home/manage --source sign=https://app.hellosign.com/sign/<document ID> \
  --source completed=https://app.hellosign.com/editor/view/super_group_guid/<document ID> \
  --source 'profile=https://app.hellosign.com/home/myAccount?current_tab=profile' \
  --shots <out>/shots-ref
# 390 by 844: list=phone-list.mhtml and sign=phone-sign.mhtml the same way, with --width 390 --height 844, into <out>/phone/

# Inkwell: start the Host on a new run, then measure in its session (and list and sign at 390 by 844 into <out>/phone/)
node runtime/web/server.cjs --app inkwell --registry apps/inkwell/web.registry.json --run inkwell-layout --profile sandbox --state-dir <a new folder>
python3 apps/inkwell/evidence/tools/measure-pages.py <out>/candidate.json \
  --first "http://127.0.0.1:<port>/#access=<the link the Host printed>" --shots <out>/shots-app \
  "list=http://127.0.0.1:<port>/#/envelopes" "sign=http://127.0.0.1:<port>/#/envelopes/env-rr-roof" \
  "completed=http://127.0.0.1:<port>/#/envelopes/env-bm-renters" "profile=http://127.0.0.1:<port>/#/account"

# Split the facts: list and profile are the measured lists; sign and completed go to visual-only/, the 390 pages to visual-only/phone/
python3 - <out> apps/inkwell/evidence/layout <<'EOF'
import json, os, shutil, sys
out, dst = sys.argv[1], sys.argv[2]
def put(src, names, to):
    for side, shots in (('reference', 'shots-ref'), ('candidate', 'shots-app')):
        facts = json.load(open(f'{src}/{side}.json'))
        keep = {k: facts[k] for k in names}
        os.makedirs(f'{to}/{shots}', exist_ok=True)
        for v in keep.values(): shutil.copy(f"{src}/{v['shot']}", f"{to}/{v['shot']}")
        json.dump(keep, open(f'{to}/{side}.json', 'w'), indent=1, ensure_ascii=False)
put(out, ['list', 'profile'], dst)
put(out, ['sign', 'completed'], dst + '/visual-only')
put(out + '/phone', ['list', 'sign'], dst + '/visual-only/phone')
EOF

# Score the measured lists and write the report page (and the same with --json > layout-compare.json)
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/inkwell/evidence/layout/reference.json \
  apps/inkwell/evidence/layout/candidate.json --title "Inkwell and Dropbox Sign" \
  --report apps/inkwell/evidence/layout/report > apps/inkwell/evidence/layout/layout-compare.txt
```

`measure-pages.py` (in [`../tools/`](../tools/)) runs the skill's own measuring code (`FACTS`, its bot-check test and its `shoot()`), loaded from `layout_facts.py`, on both sides, with what these pages need and the script has no option for:

- **Every picture loaded.** Before a page is measured, the window is scrolled down to 2400 px (what the picture covers) and back, and every picture box above that depth must hold a decoded picture; a saved page runs no script of its own, so it is scrolled from outside. What was found is in each page's facts, `picture_check`.
- **`--reference`**: the blur and the search after it, described above, and the cookie notice hidden, not accepted.
- **Bars fixed to the bottom of the window** (Inkwell's bar of sections on a phone) are hidden in the pictures, after measuring: a picture longer than the window would otherwise draw them part-way down, across the content.
- **`--first`**, to open Inkwell's access link in the same session.

Nothing is typed into a page and nothing is clicked by the tool.

## Files

- `reference.json`, `candidate.json`: the measured facts of each page at 1280 by 900. The Dropbox Sign pages carry `masked_in_picture` and `mask_check`; their addresses have the document IDs withheld, and their titles hold nothing personal.
- `layout-compare.txt` and `layout-compare.json`: the score of each scored pair, every compared structure, and the average with the verdict (pass, complete).
- `report/`: the skill's report page and its copies of the scored pairs' pictures (`report/shots/`).
- `shots-ref/`, `shots-app/`: the pictures of the scored pairs as the measurement took them, the blurred Dropbox Sign pages and the Inkwell pages, named in the facts (`shot`); `layout_compare.py --report` can be run again from these files alone.
- `visual-only/`: the facts and pictures of the sign and completed pairs, and `visual-only/phone/` those of both pairs at 390 by 844; they carry the same `masked_in_picture` and `mask_check` as the scored Dropbox Sign pages.
