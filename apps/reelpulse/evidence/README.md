# ReelPulse delivery evidence

Updated 2026-12-25 for PR #238. The approved scope is `proposals/environment/reelpulse.md`; it says "All records and media are synthetic" and "No external collection". The evidence policy is `docs/submission-evidence.md`.

**Platform dependency:** every image resource is served through `runtime/registrations/reelpulse.json` (`post → reelpulse.posts.get`). That file is outside `apps/` and needs maintainer/Infra review. Without it, `app:verify` still passes but the Agent gets no images; `tests/mcp.test.cjs` covers the media path and names the file when it is missing.

Run from the PALE checkout root:

```sh
node --test apps/reelpulse/tests/*.test.cjs                  # business, history, MCP and GUI tests
node runtime/cli.cjs verify --app apps/reelpulse             # runtime verification
node apps/reelpulse/scripts/gui-clickthrough.cjs             # GUI click-through in headless Chrome (writes evidence)
node apps/reelpulse/scripts/coverage.cjs --write             # dataset coverage report
node apps/reelpulse/scripts/real-data-evidence.cjs           # record labels and record kinds
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/reelpulse
```

## 1. Web GUI

- **Declaration:** `../contribution/gui.json` (`pale.gui.v1` and `pale.web` v1), served by `runtime/web/server.cjs` from `gui/`, with pictures from `assets/`.
- **Pages:** profile grid (`/`), post page with comments and moderation (`/posts/:id`), Planner (`/planner`), Brand Deals (`/sponsors`), Insights (`/insights`), Circles (`/circles`), and a not-found page for any other address.
- **Like Instagram:** the profile grid shows only published posts, as square picture tiles without text (views and saves on hover or keyboard focus); drafts and scheduled posts are in the Planner. The pinned comment is listed first.
- **Click-through:** [`gui-clickthrough.json`](gui-clickthrough.json), written by `scripts/gui-clickthrough.cjs` against the full history seed at `1280×900` and `390×844`. It checks the profile grid, search by hashtag with and without `#` (the query stays in the address and does not change counts), a draft made over MCP showing after clicking Planner, labels instead of stored codes, the hashtag check in the create form, a create after an outside change and a double submit, the Pacific Time date and time picker and its "must be in the future" message, the confirmation before Unpublish, action messages that stay visible, not-found pages, no sideways scrolling at 390 px, and console errors. Re-run on 2026-12-24; the previous report dated from 2026-12-16, before the automatic re-send after an outside change was removed, so its "create works after an outside change" line no longer described the App. It now checks that the first try explains the change and keeps the form, and that sending again creates one draft. New checks: Hide, Pin and Reply after an outside change (the page reloads, and a typed reply is kept), and pictures for every commenter, sponsor brand and circle member. Extended and re-run on 2026-12-25: double clicks on Hide, Pin, Reply and Save Permissions, taking down and republishing a post with comments, the reason shown on three pages after a sponsor cancels a schedule, the disclosure badge following the sponsor's rule, a long title without a topic, and the action message being visible at 390 px.
- **Screenshots:** [`screenshots/`](screenshots/), taken by the same script.
- **Layout comparison:** [`layout/README.md`](layout/README.md). Against the public Instagram account of the coffee creator `@jimseven`: desktop average 0.55 (profile 0.58, post 0.53), mobile average 0.61 (profile 0.41, post 0.82), both over the 0.50 pass mark. The earlier captures, which showed a different, private person's account, were deleted.
- **Content Security Policy:** the Web Host's policy blocks inline `style` attributes, so all styling is in `gui/style.css`.

## 2. Pictures

- [`photos-manifest.json`](photos-manifest.json): 47 Wikimedia Commons photographs (22 for the fixture posts and drafts, 25 for the history posts), CC0 / Public Domain / CC BY / CC BY-SA, with the pinned Commons file, source URL, credit, licence, size and SHA-256. `scripts/download-photos.py` rebuilds them from the pinned files. `gui_pictures` in the same file records the pictures only the Web GUI uses: four sponsor-brand crops (`gui/brands/`, no real logo) and the self-drawn `gui/default-avatar.svg`.
- Changed on 2026-12-16 after review: `hist-brew` (now a photograph of a French press, replacing a file that looked rendered), new `hist-aeropress` for the AeroPress post, `hist-cafe` (a small roaster inside a cafe, no business name visible), and `hike-slide-02` (a doorway with an **invented** address plaque, `14 Quillberry Row`, drawn onto the photo and recorded as an edit in the manifest, so no real building's address appears).
- Changed on 2026-12-25: every post was compared with the picture it shows. 19 history posts whose series picture showed the wrong brewer, object or place (for example a French press on the Clever dripper post) got their own photograph. The espresso machine cut-out `hist-kitchen` was removed, and kitchen posts without their own photograph now show the pour-over set-up `wed-carousel-01`. `draft-storage-01` now shows storage jars instead of an espresso machine. To keep all pictures inside the 1 MiB limit, the history photographs are stored 340 px wide.
- Reviewer key: `docs/validation/reelpulse-visual-checks.md`. **Independent sign-off: pending** (also recorded as pending in `../contribution/dataset.json` and `../datasets/history/dataset.json`).

## 3. Data labels and coverage

- **All records are synthetic.** Every post (with its comments) and every sponsorship brief is labelled `synthetic` with the approved-scope reason in [`data/labels.json`](data/labels.json). Nothing is labelled real or mixed and no outside page was collected; the earlier `mixed` labels and the claim of grounding in 1,265 collected posts were wrong and are removed, together with the example cards. Comments are listed as their own record kind in [`data/record-kinds.md`](data/record-kinds.md).
- **env-real-data report:** [`data/real-data-report.md`](data/real-data-report.md) / [`.html`](data/real-data-report.html). The checker reports FAIL only because the public `posts` kind has no collection date or local collection, which is expected under the approved "No external collection" scope and explained in `data/record-kinds.md`. Its own leak scan of the seed finds nothing.
- **Coverage:** [`coverage.md`](coverage.md) and [`coverage.json`](coverage.json): 607 dated fields on 208 distinct dates across all 24 months of 2025–2026, all synthetic. December 2026 has planned posts but no published post, because the clock is 2026-11-19.
- **Text realism:** each fixture post has its own title and caption, and spam comments read like real comment spam (invented handles and DMs) with no test domains such as `.invalid`.

## 4. Evaluation dataset

`datasets/history/` covers 2025-01-01 to 2026-12-31: 67 posts (58 published, 3 scheduled, 6 drafts, as of the clock), 281 comments and 9 sponsorship briefs. Load it with `require('apps/reelpulse/scripts/history-bundle.cjs').loadSeedArgs()`; for an earlier clock pass `{virtual_now}`, and `scripts/history-at.cjs` cuts the data to what was known then. `scripts/build-fixtures.cjs` and `scripts/build-history.cjs` rebuild the records byte for byte.

## 5. Open items

- Independent visual and provenance sign-off by a reader other than the contributor.
- Maintainer/Infra review of `runtime/registrations/reelpulse.json` and `docs/validation/reelpulse*.md` (outside `apps/`).
- A public reference for Planner, Brand Deals, Insights and Circles does not exist without signing in; these are N/A in the layout comparison.
