# Wirewalk: layout comparison with X

Wirewalk's pages are measured against X's pages in a real browser with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/` on `main` at `a53babc`), as part 3 of `docs/gui-standard.md` on `main` (`4d815e7`) asks. The skill compares the structure the browser laid out (top bar, side rail, columns, content column, cards, list rows, picture share) and scores each pair from 0 to 1.

The score supports layout review; it is not App acceptance, which follows the implementation checklist. It adds to the reference screenshots and the ordered sequences of the GUI evidence index; it does not replace them.

**Result: pass, 0.61, complete.** All five requested pairs are scored (`layout_compare.py --json`: `status: pass`, `complete: true`), and their average is **0.61** against the default pass mark of 0.50. The page as pushed before this round (package `aa22794`) scores **0.41** against the same references. The five pairs cover five different X pages and five different Wirewalk routes; no page is shared, so there is one average. Open [report/index.html](report/index.html) from a checkout (GitHub shows HTML files as source) to see each pair side by side.

## Pairs and scores

| Pair | X page (saved file) | Wirewalk page and state | Evidence screens | Before (`aa22794`) | Layout (2854118a) |
| --- | --- | --- | --- | ---: | ---: |
| home | Home, "For you", signed in: https://x.com/home (`home.mhtml`) | Home, `#/feed`, run A | reference-w1-01 · w1-01 | 0.27 | **0.56** |
| post | A NASA post with its replies: https://x.com/NASA/status/2127855687975747659 (`post.mhtml`) | Tessa Lu's reply and its conversation, `#/feed//p10`, run A | reference-w1-03, -04 · w1-03, w1-04 | 0.41 | **0.55** |
| profile | NASA's profile: https://x.com/NASA (`profile.mhtml`) | Tessa Lu's profile, `#/account/tessa-lu`, run A | reference-w1-05 · w1-05 | 0.55 | **0.67** |
| search | Search "train canceled", Latest, with the filters panel: https://x.com/search?q=train%20canceled&src=typed_query&f=live (`search.mhtml`) | Results for "Quillfeather", `#/search/q%3DQuillfeather`, run A | reference-w2-01 · w2-01 | 0.54 | **0.88** |
| bookmarks | History → Bookmarks, signed in: https://x.com/i/history (`bookmarks.mhtml`) | Bookmarks after a bookmark is added, `#/bookmarks`, run B | reference-w3-02 · w3-03 | 0.27 | **0.37** |
| **Average** | | | | 0.41 | **0.61** |

**Same page, same state.** Each pair shows one page type on both sides, at 1360×900:
- Home is the feed from the top.
- The post page is a post with its replies.
- The profile is a profile from the top.
- Search shows latest results for a query.
- Bookmarks is the signed-in reader's saved posts.

The X side is signed in, as the reader is on Wirewalk. The report flags four pairs as "more alike another reference page". X's pages share one template (navigation, a 600 px timeline and a 350 px side column), so each Wirewalk page resembles all five X pages, and most closely the one whose timeline holds short text posts. The pictures show the right pairing.

## What changed in this round

Two changes to Wirewalk's page (`gui/src/app.js`), both from this comparison:

- **Two blocks across the window.** Like X, the page is now a navigation block on the left and a 990 px block with the timeline and the side column, the space left over shared between them. Before, it was a three-column grid. Columns agree at 100% on every pair (67% and 58% before).
- **Side panels on Home and search.** Like X, these two pages stack panels in the side column: "About this feed", "Recently bookmarked" (the three latest bookmarks, from `wirewalk.bookmarks.list`) and "On this page" (the accounts whose posts the list shows). The pages make no new reads for them, and nothing is ranked or suggested. X stacks panels on its Home and search pages only, and so does Wirewalk.

## Where the pages differ

These are the worst rows of each structure table in [layout-compare.txt](layout-compare.txt).

| Pair | Score | Worst rows (Wirewalk / X, agreement) | Explanation |
| --- | ---: | --- | --- |
| bookmarks | 0.37 | list rows 598 × 167 px, 7 cells / none, 0% each; picture share 1% / 22%, 6%; content starts at 340 / 114, 34%; content width 568 / 1118, 51% | X's Bookmarks shows the contributor's own saved posts. In the first 2400 px there are four, three of them with large images or video, and only two are 540 px tall or less. So X has no list in the skill's sense (three rows or more) and a high picture share. Wirewalk's saved posts are short synthetic text posts, which form a list. Its text starts at the timeline because 127 bookmarks give the timeline most of the page's text. Changing this would mean inventing media for synthetic posts, so the difference is kept and explained. |
| post | 0.55 | list rows none / 598 × 119 px, 4 cells, 0% each; picture share 5% / 16%, 33% | X's NASA post has a long list of replies. Tessa Lu's reply in the dataset has one ancestor and one reply, two cells, fewer than the three the skill needs for a list. |
| home | 0.56 | list rows 598 × 146 px, 6 cells / none, 0% each; picture share 2% / 16%, 12%; content starts at 340 / 114, 34% | In the first 2400 px, X's Home has a "Show 28 posts" bar and four posts. All four carry media and are taller than 540 px, so there is no list. Wirewalk's feed is short text posts. |
| profile | 0.67 | list row height 124 / 46, 37%; picture share 5% / 22%, 21%; content starts at 340 / 114, 34% | X's largest list on NASA's profile is a set of short 46 px rows; Wirewalk's is Tessa Lu's posts (124 px). Banners and avatars appear on both sides. X's post media has no counterpart in Wirewalk's text posts. |
| search | 0.88 | picture share none / 7%, 0%; card height 262 / 364, 72% | The first results for "Quillfeather" carry no link card or image. |

**Pictures.** Wirewalk's dataset has one post image (the Fennick St departure board). Its other pictures are avatars (40 px), profile banners and link-card pictures (104 px), all original artwork made for Wirewalk; see the App README, Web page. The skill counts pictures of 100 px or more, so 40 px avatars do not count. X's timelines carry large photos and videos.

The board picture near the bottom of Wirewalk's Home loads lazily, as pictures below the window do. When the page is measured, it has not arrived yet, so the picture shows its dark frame with the image description. The skill counts a picture by its box, so it is counted either way.

**Content start.** The skill takes the 5th percentile of the left edges of the page's text. On X that is the left navigation (x = 114). On Wirewalk's profile, Bookmarks and Home it is the timeline (x = 340). Wirewalk's text posts put more lines of text into the first 2400 px than X's media posts do, so the navigation's few labels fall below the 5th percentile.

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

  The average stays 0.61, so the measured facts keep the pages as X shows them.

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

**Wirewalk's side.** Wirewalk's pictures show only the evaluation dataset's invented people and original artwork, and are not blurred.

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
| App | Wirewalk at 2854118a (`gui/src/app.js` sha256 `44dd9d172c9bd746…`), on the public Web Host `runtime/web/server.cjs` of `main` `a53babc` (merged into the branch), Node 22.23.2. "Before" is the pushed head `db99de4` (package `aa22794`), measured from a `git archive` export of that commit with its own runtime. |
| Runs | Synthetic only: the evaluation dataset, reader Priya (`ww-priya`), at the dataset clock 2026-10-10 21:10 PDT. Run `layout-a` is as shipped. Run `layout-b` is the same, after an Agent MCP session bookmarks Pine Hollow Neighbors' post p18 at the clock, as the browser test's W3 does from the page; it is used for `bookmarks` only. Both are started by `capture/wirewalk-hosts.cjs`. |
| Browser | Google Chrome 158.0.8127.107, headless, through Playwright 1.56.0 on Python 3.13.7, for every page on both sides. |
| Viewport, settle | 1360×900 on both sides, the desktop viewport of the GUI evidence; settle time 1200 ms (the default). |
| Captured | X: saved 2026-12-02 06:29–06:31 UTC, measured 2026-12-02 11:55 UTC. Wirewalk: measured 2026-12-02 12:22 UTC. Before: measured 2026-12-02 07:43 UTC. |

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

# Step 3
python3 $S/layout_compare.py $L/reference.json $L/candidate.json --title "Wirewalk and X: layout comparison" > $L/layout-compare.txt
python3 $S/layout_compare.py $L/reference.json $L/before/candidate.json --no-report > $L/before/layout-compare.txt
```

**Reproducible.** Running step 3 again on the committed files gives the same `layout-compare.txt` and `before/layout-compare.txt`, byte for byte. Every `shot` path in `reference.json` and `candidate.json` resolves to a picture in `shots/`. `report/index.html` loads nothing from elsewhere. The skill's scripts are used unchanged; `capture/publish.py` loads the skill's own `layout_facts.py` (its `load` and `FACTS`) to check each picture against the facts.

**Re-checked on the final package; see the evidence index.** The candidate side was measured on `2854118`; later commits change the page only on its error paths and add tests and capture scripts, so the candidate facts are measured again on the final package and compared byte for byte, and the evidence index records the result.

## Files

- `reference.json`, `candidate.json`: the measured facts of the five X pages and of Wirewalk, in pair order. With `shots/`, they are enough to rerun step 3 and rebuild the report.
- `shots/`: the ten pictures the facts name: the skill's own pictures, with X's blurred.
- `layout-compare.txt`: step 3's output, with every structure table.
- `report/`: the report page and its copies of the pictures.
- `before/candidate.json`, `before/layout-compare.txt`: the facts and scores of the pushed page (`aa22794`) against the same references. The facts have no pictures.
- `capture/`:
  - `wirewalk-hosts.cjs` starts the two runs;
  - `publish.py` checks each page against the raw facts, applies and checks the blur, takes the skill's picture and writes the published facts. With `--screens DIR` it writes instead the five X reference screens of the GUI evidence index (`docs/validation/wirewalk/evidence/reference-w1-01.jpg`, `-w1-03`, `-w1-05`, `-w2-01`, `-w3-02`): the first screen, 1360×900, of each saved page, with the same checks and blur;
  - `ads.py` measures the five saved pages again with their ads hidden, for the **Ads** table above;
  - `reblur.py` blurs the two older X captures the evidence index keeps (the bookmark confirmations of 2026-11-30, `reference-w3-01.jpg` and `-w3-03.jpg`, which no saved page holds) to the same rule: the right-hand panels' contents at 9 px.
- **Not kept:** the saved X files, the raw measurement folder and `hosts.json`, whose access links open a session.
