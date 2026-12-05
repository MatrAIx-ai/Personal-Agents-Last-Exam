# Wirewalk: layout comparison with X

Wirewalk's pages are measured against X's pages in a real browser with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/` on `main` at `a53babc`), as part 3 of `docs/gui-standard.md` on `main` (`4d815e7`) asks. The skill compares the structure the browser laid out (top bar, side rail, columns, content column, cards, list rows, picture share) and scores each pair from 0 to 1.

The score supports layout review; it is not App acceptance, which follows the implementation checklist. It adds to the reference screenshots and the ordered sequences of the GUI evidence index; it does not replace them.

**Result: pass, 0.65, complete (revision of 2026-12-05).** All five requested pairs are scored (`layout_compare.py --json`: `status: pass`, `complete: true`), and their average is **0.65** (0.6549) against the default pass mark of 0.50. All five pairs are at or above the pass mark; **bookmarks is the lowest, 0.5052, barely above it**, and the media and list-row differences behind it remain (see "Where the pages differ"). The first measurement of the real pictures (package `27d98668`) scored 0.64 with bookmarks at 0.49, below the pass mark; the round before the pictures (package `2854118a`, drawn pictures) scored 0.61 with bookmarks at 0.37; the page as pushed before that (package `aa22794`) scores **0.41**. The five pairs cover five different X pages and five different Wirewalk routes; no page is shared, so there is one average. Open [report/index.html](report/index.html) from a checkout (GitHub shows HTML files as source) to see each pair side by side.

**This revision re-measured Wirewalk's side only.** The X side is unchanged: `reference.json` and the X pictures in `shots/` are the files of 2026-12-02, and the saved X pages they came from are not at hand (they stay on the contributor's machine). Wirewalk's five pages were measured again on 2026-12-05 against those committed X facts, with the same commands (see "How it was measured"). The phone width has no X reference in this folder (the scope promises Wirewalk at a small width, not an X mobile comparison), so only the desktop viewport, 1360×900, is measured.

## Pairs and scores

| Pair | X page (saved file) | Wirewalk page and state | Evidence screens | Before (`aa22794`) | Drawn pictures (`2854118a`) | Real pictures (`27d98668`) | **Current** |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| home | Home, "For you", signed in: https://x.com/home (`home.mhtml`) | Home, `#/feed`, run A | reference-w1-01 · w1-01 | 0.27 | 0.56 | 0.57 | **0.57** |
| post | A NASA post with its replies: https://x.com/NASA/status/2127855687975747659 (`post.mhtml`) | Tessa Lu's reply and its conversation, `#/feed//p10`, run A | reference-w1-03 · w1-03, w1-04 | 0.41 | 0.55 | 0.51 | **0.55** |
| profile | NASA's profile: https://x.com/NASA (`profile.mhtml`) | Tessa Lu's profile, `#/account/tessa-lu`, run A | reference-w1-05 · w1-05 | 0.55 | 0.67 | 0.76 | **0.76** |
| search | Search "train canceled", Latest, with the filters panel: https://x.com/search?q=train%20canceled&src=typed_query&f=live (`search.mhtml`) | Results for "Quillfeather", `#/search/q%3DQuillfeather`, run A | reference-w2-01 · w2-01 | 0.54 | 0.88 | 0.89 | **0.89** |
| bookmarks | History → Bookmarks, signed in: https://x.com/i/history (`bookmarks.mhtml`) | Bookmarks after a bookmark is added, `#/bookmarks`, run B | reference-w3-02 · w3-03 | 0.27 | 0.37 | 0.49 | **0.51** |
| **Average** | | | | 0.41 | 0.61 | 0.64 | **0.65** |

**Same page, same state.** Each pair shows one page type on both sides, at 1360×900:
- Home is the feed from the top.
- The post page is a post with its replies.
- The profile is a profile from the top.
- Search shows latest results for a query.
- Bookmarks is the signed-in reader's saved posts.

The X side is signed in, as the reader is on Wirewalk.

**The "more alike another reference page" flags.** The report marks four pairs, each with its own score and the X page it resembles more:
- bookmarks, 0.51: more alike the X post page (0.80);
- home, 0.57: more alike the X search page (0.87);
- post, 0.55: more alike the X bookmarks page (0.87);
- profile, 0.76: more alike the X post page (0.87).

Search (0.89) carries no flag. X's pages share one template (navigation, a 600 px timeline and a 350 px side column), so each Wirewalk page resembles several X pages, and the tool measures structure only. The pictures show the right pairing: the contributor looked at a side-by-side picture of every pair (see "Looked at, by the contributor"), and each shows the same kind of page on both sides, though not always the same amount of it.

## What changed last (2026-12-05): the accounts panel on a post and on Bookmarks

X's right column stacks panels on all five saved pages; on Bookmarks they are "What's happening" and "Who to follow", on a post "Relevant people" and "What's happening". Wirewalk stacked panels on Home and search only, and an earlier version of this README wrongly said X does the same. The post page and Bookmarks now show the "On this page" panel that Home and search already had: the first four accounts, in order, with their number. On Bookmarks they are the accounts of the posts listed; on a post page only the conversation's accounts, not those under "Quoted by" or "Reposted by". It is read from the list on screen; nothing is ranked or suggested, and no read was added. The profile keeps "About this feed" alone, because its list is one account's own. The initials in these panels were also made readable (8 px to 13 px type).

Effect on the measured facts (`layout-compare.txt` against the previous commit), and no others:
- **bookmarks:** content width 930 → 1,051 px (agreement 83% → 94%), so 0.49 → 0.51. The score moves because the second panel puts more text in the right column; list rows and picture share are unchanged. The margin over the pass mark is 0.005.
- **post:** content starts at 81 → 116 px (71% → 98%) and content width 1,175 → 1,138 px (94% → 97%), so 0.51 → 0.55.
- home, profile and search: facts identical. The Home and search pictures differ only in the panel's initials.

## What changed before that (2026-12-05): real pictures

The reviewer's review of 2026-12-05 asked for real pictures, a pass on every pair and a check of the marked pairs. The page's pictures are now 180 Wikimedia Commons photographs in place of drawn SVG files (profile banners, link-card pictures and organization avatars; people keep drawn initials, as text), and the "About this feed" panel gained a note and a link to the Picture credits page. Wirewalk's side was measured again; no layout rule was changed in that step (package `27d98668`). The differences from the round before (`layout-compare.txt` against the previous commit) are these facts, and no others:
- **content starts at / content width** on bookmarks (340 → 124 px, 568 → 930 px) and profile (340 → 124, 665 → 930): the skill's 5th percentile of text left edges now falls at the navigation (X: 114 px), as it does on X, so these two rows agree at 92% instead of 34%. Post moved the other way (116 → 81, 1,122 → 1,175 px), which lowers its agreement from 98% to 71% and its score from 0.55 to 0.51. These rows depend on how many text lines the first 2400 px hold in the navigation, timeline and side column; the new panel note and the pictures change that count. The contributor did not find a single cause beyond this.
- **card height** on home and search: the side panel "About this feed" is 299 px tall instead of 262 px (its new note), closer to X's 326 and 364 px.
- **picture share did not rise:** profile 5% → 4%, bookmarks 1%, home 2%, search none, post 5%. The photographs are mostly 104 px link cards and 134 px avatars and the banner; against X's large media they hardly move the share.

### Earlier round (package `2854118a`, drawn pictures)

Two changes to Wirewalk's page (`gui/src/app.js`), both from this comparison:

- **Two blocks across the window.** Like X, the page is now a navigation block on the left and a 990 px block with the timeline and the side column, the space left over shared between them. Before, it was a three-column grid. Columns agree at 100% on every pair (67% and 58% before).
- **Side panels on Home and search.** Like X, these two pages stack panels in the side column: "About this feed", "Recently bookmarked" (the three latest bookmarks, from `wirewalk.bookmarks.list`) and "On this page" (the accounts whose posts the list shows). The pages make no new reads for them, and nothing is ranked or suggested.

## Where the pages differ

These are the worst rows of each structure table in [layout-compare.txt](layout-compare.txt).

| Pair | Score | Worst rows (Wirewalk / X, agreement) | Explanation |
| --- | ---: | --- | --- |
| bookmarks | 0.51 | list rows 598 × 167 px, 7 cells / none, 0% each; picture share 1% / 22%, 6%; content starts at 124 / 114, 92%; content width 1051 / 1118, 94% | X's Bookmarks shows the contributor's own saved posts. In the first 2400 px there are four, three of them with large images or video, and only two are 540 px tall or less. So X has no list in the skill's sense (three rows or more) and a high picture share. Wirewalk's saved posts are short synthetic text posts, which form a list. Changing this would mean inventing media for synthetic posts, so the difference is kept and explained. |
| post | 0.55 | list rows none / 598 × 119 px, 4 cells, 0% each; picture share 5% / 16%, 33% | X's NASA post has a long list of replies. Tessa Lu's reply in the dataset has one ancestor and one reply, two cells, fewer than the three the skill needs for a list. |
| home | 0.57 | list rows 598 × 146 px, 6 cells / none, 0% each; content starts at 340 / 114, 34%; content width 813 / 1160, 70%; picture share 2% / 16%, 12% | In the first 2400 px, X's Home has a "Show 28 posts" bar and four posts. All four carry media and are taller than 540 px, so there is no list. Wirewalk's feed is short text posts. |
| profile | 0.76 | list row height 124 / 46, 37%; cells per row 5 / 3, 60%; picture share 4% / 22%, 19%; content width 930 / 1105, 84% | X's largest list on NASA's profile is a set of short 46 px rows; Wirewalk's is Tessa Lu's posts (124 px). Banners and avatars appear on both sides. X's post media has no counterpart in Wirewalk's text posts. |
| search | 0.89 | picture share none / 7%, 0%; card height 299 / 364, 82% | The first results for "Quillfeather" carry no link card or image. |

**Pictures.** Wirewalk's dataset has one post image (the Fennick St departure board, a rendered board kept as dataset content that the tasks read text from). Its other pictures are 180 Wikimedia Commons photographs: organization avatars (40 px on lists, 134 px on a profile), profile banners and link-card pictures (104 px); people's avatars are drawn initials. See the App README, Web page, and the Picture credits page (`#/credits`). The skill counts pictures of 100 px or more, so 40 px avatars do not count. X's timelines carry large photos and videos.

The board picture near the bottom of Wirewalk's Home loads lazily, as pictures below the window do. When the page is measured, it has not arrived yet, so the picture shows its dark frame with the image description. The skill counts a picture by its box, so it is counted either way.

**Content start.** The skill takes the 5th percentile of the left edges of the page's text. On X that is the left navigation (x = 114). On Wirewalk's Home it is the timeline (x = 340); on its profile, Bookmarks and search it is now the navigation (x = 124), as on X; on the post page it is x = 116. Wirewalk's text posts put more lines of text into the first 2400 px than X's media posts do, so the navigation's few labels fall below the 5th percentile.

**Ads.** The saved X pages are measured as they are, ads included.
- **What is there.** No post labelled "Ad" or "Promoted" falls in the measured first 2400 px of any page. Every page has one promoted trend in the right-hand "What's happening" panel (90 px tall), and Home also has X's "Subscribe to Premium" box (178 px) at the top of that column.
- **What they enter.** Both sit in the right-hand column, so they enter only its facts. Measured again with them hidden (`capture/ads.py`, with the skill's own `load()` and `FACTS`), these facts and scores move:

  | Pair | Facts with the ads → without | Score |
  | --- | --- | --- |
  | home | content width 1,160 → 1,159 px | 0.56 either way |
  | post | content width 1,105 → 1,062 px | 0.55 either way |
  | profile | content width 1,105 → 1,062 px | 0.67 → 0.68 |
  | search | content width 1,118 → 1,113 px; card height 364 → 308 px | 0.88 → 0.89 |
  | bookmarks | content width 1,118 → 1,113 px | 0.37 either way |

  The average stayed 0.61 in the round of `2854118a`, so the measured facts keep the pages as X shows them. **Historical:** this table was measured on 2026-12-02 against the old Wirewalk pages and was not repeated on 2026-12-05, because it needs the saved X files (see "This revision re-measured Wirewalk's side only"); the ads sit in the X side, which did not change.

## How the X references were taken

- **Saved by hand.** On 2026-12-02 between 06:29:31 and 06:31:41 UTC, the contributor saved the five pages from their own Chrome, signed in to their own X account, with "Save as, Webpage, Single File". The window was 1360 px wide; the viewport was 755 px tall, the most the display allows.
- **Not published.** The files hold the contributor's account and other people's posts. They stay on the contributor's machine, outside the repository. `reference.json` names each page by its public address only.
- **Render check.** Each file was rendered at 1360×900 in installed Google Chrome before it was measured. All five show X's left navigation, the top of the page and the timeline from the top.
- **Facts checked against a plain render.** The skill's facts for each file equal the facts its `FACTS` function gives for a plain Chrome render of the same file (`goto`, then wait for `load`). `capture/publish.py` repeats this check on every page before it takes a picture.
- **The skill's own pictures.** The report's pictures are the skill's own: its `shoot()` takes the first 2400 px of the page at the window's width, as `layout_facts.py --shots` does. `capture/publish.py` takes them again, so that X's pictures can be blurred first. All ten were checked against a 1360×900 render of the same page: each shows the page from the top, with the same navigation, header and timeline as the first screen.
- **Pictures are not byte-identical between runs.** Each run of `capture/publish.py` takes the pictures again, so the JPEG bytes can differ slightly from run to run. The facts, and therefore `layout-compare.txt`, do not differ.

## Pictures and personal data

**One treatment.** Every X picture gets the same blur, and the before comparison uses the same five references. The treatment follows the blur rule for reference pictures:
- people, third-party pictures and the contributor's account are blurred;
- the page's structure and X's interface stay readable.

**How it is applied.** `capture/publish.py` applies the blur to the page as CSS after the page is measured. It then:
- measures the page again and stops if any fact changed, so the blur moves nothing;
- checks the blur before and after the picture, and deletes the picture if a check fails.

| On X's pages | Treatment |
| --- | --- |
| Every post: author name, handle, avatar, text, media | blurred, 9 px; its photos, video and link cards 24 px |
| Every other picture: avatars, banners, photos, topic and team logos | 24 px |
| The account row (the contributor's name, handle and avatar) | blurred |
| What X picks for the account: the right-hand panels' contents (news, trends, topic panels, people to follow), Home's personal topic tabs, the "Followed by" line on a profile | blurred |
| On Bookmarks, every saved post (the contributor's own saved items) | 40 px |
| X's interface: navigation, tabs, buttons, X's own panel headings, the search box, the search filters, the footer links | readable |
| NASA's own name, handle, profile text and counts on its profile | readable: a public organization, named by the page's public address in `reference.json` |

**What the checks require before and after each picture:**
- every visible image, video, canvas and background image is under a blur;
- the account's name and handle are readable nowhere (both are read from the account row at run time and never stored);
- no other handle is readable, apart from NASA's own on its profile;
- in the right-hand column, nothing is readable but X's own headings, the search box, the search filters, X's interface-only boxes and the footer;
- the selectors that must find something on each page do, so a renamed X element cannot slip through unblurred.

**Checked by eye.** All five X pictures were checked whole and in full-size crops:
- the header, the account row and the right-hand column;
- the largest lettering in the media: a chart on Home, a poster on the post page and a logo on Bookmarks.

In the crops, only X's interface and NASA's own header are readable.

**Wirewalk's side.** Wirewalk's pictures show the evaluation dataset's invented people as drawn initials, the rendered departure board and Commons photographs of objects, places and animals, and are not blurred.

**Files.** The committed files hold no local path, access link, account name, handle or post text. `reference.json` and `candidate.json` keep only the skill's measurements, with `url` set to the public X address or the Wirewalk route, and `shot` set to the committed picture.

## N/A: no measurable X page

These rows of the GUI evidence index have no pair. They are left out of both measurement lists, as the skill asks.

| Evidence row | Why N/A |
| --- | --- |
| W2, the quoted post's source page (w2-03) | Not a separate pair: on X it is a post page like `post`, measured there. |
| W3, the bookmark confirmation and removal (w3-02, w3-06) | X shows "Added to your Bookmarks" and "Removed from your Bookmarks" as toasts that vanish after a few seconds, and no saved page holds them. They stay screenshot-only in the evidence index (reference-w3-01, -03). |
| W4, private bookmarks in two accounts | X has no page that shows two accounts. |
| S1–S5, M1 | Wirewalk's own conflict, retry, empty, read-only, time-zone and small-screen states. The scope comment promises Wirewalk at a small width, not an X mobile reference. |

## How it was measured

| Item | Value |
| --- | --- |
| App | **Current (2026-12-05):** Wirewalk's page with `gui/src/app.js` sha256 `dcd5a9462eb8b90a…` (this folder is part of the package, so it cannot name its own commit), on the public Web Host `runtime/web/server.cjs` of `main` `a53babc` (merged into the branch), Node 22.23.5. The measurement of `27d98668` that scored 0.64 is in the history of this folder. **Earlier round (historical):** Wirewalk at `2854118a` (`gui/src/app.js` sha256 `44dd9d172c9bd746…`), Node 22.23.2. "Before" is the pushed head `db99de4` (package `aa22794`), measured from a `git archive` export of that commit with its own runtime. |
| Runs | Synthetic only: the evaluation dataset, reader Priya (`ww-priya`), at the dataset clock 2026-10-10 21:10 PDT. Run `layout-a` is as shipped. Run `layout-b` is the same, after an Agent MCP session bookmarks Pine Hollow Neighbors' post p18 at the clock, as the browser test's W3 does from the page; it is used for `bookmarks` only. Both are started by `capture/wirewalk-hosts.cjs`. |
| Browser | **Current:** Google Chrome 158.0.8127.108, headless, through Playwright 1.56.0 on Python 3.13.18, for Wirewalk's pages. **Earlier round:** Google Chrome 158.0.8127.107, Playwright 1.56.0, Python 3.13.7, for every page on both sides; the X side is that measurement. |
| Viewport, settle | 1360×900 on both sides, the desktop viewport of the GUI evidence; settle time 1200 ms (the default). |
| Captured | X: saved 2026-12-02 06:29–06:31 UTC, measured 2026-12-02 11:55 UTC (not repeated). Wirewalk: measured **2026-12-05 07:55:29 to 07:55:45 UTC** (hosts on ports 8750 and 8751 in place of 4450 and 4451); the earlier round measured it 2026-12-02 12:22 UTC. Before: measured 2026-12-02 07:43 UTC. |

Steps 2 and 3 of the skill, from the repository root, with `S=skills/env/skills/gui-layout-compare/scripts`, `L=apps/wirewalk/evidence/layout`, `RAW` a folder outside the repository and `M` the folder holding the five saved files:

```sh
# Step 2, X: the five saved pages
python3 $S/layout_facts.py $RAW/reference.json --width 1360 --height 900 --shots $RAW/shots-ref \
  home=file://$M/home.mhtml post=file://$M/post.mhtml profile=file://$M/profile.mhtml \
  search=file://$M/search.mhtml bookmarks=file://$M/bookmarks.mhtml

# Step 2, Wirewalk: the two runs (hosts.json holds access links: keep it out of the repository)
node $L/capture/wirewalk-hosts.cjs . $RAW/hosts.json $RAW/state &
A=<run layout-a access link>; B=<run layout-b access link>; H=http://127.0.0.1:4450; HB=http://127.0.0.1:4451
python3 $S/layout_facts.py $RAW/cand-a.json --width 1360 --height 900 --shots $RAW/shots-app --first "$A" \
  home="$H/#/feed" post="$H/#/feed//p10" profile="$H/#/account/tessa-lu" search="$H/#/search/q%3DQuillfeather"
python3 $S/layout_facts.py $RAW/cand-b.json --width 1360 --height 900 --shots $RAW/shots-app --first "$B" \
  bookmarks="$HB/#/bookmarks"
# $RAW/before.json: the same two commands, run on hosts started from an export of db99de4, merged into one file

# Publish: pictures (blurred on X) and facts without local paths, with the same NAMEs on both sides
python3 $L/capture/publish.py --skill $S --raw $RAW --mhtml $M --hosts $RAW/hosts.json --out $L
# 2026-12-05, without the saved X files: copy the committed reference.json to $RAW and publish Wirewalk's side only
python3 $L/capture/publish.py --skill $S --raw $RAW --reuse-reference --hosts $RAW/hosts.json --out $L

# Step 3
python3 $S/layout_compare.py $L/reference.json $L/candidate.json --title "Wirewalk and X: layout comparison" > $L/layout-compare.txt
python3 $S/layout_compare.py $L/reference.json $L/before/candidate.json --no-report > $L/before/layout-compare.txt
```

**Reproducible.** Running step 3 again on the committed files gives the same `layout-compare.txt` and `before/layout-compare.txt`, byte for byte. Every `shot` path in `reference.json` and `candidate.json` resolves to a picture in `shots/`. `report/index.html` loads nothing from elsewhere. The skill's scripts are used unchanged; `capture/publish.py` loads the skill's own `layout_facts.py` (its `load` and `FACTS`) to check each picture against the facts.

**Which package.** The candidate side was measured on 2026-12-05 with `gui/src/app.js` as under "How it was measured" (`dcd5a9462eb8b90a…`). The `app.js` committed with this folder (`936c6e228baddc88…`) has one later line: a navigation empties the "On this page" panel until the new list is drawn, so a failed read cannot leave the last page's accounts there. It was not measured again, because loaded pages do not change: the `#app` markup after Home, a search, a post page, Bookmarks, a profile and Picture credits, at 1360 and 390 px wide, was compared before and after the line, and differed only inside the panel where it is hidden (profile and Picture credits), which no longer keeps the previous page's entries. The facts of the earlier rounds (`2854118a` and `27d98668`, kept here only as table columns) are not committed as current files; their scores are those recorded in earlier versions of this README.

## Looked at, by the contributor

This is the contributor's own check, not an independent review. On 2026-12-05 the contributor looked at a side-by-side picture (the X picture left, the Wirewalk picture right, the first 1,100 px of each) of all five pairs, including every one marked "more alike another reference page" and every one below 0.60:
- **bookmarks (0.51, marked, below 0.60):** both show a signed-in reader's saved posts under a "Bookmarks" heading in a timeline column, with navigation on the left and a side column of two panels on the right. The X side shows media posts that are taller than Wirewalk's text posts and no list the skill recognises; the same kind of page, a different amount of media.
- **home (0.57, marked, below 0.60):** both show a signed-in feed from its top, the left navigation, the timeline and a side column; X's posts carry media, Wirewalk's are mostly short text posts.
- **post (0.55, marked, below 0.60):** both show one post at the top with its replies below and the same navigation and side column; Wirewalk's page is short because the dataset post has one reply.
- **profile (0.76, marked):** both show a profile from the top with a banner, an avatar, the name and counts, tabs or a "Posts" heading and the account's posts.
- **search (0.89, not marked):** both show results for a query in the timeline column with a search box on top.

The tool's warning compares structure only and the X pages share one template, so the warning is not read as a wrong pairing here. The contributor did not find a pair with a different page on one side.

## Files

- `reference.json`, `candidate.json`: the measured facts of the five X pages and of Wirewalk, in pair order. With `shots/`, they are enough to rerun step 3 and rebuild the report.
- `shots/`: the ten pictures the facts name: the skill's own pictures, with X's blurred.
- `layout-compare.txt`: step 3's output, with every structure table.
- `report/`: the report page and its copies of the pictures.
- `before/candidate.json`, `before/layout-compare.txt`: the facts and scores of the pushed page (`aa22794`) against the same references. The facts have no pictures.
- `capture/`:
  - `wirewalk-hosts.cjs` starts the two runs;
  - `publish.py` (with `--reuse-reference`, added on 2026-12-05, it keeps the committed X side and publishes Wirewalk's five pages only, for a re-measure when the saved X files are not at hand) checks each page against the raw facts, applies and checks the blur, takes the skill's picture and writes the published facts. With `--screens DIR` it writes instead the five X reference screens of the GUI evidence index (`docs/validation/wirewalk/evidence/reference-w1-01.jpg`, `-w1-03`, `-w1-05`, `-w2-01`, `-w3-02`): the first screen, 1360×900, of each saved page, with the same checks and blur;
  - `ads.py` measures the five saved pages again with their ads hidden, for the **Ads** table above;
  - `reblur.py` blurs the two older X captures the evidence index keeps (the bookmark confirmations of 2026-11-30, `reference-w3-01.jpg` and `-w3-03.jpg`, which no saved page holds) to the same rule: the right-hand panels' contents at 9 px.
- **Not kept:** the saved X files, the raw measurement folder and `hosts.json`, whose access links open a session.
