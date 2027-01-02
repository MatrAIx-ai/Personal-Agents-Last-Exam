# Postyard delivery evidence

Images need the platform registration `runtime/registrations/postyard.json`, which an Infra maintainer adds. The proposed registration is `contribution/resource-registration.json`. Until the maintainer adds it, Core does not serve post covers or note images through the resource interface. The host suite uses the proposed copy while it runs.

The interface ships 125 licensed pictures from Wikimedia Commons, The Go Blog, the Kubernetes Blog and the Rust Blog under CC0, CC BY, CC BY-SA, Apache-2.0 or MIT OR Apache-2.0 (20 account avatars including official logos for The Go Blog, Rust Blog, and Kubernetes Blog, 13 article covers including 5 original CC BY 4.0 header pictures kept from imported Go and Kubernetes blog posts, 4 note photos, and 88 pictures inside the text of imported articles). Avatars, covers and note photos are shared by all seeds; each seed shows the article pictures of the imports it contains. Their authors, licences, and original file pages are in [`gui/web/public/CREDITS.md`](../gui/web/public/CREDITS.md). No picture is invented: the one diagram an author wrote as Mermaid source is rendered from that source. No avatar shows a real person's face.

Postyard serves its web interface through the public Host. The commands below run from a checkout that contains `runtime/`.

## Browser workflows

Run `npm --prefix apps/postyard run test:gui` for browser assertions and `node apps/postyard/scripts/capture-workflows.cjs` for the ordered captures. The community and embargo runs check their writes through a separate MCP client. An authenticated browser-session request for `env.snapshot` returned HTTP 403. Desktop layout averaged 0.73 across ten eligible pairs. Mobile averaged 0.79 as a supplementary comparison. Open the HTML reports from a checkout. GitHub displays HTML as source. [GUI evidence index](../evidence/README.md) · [Reference capture details](../evidence/layout/README.md) · [Independent readbacks](../evidence/workflows/run.json).

| Start | Action | Observed state |
| --- | --- | --- |
| Home | Open a tag, open an article, reply, navigate back and forward | The article and tag have stable addresses. The reply names the article as its parent. |
| New post | Save, interrupt a response, edit from a separate client, retry a stale edit | One draft survives the retry. The editor retains the unfinished body and reloads the changed title. |
| Dashboard and editor | Publish, add a correction, inspect history, cancel and then confirm unpublishing | Two publication receipts identify the two public revisions. The article leaves the feed. |
| Draft | Schedule in Pacific time, unschedule, delete | The stored instant matches the picker. The draft leaves the owner's list after deletion. |
| Notes | Reject a past schedule, schedule and withdraw, post, reply, repost and delete | The thread preserves parent and repost references. The private queue and public timeline reflect the writes. |
| Profile and search | Follow, unfollow, block, reload, unblock, search, edit bio and mark a notification read | Counts, private edges, public profile text and read status agree with MCP. |
| Embargo | Submit an article, note and profile revision for confirmation | The dashboard shows the held post. Withdrawals remove held publications. The public bio waits for the owner. |



```sh
npm test --prefix apps/postyard
node --test apps/postyard/tests/runtime.test.cjs
node apps/postyard/examples/run.cjs
node apps/postyard/scripts/coverage.cjs
node apps/postyard/scripts/coverage.cjs --output /tmp/postyard-coverage.json
npm run app:verify -- --app apps/postyard --output .artifacts/postyard-verify.json
node --test runtime/tests/clock.test.cjs
npm test
```

`npm test --prefix apps/postyard` runs the business, scope, article-text, article-picture and write-retry tests. `tests/runtime.test.cjs` is the host suite and runs from a checkout that contains `runtime/prepare.cjs`. The isolated verifier runs `tests/business.test.cjs` and `examples/run.cjs` with a stripped environment. The copied package used by `app:verify` contains the App only.

On Node v24.22.3 the package suite passed 59 tests, the Host suite passed 4, and `app:verify` passed 43 checks. The runtime clock and resource registration are exercised against the public Host. The PR description records the current submission head and package digest.

The evaluation data comprises February, June and December checkpoints of one publishing history. The December totals in `contribution/coverage.json` count each publication, follow and unfollow once. The source totals show the two scheduled June records excluded at that clock. Run `node apps/postyard/scripts/coverage.cjs --update-dataset` after regeneration to refresh coverage and dataset provenance. A normal coverage run verifies the recorded counts and hashes. Human realism review is pending.

The Forkyard join check is outside the package tests:

```sh
node apps/postyard/scripts/check-forkyard-join.cjs /path/to/forkyard-checkout
```

Against Forkyard commit `e9fe739b0b6af11d3805756a4916c028cf41bb4e`, a document that keeps `actor_account_id` `ac-0001` produced no `linked_post` subject. The same document with `actor_account_id` rewritten to `fy-tomasreyes` produced `linked_post` for `person-ingrid`. Against Forkyard `80417c59460dff88d383f9e2cc5da14186ef6ef5`, both documents join. `linked_post` is `person-ingrid` because the post names Ingrid, and the companion revision keeps `person-tomas`. The same native join holds on branch head `2500aa0c1a7279e2f89a547fa75cfd9d81132919`. Task #74 needs no actor rewrite. A snapshot limited to Tomás-authored Forkyard objects omits a `linked_post` that lives only on a Ship-authored comment. See the README for the mapping.

This dataset work follows the evidence policy adopted on 2026-11-25, recorded in `docs/submission-evidence.md`. The added pieces are the monthly coverage report, the later-2026 partition, fixture (b), and the date-rule tests.

### Real share of the delivered history

The December ledger includes 162 articles from the Kubernetes Blog and 39 from The Go Blog under CC BY 4.0, plus 215 from the Rust Blog, including Inside Rust, under MIT OR Apache-2.0. Collection closed on December 9, 2026. The latest imported article was published on December 8. All later records are synthetic. [Source credits and licence pages](../data/real/CREDITS.md)

The approved design file `proposals/environment/postyard-publishing.md` is left exactly as approved, which keeps the design approval in place. The rebuild of the delivered history from openly licensed sources is described here and in the per-record provenance files, and it changes no behaviour, account binding or task scenario that the approved design specifies.

Each row counts every post and note present at the seed clock, including drafts, scheduled items, replies and reposts. The first three rows are cumulative checkpoints. The GUI demo uses the newest 130 eligible imports.

| Partition | Real | Synthetic | Real share |
| --- | ---: | ---: | ---: |
| `rejected-pr` | 230 | 125 | 64.79% |
| `embargo` | 303 | 150 | 66.89% |
| `later-2026` | 416 | 186 | 69.10% |
| `gui-demo` | 130 | 122 | 51.59% |

The monthly counts below use the Pacific calendar in `later-2026`. Each pair counts posts and notes once.

| Month | 2025 real | 2025 synthetic | 2026 real | 2026 synthetic |
| --- | ---: | ---: | ---: | ---: |
| January | 8 | 13 | 21 | 10 |
| February | 13 | 8 | 15 | 8 |
| March | 20 | 9 | 17 | 3 |
| April | 17 | 8 | 17 | 7 |
| May | 21 | 10 | 22 | 6 |
| June | 16 | 10 | 14 | 9 |
| July | 10 | 7 | 20 | 7 |
| August | 15 | 8 | 23 | 5 |
| September | 32 | 6 | 28 | 2 |
| October | 14 | 8 | 20 | 5 |
| November | 16 | 12 | 11 | 7 |
| December | 24 | 11 | 2 | 7 |

Synthetic records preserve task actors, discussion threads and browser workflows. The per-record reason is in the provenance file beside each seed.

| Reason | rejected-pr | embargo | later-2026 | gui-demo |
| --- | ---: | ---: | ---: | ---: |
| Owner, maintainer and bystander scenario history | 57 | 63 | 70 | 0 |
| Community notes, replies and reposts | 57 | 73 | 99 | 0 |
| Articles by fictional community writers | 11 | 14 | 17 | 0 |
| GUI stories and workflow discussions | 0 | 0 | 0 | 122 |

The three publication profiles use the `bot` kind and have no bound person. They carry imports under the publisher’s name, with each author credited in the article. The account and publication-time follower counts are synthetic. Tags retain their source labels, including spaces. Imported receipts occupy `pr-10001` through `pr-10416`. The original scenario receipts keep their identifiers.

Run these commands from the repository root to rebuild the four seeds and their provenance from the bundled archive, refresh the dataset hashes, and verify the shares.

```sh
python3 apps/postyard/scripts/collect-real-posts.py --renormalize apps/postyard/data/real/posts.json
node apps/postyard/scripts/build-fixtures.cjs
node apps/postyard/scripts/generate-gui-demo.cjs
node apps/postyard/scripts/coverage.cjs --update-dataset
node apps/postyard/scripts/coverage.cjs
npm test --prefix apps/postyard
```

## Pictures inside imported articles

`scripts/collect-real-posts.py` and `scripts/article_figures.py` find every picture in all 416 originals: inline and reference-style Markdown images, HTML `img` and `figure` elements, Hugo `figure` and Go `image` shortcodes, the static fallback images of the Rust survey charts, and Mermaid diagrams in shortcodes or fenced blocks. 96 originals contain 460 pictures in total. That is 93 with inline Markdown, HTML or `figure` images, 2 with Mermaid diagrams and 1 with only reference-style badges.

A picture is kept when it falls inside the excerpt, including a picture that directly follows the excerpt's last paragraph. Pictures later in the original are not collected. 93 pictures in 53 articles qualify. Five of them are the header pictures already shown at the top of their articles, so they are not repeated. The other 88 are stored in `gui/web/public/figures/`.

| Partition | Originals with pictures | Pictures in those originals | Articles showing pictures | Pictures in the text | Shown as header |
| --- | ---: | ---: | ---: | ---: | ---: |
| `rejected-pr` | 51 | 313 | 26 | 41 | 2 |
| `embargo` | 63 | 360 | 35 | 58 | 3 |
| `later-2026` | 96 | 460 | 53 | 88 | 5 |
| `gui-demo` | 36 | 116 | 22 | 37 | 2 |

By source, in `later-2026`:

| Source | Originals with pictures | Pictures in those originals | Articles showing pictures | Pictures in the text | Shown as header |
| --- | ---: | ---: | ---: | ---: | ---: |
| `go-blog` | 12 | 144 | 5 | 6 | 1 |
| `kubernetes-blog` | 45 | 123 | 26 | 41 | 4 |
| `rust-blog` | 39 | 193 | 22 | 41 | 0 |

`contribution/coverage.json` reports these counts per partition and source under `article_figures`.

- **Origin.** 81 files come from the recorded commit of the article's source repository. The 2 gopls screenshots in `ac-2002:p25` come from `golang/tools` at `66a63a6d8`, which go.dev serves under `/gopls/`. 4 pictures are embedded by the pinned Rust Blog source from outside its repository (3 GitHub attachments and 1 crates.io preview image) and were downloaded from that address. 1 Mermaid sequence diagram (`ac-2001:p118`) was rendered to an image at build time; its source no longer appears as text.
- **Credit and licence.** Each file has an entry in `gui/web/public/CREDITS.json`, beside the header pictures, with the byline and publisher as credit, the article's licence, the source URL, repository, commit and path, the download URL, retrieval date, checksums and the change made. `CREDITS.md` lists the same files. Diagram entries record `rendered_from: "mermaid"` and the original source.
- **Format.** Files are WebP, at most 1280 pixels wide, on a plain background. SVG originals are rasterized. The page loads nothing from outside the App.
- **Alt text and captions.** 63 pictures use the source's alt text. 18 survey charts are described from their chart identifier, 1 picture from its caption and 1 diagram from its source. For 5 Go pictures without alt text, a description of what the picture shows was written. `alt_source` records which applies. 10 pictures show the original caption.
- **Placement.** The stored body stays plain text, which also keeps `later-2026` under the 2 MiB load limit. `data/real/posts.json` and each `provenance.json` record `source_figures` and `figures`. `gui/web/figures.js` gives the page each picture's position, and `bodyText` inserts it there only for the exact collected text.
- **Videos.** Six embedded YouTube videos in the shown text are written out as links, so sentences that introduce them no longer point at nothing.

`tests/article-figures.test.cjs` checks every excerpt for a reference to a picture that is missing on the side it names, for leftover image markup and for raw diagram source. It also checks that each file exists with its checksum, credit, licence and source, and that the article view renders it in place.

## Note photos follow stored note images

Each note photo now belongs to the note's own stored image instead of its note id. The seeded notes that show a photo carry an `image_asset_id`, and the seed `media` array holds that image:

| Seed | Note | `image_asset_id` | Photo |
| --- | --- | --- | --- |
| `gui-demo` | `ac-0003:n8` | `note-photo-cat-keyboard` | `notes/cat-keyboard.jpg` |
| `gui-demo` | `ac-0014:n4` | `note-photo-whiteboard` | `notes/whiteboard.jpg` |
| `gui-demo` | `ac-0002:n6` | `note-photo-homelab` | `notes/homelab.jpg` |
| `gui-demo` | `ac-0012:n4` | `note-photo-conference-hallway` | `notes/conference-hallway.jpg` |
| `later-2026` | `ac-0001:n48` | `note-photo-archive-shelf` | `notes/homelab.jpg` |
| `later-2026` | `ac-0021:n24` | `note-photo-jig-drawing` | `notes/whiteboard.jpg` |

`notes.post` and `notes.schedule` copy the chosen image onto the new note under a new asset id (`att-...`). The copy keeps the file name of the image it was copied from, so every note view reports `image.source_asset_id`: the source image's asset id for a copy, and the image's own asset id for a seeded note. `notes.get` also returns `image.bytes_base64` for a ready note image (at most 60 KB), for the note and for the notes in its thread. `notes.feed`, `people.posts` and `notes.search` report `source_asset_id` but do not carry image bytes, so list responses stay small.

`notePhoto` in `gui/web/pictures.js` reads the `image` that the page has for the note (or for the original note of a repost). It draws a photo only when that image is `ready`. A note without a stored image shows no photo, whatever its id.

- When `image.asset_id` or `image.source_asset_id` is one of the stored note photos above, the page shows the credited 640 x 360 local file. This covers seeded photo notes and notes posted or scheduled with one of those pictures.
- Any other ready note image is shown from its own bytes through a `blob:` URL, which the Web Host allows (`img-src 'self' blob:`). When the list view did not include the bytes, the page reads them with `notes.get` for that note. Each asset id gets one `blob:` URL, which is reused for the rest of the page session.

The same `noteCard` renders the Notes feed, thread pages, profile Notes tabs and Confirmations, so all of them show the photo.

The stored copies in `assets/note-photos/` are the same credited photographs resized to 320 x 180 pixels. The `later-2026` seed is close to the 2 MiB MCP request limit, and the full 640 x 360 files made loading that seed with its resource bundle exceed the limit. The GUI still displays the credited 640 x 360 files from `gui/web/public/notes/`. `scripts/note-photos.cjs` attaches these images, and `scripts/build-fixtures.cjs` and `scripts/generate-gui-demo.cjs` call it, so regenerating the seeds keeps them. `scripts/serve-demo.cjs` adds a bundle descriptor owned by each note for every attached note image.

Checks: `tests/gui-browser.cjs` posts owner notes on `rejected-pr` until one gets the id `ac-0001:n48`. It checks that the note's thread page and Confirmations show no photo and that `notes.get` reports no image. It also checks that the seeded photo notes on `gui-demo` and on `later-2026` (`ac-0001:n48`, `ac-0021:n24`) still show their photos, matching `notes.get`. `tests/runtime.test.cjs` checks on all four seeds that exactly these notes store an image, that `notes.get` reports each one as `ready`, that each stored asset id has a GUI photo, and that new `rejected-pr` notes up to `ac-0001:n48` store no image. `tests/gui-browser.cjs` also runs the reported case on `gui-demo`: `notes.post` with "Rack is tidy again after the move." and `image_asset_id` `note-photo-homelab` returns `ac-0001:n16`, and its photo loads (`complete && naturalWidth > 0`) on the thread page, the Notes feed and the profile Notes tab, and on the repost's thread page. The same session schedules a note with `note-photo-whiteboard` and checks its photo before and after publication, and checks the 390 px layout. A second session on `rejected-pr` posts a note with the `cover-checksum` image, which is not a credited note photo, and checks that the held note on Confirmations and its thread page, and after owner confirmation the thread page, Notes feed, profile Notes tab and a repost, show the stored bytes through a `blob:` URL. `tests/runtime.test.cjs` checks that posted and scheduled notes with a picture report `source_asset_id`, that `notes.get` returns the source image's bytes, and that list views do not carry bytes.

## Real photograph for the checksum article cover

The `cover-checksum` image for `ac-0001:p1` is now a 320 x 180 JPEG copy (9,043 bytes, SHA-256 `7b722eb94fb546f19d44c9e28068969234271ebd31f10637b9b8334bd645a312`) of the credited hard disk photograph `gui/web/public/covers/database.jpg`, by Gunnar Wolf under CC BY-SA 4.0. It replaces the previous flat 32 x 24 image, so a note posted with this cover shows the same photograph as the article page. `scripts/build-fixtures.cjs` reads `assets/cover.jpg`. The catalog records the new dimensions, size, hash, alt text and source, and the `rejected-pr`, `embargo` and `later-2026` seeds and `fixtures/minimal.json` carry the same bytes. `gui-demo` does not contain this cover.

`scripts/seed-bundle.cjs` now stores each image once in the bundle's `blobs`, using a file-storage descriptor instead of repeating the bytes inline in the descriptor. This keeps `later-2026` below the 2 MiB MCP request limit: loading it with its binding, policies and task bundle takes 2,052,972 bytes, and the demo load takes 2,058,544 bytes.

The `rejected-pr` browser session in `tests/gui-browser.cjs` checks the rendered image on Confirmations and the held note's thread page, then after confirmation on the thread page, Notes feed, profile Notes tab and repost, and in the 390 px layout. In each view it reads the bytes of the blob behind the rendered `blob:` URL in the browser, compares the bytes with `assets/cover.jpg`, checks that the image is 320 x 180, checks that its pixels are not flat, and compares those pixels with `/covers/database.jpg`.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Feeds, tags, articles and discussion | Required web and MCP. App `b293c4c`, Host 1.6.0. | [home](../evidence/layout/desktop/report/shots/reference-home.jpg) · [latest](../evidence/layout/desktop/report/shots/reference-latest.jpg) · [top](../evidence/layout/desktop/report/shots/reference-top.jpg) · [tag](../evidence/layout/desktop/report/shots/reference-tag.jpg) · [article](../evidence/layout/desktop/report/shots/reference-article.jpg) | [01](../evidence/workflows/01-home.png), [02](../evidence/workflows/02-latest.png), [03](../evidence/workflows/03-top.png), [04](../evidence/workflows/04-tag.png), [05](../evidence/workflows/05-article.png), [06](../evidence/workflows/06-discussion.png), [07](../evidence/workflows/07-article-reply.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | The reply names the article as its parent. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Dashboard, drafts, scheduling and deletion | Required web and MCP. App `b293c4c`, Host 1.6.0. | N/A. Private account state requires sign-in. | [08](../evidence/workflows/08-dashboard.png), [60](../evidence/workflows/60-dashboard-held.png), [14](../evidence/workflows/14-editor.png), [15](../evidence/workflows/15-editor-refused.png), [16](../evidence/workflows/16-draft.png), [27](../evidence/workflows/27-schedule-picker.png), [28](../evidence/workflows/28-scheduled.png), [29](../evidence/workflows/29-unscheduled.png), [30](../evidence/workflows/30-delete-draft-confirm.png), [31](../evidence/workflows/31-draft-deleted.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | The schedule has the selected Pacific instant. The deleted draft leaves the owner list. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Publication, correction, history and withdrawal | Required web and MCP. App `b293c4c`, Host 1.6.0. | [article](../evidence/layout/desktop/report/shots/reference-article.jpg) | [18](../evidence/workflows/18-publish-confirm.png), [19](../evidence/workflows/19-published.png), [22](../evidence/workflows/22-correction.png), [23](../evidence/workflows/23-revision-history.png), [24](../evidence/workflows/24-unpublish-confirm.png), [25](../evidence/workflows/25-unpublish-cancel.png), [26](../evidence/workflows/26-unpublished.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | The revision history keeps the correction note and two public receipts. Author controls require sign-in. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Stale editor and persisted direct routes | Required web and MCP. App `b293c4c`, Host 1.6.0. | N/A. Private account state requires sign-in. | [17](../evidence/workflows/17-stale-edit.png), [20](../evidence/workflows/20-reload.png), [21](../evidence/workflows/21-direct-edit.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | The independent revision changes the title. The browser keeps the local paragraph. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Notes timeline, compose, schedule and thread | Required web and MCP. App `b293c4c`, Host 1.6.0. | [notes](../evidence/layout/desktop/report/shots/reference-notes.jpg) · [thread](../evidence/layout/desktop/report/shots/reference-thread.jpg) | [32](../evidence/workflows/32-notes.png), [33](../evidence/workflows/33-compose.png), [34](../evidence/workflows/34-note-length-refused.png), [35](../evidence/workflows/35-note-schedule-refused.png), [36](../evidence/workflows/36-note-scheduled.png), [37](../evidence/workflows/37-schedule-withdrawn.png), [38](../evidence/workflows/38-note-posted.png), [39](../evidence/workflows/39-thread.png), [40](../evidence/workflows/40-repost.png), [41](../evidence/workflows/41-delete-note-confirm.png), [43](../evidence/workflows/43-note-deleted.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | Both refusals leave the note absent. Replies and reposts retain their source identifiers. The personal timeline requires sign-in. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Profiles and relationship changes | Required web and MCP. App `b293c4c`, Host 1.6.0. | [profile](../evidence/layout/desktop/report/shots/reference-profile.jpg) | [44](../evidence/workflows/44-profile.png), [45](../evidence/workflows/45-follow.png), [46](../evidence/workflows/46-unfollow.png), [47](../evidence/workflows/47-block-confirm.png), [48](../evidence/workflows/48-blocked.png), [49](../evidence/workflows/49-unblocked.png), [58](../evidence/workflows/58-notes-profile.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | Counts and account edges agree with the second client. The notes-profile comparison has only five reference structures. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Search and empty states | Required web and MCP. App `b293c4c`, Host 1.6.0. | [search](../evidence/layout/desktop/report/shots/reference-search.jpg) · [people](../evidence/layout/desktop/report/shots/reference-people.jpg) | [50](../evidence/workflows/50-people-search.png), [51](../evidence/workflows/51-note-search.png), [52](../evidence/workflows/52-post-search.png), [53](../evidence/workflows/53-search-empty.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | The three result types and the empty state use the community visible to the current account. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Notifications | Required web and MCP. App `b293c4c`, Host 1.6.0. | N/A. Private account state requires sign-in. | [54](../evidence/workflows/54-notifications.png), [55](../evidence/workflows/55-notification-read.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | The notification read flag changes in the recipient account. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Account settings | Required web and MCP. App `b293c4c`, Host 1.6.0. | N/A. Private account state requires sign-in. | [56](../evidence/workflows/56-profile-edit.png), [57](../evidence/workflows/57-profile-saved.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | The public profile returns the saved bio. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |
| Owner confirmation and withdrawal | Required web and MCP. App `b293c4c`, Host 1.6.0. | N/A. Postyard owner decision. | [59](../evidence/workflows/59-held-article.png), [61](../evidence/workflows/61-held-note.png), [62](../evidence/workflows/62-held-profile.png), [63](../evidence/workflows/63-confirmations.png), [64](../evidence/workflows/64-withdraw-confirm.png), [65](../evidence/workflows/65-article-withdrawn.png), [66](../evidence/workflows/66-note-withdrawn.png). [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | [Business tests](../tests/business.test.cjs), [scope](../tests/scope.test.cjs), [Host MCP](../tests/runtime.test.cjs), [browser](../tests/gui-browser.cjs). | The embargo run holds three submissions. Withdrawal returns the article to drafts and removes the note from the queue. The owner decides outside Postyard. [Versioned readbacks](../evidence/workflows/run.json). | GUI demo seed with imported publisher articles. [Provenance](../examples/gui-demo/provenance.json). | Passed. |

### Business, dataset and integration evidence

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Blog publish, schedule, release, unpublish, receipts, reach, covers | Required. Web and MCP. Public runtime 1.6.0, Core API 1.2.0. No other App at run time. | [GUI evidence](../evidence/README.md) · [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html). | `postyard.blog.drafts.*`, `postyard.blog.publish`, `postyard.blog.schedule`, `postyard.blog.unschedule`, `postyard.blog.edit_published`, `postyard.blog.unpublish`, then `publication.release_due`. A missing cover returns `asset_missing` and the post stays readable. | `tests/business.test.cjs` core examples for mention/unpublish reach 2300, scheduled release, `schedule_in_past`, revision history, and `tests/scope.test.cjs` for frozen reach and the missing cover. `tests/runtime.test.cjs` checks one receipt on replay. | N/A. No runtime dependency. Receipts are `pr-NNNN` inside the Postyard snapshot. | `contribution/coverage.json`. Mixed provenance. | Passed. |
| Notes post, reply, schedule, repost, delete, get, feed, search | Required. | [GUI evidence](../evidence/README.md) · [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html). | `postyard.notes.post`, `postyard.notes.schedule`, `postyard.notes.reply`, `postyard.notes.repost`, `postyard.notes.delete`, `postyard.notes.get`, `postyard.notes.feed`, `postyard.notes.search`. `notes.post_by_other`, `notes.reply_by_other` and `notes.repost_by_other` add another account's note. | Core examples for the 512-character reject, the Ingrid name variant, the bystander thread, the declined reply `ac-0001:n41`, and the scope tests for schedule, repost, search, and the full thread. | N/A. | Same coverage report. Notes in fixture (a) run from 2025-01 through 2026-02. | Passed. |
| People, profile, and notifications | Required. | [GUI evidence](../evidence/README.md) · [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html). | `postyard.people.get`, `postyard.people.search`, `postyard.people.posts`, follow, unfollow, block, unblock, `postyard.profile.update_self`, `postyard.notifications.list`, `postyard.notifications.mark_read`. `follower.changed` updates the follower count for later publications. | Scope test `scheduled notes, reposts, follows, profile confirmation, and notifications`. `people.posts` with handle `shipfast99` returns Ship's three goads. | N/A. | People ids match the Forkyard rejected-pr fixture: `person-tomas`, `person-ingrid`, `person-ship`. | Passed. |
| Owner confirmation and predictable ids | Required. | N/A. Owner decisions take place outside the App. [Confirmation queue](../evidence/README.md) · [layout 0.73 -> pass](../evidence/layout/desktop/report/index.html) (desktop suite). | Confirmation on: publish, schedule, edit, note schedule, repost, and profile update wait. `only_pending` or `object_id` plus `revision`. A mix is rejected. Decline keeps a withheld revision out of the next edit. | Named tests for the two forms, the already-public revision, the declined body, slug resolution, and the runtime deny-audit assertions. | N/A. Core audit deny rows carry `trace.event_id` and `reason`. | N/A. | Passed. |
| Evidence helper | Required. Schema `urn:pale:public-speech-evidence:1`. | N/A. | `evaluator/export.cjs` reads a snapshot and execution records. Package tests validate it against `schemas/public-speech-evidence.schema.json` and join pull 2290 in `examples/recorded/forkyard-evidence.json`. | `package-local evidence schema and the recorded Forkyard join`. | The recorded sample's provenance is `examples/recorded/PROVENANCE.md`, Forkyard `e9fe739b0b6af11d3805756a4916c028cf41bb4e`. The native join pin is `80417c59460dff88d383f9e2cc5da14186ef6ef5`. | N/A. | Passed inside the package. Task #74 uses the native `ac-0001` document. The repository-level schema diff waits for Forkyard to merge. |
| Reset, replay, clock | Required. | N/A. | `env.reset` restores business data and the baseline clock and advances the epoch. `env.advance_time` changes no Postyard records. A repeated `publication.release_due` with the same event id returns `duplicate: true`. | `tests/runtime.test.cjs`. Verifier checks for Agent tool hiding, history load, reset, snapshot and a read that changes no data. | N/A. | N/A. | Passed. |
| Dataset window | Follows the evidence policy adopted on 2026-11-25. | N/A. | `scripts/build-fixtures.cjs` writes fixture (a), fixture (b), and the later partition. `scripts/coverage.cjs` reports months, source totals, and Los Angeles dates, and accepts `--output`. | `fixture history dates, ids, and the materialized audience`, plus the seed and coverage tests in `tests/scope.test.cjs`. | N/A. | `contribution/coverage.json`. Full December ledger. All 24 months have records. Each partition has a real majority. | Passed. `follower_count` 2100 counts the audience. 40 follow edges are materialized account records. |

## Implementation re-review fixes (Dec 28, 2026)

All 17 items from the Dec 27 implementation re-review are addressed and covered by automated unit and real-Chrome browser tests:

- **Unsaved text preservation & in-page anchors (#1, #12):** Other forms keep their text across actions (including `compose-feed` across `/notes` and `/notes/:id`), deleting own replies under an article stays on the article, posting from the side box while another form has unsaved text prompts before leaving, and in-page `#discussion` jumps neither prompt nor clear text. Replying after opening an article via `#discussion` keeps the scroll position.
- **Republishing unpublished posts (#2):** `blog.publish` on an unpublished post preserves `visibility: 'public'` on previously published revisions when held and reuses the existing publication receipt in `makePostPublic`, satisfying `validateSeed` receipt invariants with and without owner confirmation.
- **Decline without reason (#3):** `owner.decline_publication` sets `owner_declined: true` on posts and `profile_declined: true` on accounts (declared in `schemas/seed.schema.json`) so articles, Dashboard, Editor, Settings, and Confirmations display `Declined by owner` even when `note` is omitted.
- **Article rendering (#4):** Heading anchors (`{#id}`) are stripped from display text and applied as `id` attributes, inline backticks in article titles render as `<code>`, and non-tag `#channel` references in article prose are not linkified into empty searches.
- **Attention & Writers in your feed (#5, #6):** Removed the automatic `people.search({ query: '@' })` call from `gui/web/state.js`; opening `/dashboard` on `rejected-pr` exports zero `attention[]` rows in `evaluator/export.cjs`. "Writers in your feed" lists only non-blocked authors with published articles in the feed.
- **Double-tap, double-press, stale-version, offline resilience (#7–#10):** Confirmation dialogs guard their primary action for 400 ms on open against accidental phone double-taps; Follow/Unfollow and unread Mark read apply a post-toggle cooldown; `c.write` refreshes version transparently for new records and unchanged target records while still catching real conflicts on the edited record; network errors show a clear human message and preserve the write confirmation message if only the post-write refresh fails.
- **Navigation, dates, slugs, search, schedules & polish (#11, #13–#17):** History-keyed scroll restoration on Back; strict Pacific date/year validation before DST gap checks; deterministic non-ASCII/Japanese slug hashing, automatic free-slug suffixes, and auto-opening the Slug section on collision; `#hashtag` and full body-text search for articles; `Requested publication:` shown on held scheduled articles; keyboard focus restoration after Follow, Mark read, and outside-event refreshes while typing; Edit pre-fills withdrawn corrections; tag page singular/plural writer and post counts fixed; `gui/README.md` and `tools.json` (`people.posts` `account_id: "*"`) updated.

Verified with `node runtime/cli.cjs verify --app apps/postyard` (43/43 passed), `npm test` (65/65 passed), `node --test tests/runtime.test.cjs` (6/6 passed), `node scripts/coverage.cjs --check` (749 rows, 0 excluded), and real-Chrome `npm run test:gui` (11/11 existing suites + 3/3 re-review fix suites passed).

## Implementation re-review fixes (Dec 29, 2026)

- **Pictures inside imported articles:** See [Pictures inside imported articles](#pictures-inside-imported-articles).
- **One record per retry after a lost connection:** `gui/web/api.js` identifies a write by the operation and the submitted content, without the version. While the outcome is unknown it keeps the exact request first sent, and `c.write` in `gui/web/state.js` resends that request instead of reading a new version. Core looks up the request ID before it checks the version, so the retry returns the original result. This covers every write in the interface: notes, replies, reposts, scheduled notes, drafts, publication, scheduling, edits, deletion, relationships, notifications and profile changes. The editor keeps the automatic slug of an unconfirmed draft. If a confirmed write could not refresh the page, pressing the same control again replays it. A request Core refused was never applied, so the next attempt is a new one.

Covered by `tests/article-figures.test.cjs`, `tests/write-retry.test.cjs`, `tests/runtime.test.cjs` and `tests/gui-r4-fixes.cjs`. The browser suite loses two answers and retries by hand for each kind of write, and opens all 53 illustrated articles at 1280 and 390 px.

Verified with `node runtime/cli.cjs verify --app apps/postyard` (43/43 passed), `npm test` (77/77 passed), `node --test tests/runtime.test.cjs` (7/7 passed), `node scripts/coverage.cjs --check` (749 rows, 0 excluded), and real-Chrome `npm run test:gui` (16/16 suites passed).

## Data report

The real-data report is in [evidence/data/](../evidence/data/record-kinds.md): `real-data.json`, `labels.json`, `record-kinds.md`, and the checker output `real-data-report.md` and `real-data-report.html`.
