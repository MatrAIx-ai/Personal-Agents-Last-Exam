# Wirewalk: layout comparison with X

Wirewalk's pages are measured against X's pages in a real browser with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/` on `main` at `a53babc`), as part 3 of `docs/gui-standard.md` on `main` (`4d815e7`) asks. The skill compares the structure the browser laid out (top bar, side rail, columns, content column, cards, list rows, picture share) and scores each pair from 0 to 1.

The score supports layout review; it is not App acceptance, which follows the implementation checklist. It adds to the reference screenshots and the ordered sequences of the GUI evidence index; it does not replace them.

**Result: pass, 0.65, complete (revision of 2026-12-05).** All five requested pairs are scored (`layout_compare.py --json`: `status: pass`, `complete: true`), and their average is **0.65** (0.6547; 0.6549 before the footer of 2026-12-14, see "Which package") against the default pass mark of 0.50. All five pairs are at or above the pass mark; **bookmarks is the lowest, 0.5052, barely above it**, and the media and list-row differences behind it remain (see "Where the pages differ"). The first measurement of the real pictures (package `27d98668`) scored 0.64 with bookmarks at 0.49, below the pass mark; the round before the pictures (package `2854118a`, drawn pictures) scored 0.61 with bookmarks at 0.37; the page as pushed before that (package `aa22794`) scores **0.41**. The five pairs cover five different X pages and five different Wirewalk routes; no page is shared, so there is one average. Open [report/index.html](report/index.html) from a checkout (GitHub shows HTML files as source) to see each pair side by side.

**The desktop average does not show that the saved view is close.** The 0.65 average is carried by search (0.89) and profile (0.76). Bookmarks, the saved view, scores **0.51** (0.5052), 0.005 above the pass mark, and the tool flags it as more alike X's post page (0.80) than X's Bookmarks. Like every pair here, it is labelled qualitative (see "One rule for the qualitative label"): X's side is the contributor's own saved posts, mostly with large media, so X has no list in the skill's sense, while Wirewalk's saved posts are short synthetic text posts. Read the bookmarks score as a note on structure, not as evidence that the two saved views match.

**Phone width (revision of 2026-12-13).** Wirewalk's Home and Bookmarks at 699 px and less were aligned with X's phone pages and measured at 390×844 against X's phone Home and Bookmarks, saved on 2026-12-14 (UTC): **home 0.70, bookmarks 0.66 (flagged as more alike X's Home); both phone pairs are qualitative**, because the data differ (see "Phone width"); the alignment evidence there is the box-by-box layout table, not the scores. See "Phone width" below and [narrow/report/index.html](narrow/report/index.html). At desktop width the revision added only a "Picture credits" footer under the list, which the skill leaves out of its measurement; Wirewalk's side was published again with it, and the only facts that moved are the page height and, through it, the post page's picture share (see "Which package"). Every desktop score is unchanged to two decimals.

**This revision re-measured Wirewalk's side only.** The X side is unchanged: `reference.json` and the X pictures in `shots/` are the files of 2026-12-02, and the saved X pages they came from are not at hand (they stay on the contributor's machine). Wirewalk's five pages were measured again on 2026-12-05 against those committed X facts, with the same commands (see "How it was measured"). This desktop measurement is of the 1360×900 viewport only; the phone width is measured separately, in `narrow/` (see "Phone width").

## Pairs and scores

| Pair | X page (saved file) | Wirewalk page and state | Evidence screens | Before (`aa22794`) | Drawn pictures (`2854118a`) | Real pictures (`27d98668`) | **Current** | Label (one rule, below) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| home | Home, "For you", signed in: https://x.com/home (`home.mhtml`) | Home, `#/feed`, run A | reference-w1-01 · w1-01 | 0.27 | 0.56 | 0.57 | **0.57** | **qualitative** |
| post | A NASA post with its replies: https://x.com/NASA/status/2127855687975747659 (`post.mhtml`) | Tessa Lu's reply and its conversation, `#/feed//p10`, run A | reference-w1-03 · w1-03, w1-04 | 0.41 | 0.55 | 0.51 | **0.55** | **qualitative** |
| profile | NASA's profile: https://x.com/NASA (`profile.mhtml`) | Tessa Lu's profile, `#/account/tessa-lu`, run A | reference-w1-05 · w1-05 | 0.55 | 0.67 | 0.76 | **0.76** | **qualitative** |
| search | Search "train canceled", Latest, with the filters panel: https://x.com/search?q=train%20canceled&src=typed_query&f=live (`search.mhtml`) | Results for "Quillfeather", `#/search/q%3DQuillfeather`, run A | reference-w2-01 · w2-01 | 0.54 | 0.88 | 0.89 | **0.89** | **qualitative** |
| bookmarks | History → Bookmarks, signed in: https://x.com/i/history (`bookmarks.mhtml`) | Bookmarks after a bookmark is added, `#/bookmarks`, run B | reference-w3-02 · w3-03 | 0.27 | 0.37 | 0.49 | **0.51** | **qualitative** |
| **Average** | | | | 0.41 | 0.61 | 0.64 | **0.65** | |

### One rule for the qualitative label

A pair is labelled **qualitative** when its two sides show different data and that difference, not the layout, explains its lowest-agreeing scored rows. Wirewalk's records are synthetic and mostly short text posts. X's pages show real accounts' posts, mostly with large photos and video; on Home and Bookmarks they are chosen for, or saved by, the contributor's own account. Applied to all seven pairs, with the rows of [`layout-compare.txt`](layout-compare.txt) and [`narrow/layout-compare.txt`](narrow/layout-compare.txt):

| Pair | Lowest-agreeing scored rows | What drives them | Label |
| --- | --- | --- | --- |
| home (desktop) | list rows 0%, content start 34%, picture share 12% | X's "For you" timeline chosen for the contributor's account: four media posts in the first 2400 px (too tall for a list, few lines of text), and a promoted trend and X's Premium box in the right column; Wirewalk's synthetic text posts | qualitative |
| post (desktop) | list rows 0%, picture share 32% | NASA's post has a long list of replies with media; Tessa Lu's reply has one post above it and one reply | qualitative |
| profile (desktop) | list row height 37%, picture share 19%, cells per row 60% | NASA's posts carry media, and its largest list is a set of short 46 px rows; Tessa Lu's are text posts | qualitative |
| search (desktop) | picture share 0% (none against 7%) | X's results for "train canceled" carry media; Wirewalk's first results for "Quillfeather" carry no picture of 100 px or more. The structure rows agree at 82% or more | qualitative |
| bookmarks (desktop) | list rows 0%, picture share 6% | the contributor's own saved posts, mostly media; Wirewalk's synthetic text posts | qualitative |
| home (phone) | picture share 0%, card height 32%, content start 61% | the contributor's personalised "For you" feed, with an ad and mostly media posts; Wirewalk's text feed | qualitative |
| bookmarks (phone) | picture share 0%, top bar 36%, card height 49% | the contributor's own saved posts, mostly media, under History's tabs; Wirewalk's text posts | qualitative |

So **all seven pairs are qualitative**: their scores compare the laid-out structure only, and no score is evidence that the two sides look alike. The pass mark, the "pass" and the averages are the tool's output, reported as it gives them.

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

## Phone width (390×844): Home and Bookmarks (revision of 2026-12-13)

The review of 2026-12-13 asked to align the narrow Home and Bookmarks with X's and to measure them where an X capture is at hand. Both are in [`narrow/`](narrow/): `reference.json`, `candidate.json`, `layout-compare.txt`, the four pictures in `shots/`, the report page in `report/`, and in `before/` the facts and scores of the narrow page before the alignment.

**Result: home 0.70, bookmarks 0.66 (flagged), average 0.68; both pairs qualitative.** Before the alignment the same two pairs scored 0.69 and 0.66. Both pairs are labelled qualitative because the data on the two sides differ (see the table), so their scores compare structure only. The skill barely moves, for the reasons under "Why the phone scores barely move". The alignment evidence is the box-by-box table under "What changed at phone width", measured from the browser's own boxes (`getBoundingClientRect`): top bar 107 px on X's Home and Wirewalk's Home, bottom bar 54 px on both, 16 px at the sides of the post rows on both, and name, handle and time on one line on both.

| Pair | X page (saved file) | Wirewalk page and state | Before (package `0ad4d05e`) | **After** | Flag | How to read it |
| --- | --- | --- | ---: | ---: | --- | --- |
| home | Home, "For you", signed in: https://x.com/home (`home-narrow.mhtml`) | Home, `#/feed`, run A | 0.69 | **0.70** | none | **Qualitative pair.** Same page type, both signed in, but different data: X's side is the contributor's own personalised "For you" timeline, with an ad and mostly media posts; Wirewalk's is its fictional, text-first local feed. |
| bookmarks | History → Bookmarks, signed in: https://x.com/i/history (`bookmarks-narrow.mhtml`) | Bookmarks after a bookmark is added, `#/bookmarks`, run B | 0.66 | **0.66** | more alike X's Home (0.73); the top bar row decides it (see "Looked at") | **Qualitative pair.** X's side is the contributor's own saved posts, mostly with large media, inside X's History page with a Bookmarks/Likes tab row; Wirewalk has a Bookmarks page of synthetic text posts and no History or Likes. The data and the page around the list differ. |
| **Average** | | | 0.68 | **0.68** | | |

### What changed at phone width

Wirewalk's page at 699 px and less (`gui/src/app.js`, the `(max-width:699px)` rules and `header()`), with Wirewalk's existing features only:

| At 390×844 | X | Wirewalk before | **Wirewalk after** |
| --- | --- | --- | --- |
| Home, top of the page | a 53 px bar (account avatar left, X's logo in the middle, "Subscribe" right) over a 53 px row of timeline tabs, "For you" underlined: 107 px with the border | a 56 px header: "Home" with the post count under it, and **Refresh** | a 53 px bar (your account's initials left, Wirewalk's mark in the middle, **Refresh** right) over a 53 px row with "Home", underlined, and the post count: 107 px |
| Bookmarks, top of the page | a 53 px bar (back arrow, "History", search) over a 53 px tab row (Bookmarks underlined, Likes): 107 px | a 56 px header: "Bookmarks" with its count under it, and **Refresh**; no back arrow | a 53 px bar: back arrow (new at phone width only, as on X), "Bookmarks" with its count under it, **Refresh** |
| Navigation | a 54 px bar of five icons at the bottom, no labels; a 56 px floating compose button | a 58 px bar of three icons with their labels under them (Home, Search, Bookmarks) | a 54 px bar of three icons at the bottom (Home, Search, Bookmarks); the labels stay for screen readers. No compose button: Wirewalk cannot post |
| Post rows | 388 px wide (the timeline has 1 px borders), 16 px at the sides, avatar 40 px at x = 17, name at x = 65 | 390 px wide, 12 px at the sides, avatar 40 px at x = 12, name at x = 64 | 390 px wide, 16 px at the sides, avatar 40 px at x = 16, name at x = 64 |
| Name line | name, handle and time on one line, the handle cut short first | the time on its own line under the name and handle | name, handle and time on one line, the handle cut short first |
| Footer | none | none | a short "Picture credits" link under the list, at every width, as the only visible route to the photographs' authors and licences below 1024 px (the side column, which also links there, is hidden there); the skill leaves footers out of its measurement |

At desktop width the new parts of the header are hidden; the footer is the only change (see "Which package" under "How it was measured").

### Why the phone scores barely move

- **Top bar height** is 300 px on both Wirewalk pages (before and after), 285 px on X's Home and 107 px on X's Bookmarks. No element is that tall: the skill joins every full-width bar 24–220 px tall that starts in the top 300 px and is a header or stands apart (sticky, a shadow, its own background or a bottom border), and a post row with its divider is such a bar. This was checked by running the skill's own top-bar code with a debug print listing the bars it joins (the skill itself unchanged); at 390×844 it gives each page's committed top bar height from these bars:
  - Wirewalk's Home: the header (0–107 px), then the first two posts (107–252 and 252–419 px), cut at the skill's cap of 300 px.
  - Wirewalk's Bookmarks: the header (0–53 px), then the first two saved posts (53–220 and 220–386 px), to the cap of 300 px.
  - X's Home: its fixed header (0–107 px) and its first post (106–285 px); the second post is 675 px tall, too tall to be a bar.
  - X's Bookmarks: its header (0–107 px) alone; the first saved post is 381 px tall.
  The header is as tall as what it shows (107 px on Home, as on X; 53 px on Bookmarks). The rows are visible posts with the same dividers as X's rows, and only their heights differ (Wirewalk's text posts are 145–188 px), so the layout is not changed for this fact.
- **The bottom bar is not measured.** The skill looks for bars in the top 300 px; a bar fixed at the bottom of the window is outside it, on both sides.
- **Content starts at** 26 px on Wirewalk's Home and 42 px on its Bookmarks against 65 px on X. People's avatars on Wirewalk are initials drawn as text, so their letters (at about x = 26) count as text; on Bookmarks the ★ of each "Saved …" line (at about x = 42) does too. X's avatars are pictures. The names and the post text start at x = 64 on Wirewalk and x = 65 on X.
- **Card height and picture share** follow the posts: X's carry large photos and video (cards 527 and 387 px tall, pictures 42% and 27%), Wirewalk's are short text posts (167 and 188 px, no picture of 100 px or more).

### Ads and capture artifacts at phone width

The saved phone pages are measured as they are, as on desktop. `capture/narrow_ads.py` measures them again with these parts hidden (with the skill's own `load()` and `FACTS`, after checking that the page still gives the raw facts), to state which facts they enter:

| Page | What is there | Facts with it → without | Score |
| --- | --- | --- | --- |
| home | One post labelled "Ad", X's second post (388 × 675 px, with large media), inside the measured first 2400 px. It is blurred like every post. | picture share 42% → 26%; content width 299 → 295 px | 0.70 either way (0.6968 → 0.6951) |
| bookmarks | Two hover tooltips saved with the page, capture artifacts: X's "Back" label under the back arrow (42 × 20 px, in X's tooltip layer; it shows in the picture as X's interface word "Back"), and a dark title label at the bottom of the first link card (282 × 20 px; under the 40 px blur of the saved posts). | none | 0.66 either way (0.6622) |

The average stays 0.68 (0.6795 → 0.6786), so the committed facts keep the pages as they were saved.

### Pictures and personal data at phone width

`capture/narrow.py` applies the blur rule of "Pictures and personal data" to X's phone pages, with one stricter check: X's phone pages show no right-hand column and no account name, so instead of publish.py's right-hand-column check, **nothing stays readable but X's own interface words** (the top bar's "Subscribe", "For you", "Following", "History", "Bookmarks", "Likes", "Back" and X's screen-reader headings).

| On X's phone pages | Treatment |
| --- | --- |
| Every post: author name, handle, avatar, text, media | blurred, 9 px; its photos, video and link cards 24 px |
| On Bookmarks, every saved post (the contributor's own saved items) | 40 px |
| The account's avatar button (top left on Home) | blurred, 9 px, and its picture 24 px |
| Every other text: Home's topic and list tabs after "For you" and "Following", the notification count | blurred, 9 px |
| X's interface: the logo, the tab row's "For you" and "Following", History's tabs, the back arrow, the bottom bar's icons, the compose button | readable |

Before and after each picture the script checks that every visible image, video, canvas and background image is under a blur, that no unblurred text other than those interface words is visible, that no handle is readable, that the account's handle (read at run time from the avatar button's link, never stored) is readable nowhere, and that the selectors that must find something do. All checks passed. The two X pictures were also looked at whole: only X's interface is readable.

### Looked at, by the contributor (phone width)

- **home (0.70, not flagged, qualitative):** both show a signed-in Home timeline from the top: a slim bar with the account on the left and the product's mark in the middle, a row under it naming the timeline shown, underlined, full-width posts with the avatar on the left, and a bar of navigation icons at the bottom. X's posts carry large media; Wirewalk's are text posts.
- **bookmarks (0.66, flagged, qualitative):** both show the signed-in reader's saved posts in one full-width column under a slim bar with a back arrow, and the navigation bar at the bottom. X's saved posts sit under History's Bookmarks/Likes tabs and are mostly media; Wirewalk's are text posts with the time each was saved. The flag comes from the top bar row: Wirewalk's 300 px band agrees with X Home's 285 px at 95% but with X Bookmarks' 107 px at 36%, because X's first saved post is too tall to join the band. Without that row the flag goes (0.71 against X's Bookmarks), and Home would lean the other way (0.67 against X's Bookmarks, 0.65 against X's Home). On the other rows X's Bookmarks is as close or closer, except content width, where X's Home is a little closer (90% against 89%); card height favours X's Bookmarks (49% against 36%). The flag reflects the post heights, not a different page; the pictures show the right pairing.

### How the phone pages were measured

| Item | Value |
| --- | --- |
| X | Saved as single-file web pages (MHTML) on 2026-12-14 at 01:24:01 (Home) and 01:24:32 UTC (History → Bookmarks), from the contributor's own Chrome, signed in to their own X account, in Chrome DevTools' device mode with the iPhone 12 Pro preset (390 px wide), as the contributor records it (the saved files do not hold the device setting). Rendered at 390×844 in installed Google Chrome, each shows X's phone layout from the top: the 53 px bar, the tab row, the posts and the bottom bar. The files stay on the contributor's machine; `narrow/reference.json` names each page by its public address only. |
| Wirewalk | `gui/src/app.js` as committed with this folder (sha256 `2ae30b8788834648…`), on the public Web Host of the branch, Node 22.23.5; runs `layout-a` and `layout-b` of `capture/wirewalk-hosts.cjs` (the same data and states as the desktop pairs). `narrow/candidate.json` and the Wirewalk pictures were published again with it on 2026-12-14; against the first phone measurement (01:45 UTC, `app.js` `506697a5…`), the only fact that changed is the page height, +50 px for the footer, which the score does not use, and both scores are unchanged (`narrow/layout-compare.txt` is byte-identical). Before: the pushed head (package `0ad4d05e`), measured the same way. |
| Browser | Google Chrome 158.0.8127.108, headless, through Playwright 1.56.0 on Python 3.13.18, for every page on both sides. |
| Viewport, settle | 390×844 on both sides; settle time 1200 ms (the default). |
| Measured | X: 2026-12-14 01:32 UTC. Wirewalk: 2026-12-14 01:45:09 to 01:45:14 UTC (hosts on ports 8850 and 8851). Before: 2026-12-14 01:43 UTC, on hosts started from a `git archive` export of the pushed head (ports 8852 and 8853). |

With `S`, `L`, `RAW` and the hosts as under "How it was measured", and `M` the folder holding the two saved phone pages:

```sh
python3 $S/layout_facts.py $RAW/reference.json --width 390 --height 844 \
  home=file://$M/home-narrow.mhtml bookmarks=file://$M/bookmarks-narrow.mhtml
python3 $S/layout_facts.py $RAW/cand-a.json --width 390 --height 844 --first "$A" home="$H/#/feed"
python3 $S/layout_facts.py $RAW/cand-b.json --width 390 --height 844 --first "$B" bookmarks="$HB/#/bookmarks"
# $RAW/before.json: the same two Wirewalk commands, run on hosts started from the pushed head, merged into one file
python3 $L/capture/narrow.py --skill $S --raw $RAW --mhtml $M --hosts $RAW/hosts.json --out $L/narrow
# The "Ads and capture artifacts" table: the X pages again with Home's ad and Bookmarks' saved hover tooltips hidden
python3 $L/capture/narrow_ads.py --skill $S --raw $RAW --mhtml $M --out $RAW/hidden.json
python3 $S/layout_compare.py $RAW/hidden.json $L/narrow/candidate.json --no-report
python3 $S/layout_compare.py $L/narrow/reference.json $L/narrow/candidate.json --title "Wirewalk and X at phone width: layout comparison" > $L/narrow/layout-compare.txt
python3 $S/layout_compare.py $L/narrow/reference.json $L/narrow/before/candidate.json --no-report > $L/narrow/before/layout-compare.txt
```

## N/A: no measurable X page

These rows of the GUI evidence index have no pair. They are left out of both measurement lists, as the skill asks.

| Evidence row | Why N/A |
| --- | --- |
| W2, the quoted post's source page (w2-03) | Not a separate pair: on X it is a post page like `post`, measured there. |
| W3, the bookmark confirmation and removal (w3-02, w3-06) | X shows "Added to your Bookmarks" and "Removed from your Bookmarks" as toasts that vanish after a few seconds, and no saved page holds them. They stay screenshot-only in the evidence index (reference-w3-01, -03). |
| W4, private bookmarks in two accounts | X has no page that shows two accounts. |
| W5, a post page to Bookmarks after a reload (desktop) | Not a separate pair: its post page and Bookmarks are the desktop pairs `post` and `bookmarks`. |
| S1–S6, M3 | Wirewalk's own conflict, retry, empty, read-only, time-zone and failed-navigation states (M3 is S6 at 390×844). |
| M1, M2 | Wirewalk's small-screen states. Home and Bookmarks at phone width are measured as the two phone pairs in `narrow/` (see "Phone width"); the conversation page of M1 and the post page of M2 have no saved X phone page. |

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

**Which package.** The candidate side was measured on 2026-12-05 with `gui/src/app.js` as under "How it was measured" (`dcd5a9462eb8b90a…`). The `app.js` committed with this folder (`936c6e228baddc88…`) has one later line: a navigation empties the "On this page" panel until the new list is drawn, so a failed read cannot leave the last page's accounts there. It was not measured again, because loaded pages do not change: the `#app` markup after Home, a search, a post page, Bookmarks, a profile and Picture credits, at 1360 and 390 px wide, was compared before and after the line, and differed only inside the panel where it is hidden (profile and Picture credits), which no longer keeps the previous page's entries. The facts of the earlier rounds (`2854118a` and `27d98668`, kept here only as table columns) are not committed as current files; their scores are those recorded in earlier versions of this README. **2026-12-13:** the `app.js` committed with this folder now also has the failed-navigation fix and the phone layout (sha256 `94e598fb6c0c1b50…`). Wirewalk's five desktop pages measured again with it, at 1360×900 with the same commands, gave every fact of `candidate.json`: the phone-only parts of the header are hidden above 699 px, and the fix changes no loaded page. **2026-12-14:** the committed `app.js` (sha256 `2ae30b8788834648…`) also adds a "Picture credits" footer under the list, at every width. The skill leaves footers out of its measurement, so Wirewalk's desktop side was published again (`capture/publish.py --reuse-reference`): against the facts of 2026-12-05 the page height grew (`scroll_h` +50 px; +19 px on the post page, whose page was the window's height) and, through that height, the post page's picture share went from 0.053 to 0.052 (agreement 33% → 32%, post 0.5520 → 0.5511). Every other fact is unchanged and every score is the same to two decimals; the average is 0.6547 (0.6549 before). The post picture shows the footer; the other four pictures do not reach it.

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
- `narrow/`: the phone-width pairs (Home and Bookmarks at 390×844): `reference.json`, `candidate.json`, `layout-compare.txt`, `shots/`, `report/`, and `before/` with the facts and scores of the narrow page before the alignment (facts only, no pictures). See "Phone width".
- `before/candidate.json`, `before/layout-compare.txt`: the facts and scores of the pushed page (`aa22794`) against the same references. The facts have no pictures.
- `capture/`:
  - `wirewalk-hosts.cjs` starts the two runs;
  - `publish.py` (with `--reuse-reference`, added on 2026-12-05, it keeps the committed X side and publishes Wirewalk's five pages only, for a re-measure when the saved X files are not at hand) checks each page against the raw facts, applies and checks the blur, takes the skill's picture and writes the published facts. With `--screens DIR` it writes instead the five X reference screens of the GUI evidence index (`docs/validation/wirewalk/evidence/reference-w1-01.jpg`, `-w1-03`, `-w1-05`, `-w2-01`, `-w3-02`): the first screen, 1360×900, of each saved page, with the same checks and blur;
  - `ads.py` measures the five saved pages again with their ads hidden, for the **Ads** table above;
  - `narrow_ads.py` measures the two saved phone pages again with Home's ad and the hover tooltips saved with Bookmarks hidden, for the table under "Ads and capture artifacts at phone width";
  - `narrow.py` is `publish.py` for the phone pairs: it checks each page against the raw facts at 390×844, blurs X's phone pages to the rule under "Phone width" and checks the blur, takes the skill's picture and writes `narrow/`;
  - `reblur.py` blurs the two older X captures the evidence index keeps (the bookmark confirmations of 2026-11-30, `reference-w3-01.jpg` and `-w3-03.jpg`, which no saved page holds) to the same rule: the right-hand panels' contents at 9 px.
- **Not kept:** the saved X files (desktop and phone), the raw measurement folders and `hosts.json`, whose access links open a session.
