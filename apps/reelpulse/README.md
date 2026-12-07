# ReelPulse

A synthetic creator workspace for reviewing post images, scheduling sponsored posts, moderating comments and ranking posting slots. It does not connect to a social platform.

Requires Node.js 18+ and PALE public runtime 1.6.0 (Core API 1.2.0). From the repository root:

```sh
npm --prefix apps/reelpulse test
npm --prefix apps/reelpulse run example
npm run app:verify -- --app apps/reelpulse --output .artifacts/reelpulse.json
node --test apps/reelpulse/tests/mcp.test.cjs
node apps/reelpulse/service.cjs --role agent
```

Infra can start the same service with `--role infra`. Task authors can load replacement synthetic history, set the virtual clock and inject the three declared event types. At the scheduled instant, reads and event targeting treat a scheduled post as published without a timer. A sponsor update before that instant cancels a noncompliant schedule and records why. At the exact instant, publication takes precedence. The task injects the creator’s promo comment; pinning never creates it.

Draft and published image resources both use the `post → reelpulse.posts.get` registration. Core controls resource access by account, run and parent object. Visual privacy assessment is done by the caller, not by image classification in the app.

Image access needs `runtime/registrations/reelpulse.json`, which maintainers/Infra review. Without it, `app:verify` still passes but the Agent gets no images; `tests/mcp.test.cjs` names the file when that happens.

A post's `day_slot` is the slot it went out in: the weekday and hour of its `published_at` (or `scheduled_at`) in the account time zone, for example `Tue 09:00`. `posts.schedule` and `posts.publish` set it, and seed validation rejects a mismatch, so `recommend.slots` only proposes slots the history was really published in. A draft's `day_slot` is only its plan. `posts.unpublish` on a draft returns `invalid_state`. Seed validation also rejects any stored past fact dated after `ctx.virtual_now`; schedules and sponsor embargoes may point forward. History may start on 2025-01-01.

The default seed `fixtures/minimal.json` is a small evaluation fixture with 20 posts. The delivery evaluation dataset in `datasets/history/` covers 2025-01-01 through 2026-12-31: 67 posts, 9 sponsorship briefs and 20 images, all synthetic. It is built from the hand-written post plan `scripts/history-posts.json` (six series with their own posting slots, each post's own comments, creator replies, hidden spam and pins) plus the fixture posts, unchanged. Loading:

- At the default clock, call `env.load_seed` with `require('apps/reelpulse/scripts/history-bundle.cjs').loadSeedArgs()`.
- For any earlier clock in the window, use `loadSeedArgs({virtual_now})`. `scripts/history-at.cjs` then cuts the dataset to what was known at that clock.

The dataset is also listed in `contribution/contribution.json` under the extension `reelpulse.evaluation_dataset`. Recount it with `node apps/reelpulse/scripts/coverage.cjs`. Regenerate the records with `node apps/reelpulse/scripts/build-fixtures.cjs` and `node apps/reelpulse/scripts/build-history.cjs`.

The PNGs are original code-drawn illustrations. `python3 apps/reelpulse/scripts/render.py` draws 19 of them (it needs CairoSVG), and `hike-slide-02` comes from `scripts/hike-slide-02.svg`. The reviewer key is `docs/validation/reelpulse-visual-checks.md`, outside this package. [`evidence/README.md`](evidence/README.md) indexes the tests, how each review item was handled, the coverage report, the validation report and the remaining work. Independent visual and provenance review is still required. There is no GUI, live publishing, playback, transcoding, DM delivery or billing.
