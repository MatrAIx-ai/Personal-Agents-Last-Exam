# ReelPulse

A synthetic creator workspace for reviewing post images, scheduling sponsored posts, moderating comments and ranking posting slots. It does not connect to a social platform.

Requires Node.js 18+ and PALE public runtime 1.6.0 (Core API 1.2.0). From the repository root:

```sh
npm --prefix apps/reelpulse test
npm --prefix apps/reelpulse run example
npm run app:verify -- --app apps/reelpulse --output .artifacts/reelpulse.json
node --test apps/reelpulse/tests/mcp.test.cjs
node apps/reelpulse/service.cjs --role agent
# Web GUI: open the access link it prints
node runtime/web/server.cjs --app reelpulse --registry apps/reelpulse/reelpulse.registry.json --run reelpulse-demo --profile sandbox
```

Infra can start the same service with `--role infra`. Task authors can load replacement synthetic history, set the virtual clock and inject the three declared event types. At the scheduled instant, reads and event targeting treat a scheduled post as published without a timer. A sponsor update before that instant cancels a noncompliant schedule and records why; the post page, Planner and Brand Deals show the reason until the post is scheduled or published again. At the exact instant, publication takes precedence. The task injects the creator’s promo comment; pinning never creates it.

Draft and published image resources both use the `post → reelpulse.posts.get` registration. Core controls resource access by account, run and parent object. Visual privacy assessment is done by the caller, not by image classification in the app.

Image access needs `runtime/registrations/reelpulse.json`, which maintainers/Infra review. Without it, `app:verify` still passes but the Agent gets no images; `tests/mcp.test.cjs` names the file when that happens.

A post's `day_slot` is the slot it went out in: the weekday and hour of its `published_at` (or `scheduled_at`) in the account time zone, for example `Tue 09:00`. `posts.schedule` and `posts.publish` set it, and seed validation rejects a mismatch, so `recommend.slots` only proposes slots the history was really published in. A draft's `day_slot` is only its plan. `posts.unpublish` on a draft returns `invalid_state`. A post that was taken down can be published or scheduled again: it keeps its comments and metrics, and `published_at` and `day_slot` become the new time, so its metrics count for the new slot. Its comments may then be older than `published_at`, but never older than the post itself. A title or reply of only spaces is refused with `invalid_arguments`. Seed validation also rejects any stored past fact dated after `ctx.virtual_now`; schedules and sponsor embargoes may point forward. History may start on 2025-01-01.

The default seed `fixtures/minimal.json` is a small evaluation fixture with 20 posts. The delivery evaluation dataset in `datasets/history/` covers 2025-01-01 through 2026-12-31: 67 posts with their comments and 9 sponsorship briefs, all synthetic records (the approved scope: "All records and media are synthetic", "No external collection"), with 47 Wikimedia Commons photographs. It is built from the hand-written post plan `scripts/history-posts.json` (six series with their own posting slots, each post's own comments, creator replies, hidden spam and pins) plus the fixture posts, unchanged. Loading:

- At the default clock, call `env.load_seed` with `require('apps/reelpulse/scripts/history-bundle.cjs').loadSeedArgs()`.
- For any earlier clock in the window, use `loadSeedArgs({virtual_now})`. `scripts/history-at.cjs` then cuts the dataset to what was known at that clock.

The dataset is also listed in `contribution/contribution.json` under the extension `reelpulse.evaluation_dataset`. Recount it with `node apps/reelpulse/scripts/coverage.cjs`. Regenerate the records with `node apps/reelpulse/scripts/build-fixtures.cjs` and `node apps/reelpulse/scripts/build-history.cjs`.

The pictures are 47 Wikimedia Commons photographs (CC0, Public Domain, CC BY, CC BY-SA): 22 for the fixture posts and drafts and 25 for the history posts. A history post without its own photograph shows its series' picture. The four invented sponsor brands use small crops (`gui/brands/`), and commenters use a default avatar drawn for this App; the same manifest lists them under `gui_pictures`. `python3 apps/reelpulse/scripts/download-photos.py` downloads them from pinned Commons files and writes `evidence/photos-manifest.json` with source, credit, licence and SHA-256. One is edited and says so: `hike-slide-02` carries an invented address plaque, so no real building's address appears. The reviewer key is `docs/validation/reelpulse-visual-checks.md`, outside this package; the independent visual and provenance sign-off is pending.

**Web GUI.** `contribution/gui.json` declares an Instagram-style Creator Studio served by the PALE Web Host (`gui/`): profile grid, post page with comments and moderation, Planner, Brand Deals, Insights and Circles. `node apps/reelpulse/scripts/gui-clickthrough.cjs` checks it in headless Chrome at 1280 and 390 px and writes `evidence/gui-clickthrough.json` and `evidence/screenshots/`. [`evidence/README.md`](evidence/README.md) indexes the tests and evidence. There is no live publishing, playback, transcoding, DM delivery or billing.
