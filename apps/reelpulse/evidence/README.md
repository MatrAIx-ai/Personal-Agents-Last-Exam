# ReelPulse delivery evidence

v1 for PR #238. The approved scope is `proposals/environment/reelpulse.md` @ `413b5a6`. The evidence policy is `docs/submission-evidence.md`, merged upstream after the plan was approved.

**Scope:** MCP only (`ui: "none"`), with no App dependencies and no Messaging. No GUI screenshots apply. There are no cross-App dependencies to demonstrate.

**Platform dependency:** every image resource is served only through `runtime/registrations/reelpulse.json` (`post → reelpulse.posts.get`, commit `bdaa63d`). That file needs maintainer/Infra review. Without it, `app:verify` and the base-runtime check still pass, but they read no resource. The Agent then gets no images, and the visual preflight workflow cannot run. `tests/mcp.test.cjs` covers the media path (`resources/list`, `resources/read`, hashes) and fails with a message that names the file.

Run from the PALE checkout root (Node.js 18 or later, public runtime 1.6.0, Core API 1.2.0):

```sh
npm --prefix apps/reelpulse test                         # business + dataset tests
npm --prefix apps/reelpulse run example                  # event example
node --test apps/reelpulse/tests/mcp.test.cjs            # stdio MCP, image access, dataset loads
npm run app:verify -- --app apps/reelpulse --output .artifacts/reelpulse.json
node apps/reelpulse/scripts/coverage.cjs                 # recount dataset coverage
```

## Implementation review items (review of `35f9478`)

| Item | How it is handled | Tests |
| --- | --- | --- |
| 1. Posting-slot labels contradicted publication times | `day_slot` is now the weekday and hour of `published_at` (or `scheduled_at`) in the account time zone. `build-fixtures.cjs` publishes each of the 14 fixture posts in its labelled slot; for example, `post-pub-tue-grinder-2` now goes out on Tue 2026-07-07 09:00 PT. The `TUE 09:00 SLOT` badges on the covers therefore match the data. `posts.schedule` and `posts.publish` set `day_slot`, and `validateSeed` rejects any mismatch on every load, write and event. | `business.test.cjs`: "every published or scheduled post was published in its labelled posting slot" (includes DST cases and the recommended slots); `history.test.cjs`: "every post went out in its labelled posting slot…" |
| 2. Dataset covering 2025-01-01 to 2026-12-31 | `datasets/history/` (see "Evaluation dataset" below). The history floor in `src/model.cjs` is relaxed from 2026-01-01 to 2025-01-01. `fixtures/minimal.json` stays the small default seed. Records after the default clock are plans only: schedules and embargoes. | `history.test.cjs`; `mcp.test.cjs`: "the 2025-2026 delivery dataset loads through env.load_seed, also at earlier clocks" |
| 3. Provenance and synthetic labelling | Everything is synthetic, and `datasets/history/dataset.json` says so with its reason: private drafts, briefs and comments cannot be collected from Instagram or TikTok. It records the method, the generator (`scripts/build-history.cjs` 1.0.0, seed 238) and all parameters. The fixture `contribution/dataset.json` now names the real record generator (`build-fixtures.cjs`) and image generators (`render.py`, `hike-slide-02.svg`). | `history.test.cjs`: "delivery dataset is a valid seed…" |
| 4. Reproducible coverage report | `scripts/coverage.cjs` writes [`coverage.md`](coverage.md) and [`coverage.json`](coverage.json). They contain the file hash, time zone, authoritative date per source, totals, distinct dates per source and overall, earliest and latest dates, a month-by-month table with synthetic and real counts, and gaps. | `history.test.cjs`: "committed coverage report matches the committed seed" |
| 5. Evidence index and committed validation report | This file, the index below, and "Validation report". | — |
| 6. (should) `posts.unpublish` on a draft | Returns `invalid_state` and writes nothing. The tool description says so. | `business.test.cjs`: "posts.unpublish rejects a draft and leaves data unchanged" |
| 7. (should) Seed realism | The history comments are hand-written per post in `scripts/history-posts.json`. There are 225 distinct texts from 31 authors, 43 creator replies, sponsor comments, pins, and 21 spam comments from 5 recurring accounts. The spam is hidden at a later time and recorded in `moderation_history`. Comment delays vary from minutes to days. The 20 fixture posts are unchanged, so the approved scenarios keep their expectations. | `history.test.cjs`: "comments are hand-written and varied…" |
| 8. (should) Media realism and provenance | The 19 text cards are replaced by illustrated 480×270 covers and frames that show what they describe: a grinder, a dial at 14, a pitcher at 35°, a whisk and an 80 °C thermometer, a scale at 0.0 g, burrs under a guide line, a side spray from a bottomless portafilter, and so on. The text cues are kept (`SPONSORED REEL`, `ROAST15`, slot badges). They are drawn by `scripts/render.py`, whose output is byte-identical across runs. Each catalog `alt_text` describes the drawing without stating what a check should conclude. The answer key moved out of the package to `docs/validation/reelpulse-visual-checks.md`. | `mcp.test.cjs` (bytes and hashes over `resources/read`); visual check in the key |
| 9. (should) Package-relative runtime path | `tests/mcp.test.cjs` resolves the runtime the way `service.cjs` does (`PALE_RUNTIME_ROOT` first). | Package-only run below |

## Evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Visual preflight (hike carousel, privacy) | Required; runtime 1.6.0, Core API 1.2.0 | N/A: MCP-only, `ui: "none"` | `posts.get` → `resources/read hike-slide-02` → `circles.get`; the draft stays unchanged without authorization | `mcp.test.cjs` (20 resources listed and read, SHA-256 matches the catalog, cross-run and unknown URIs denied, detached asset revoked) | Core `resource-access` via `runtime/registrations/reelpulse.json` | — | Passed locally; registration awaits maintainer review; human visual sign-off pending |
| Sponsored schedule and promo pin | Required | N/A | `update_draft` (disclosure, tags) → `posts.schedule` → `sponsor.update` moves the embargo → schedule reverts with `SPONSOR_EMBARGO`; Task injects the promo comment → `comments.pin` | `business.test.cjs`, `mcp.test.cjs` (scheduled post reads as published at its instant; pin error codes) | N/A: no App dependencies | — | Passed locally |
| Moderation and slot ranking | Required | N/A | `comments.hide`/`reply`/`pin`; `recommend.slots` ranks by averaged rates, ties by `slot_id` | `business.test.cjs` ("ranking uses averaged rates…", slot tests); `history.test.cjs` (ranking over the 2025–2026 history; the high-reach, high-unfollow myth series does not rank first) | N/A | — | Passed locally |
| Evaluation dataset 2025-01-01 to 2026-12-31 | Required by `docs/submission-evidence.md` | N/A | `loadSeedArgs()` → `env.load_seed`; `loadSeedArgs({virtual_now})` for earlier clocks | `history.test.cjs`; `mcp.test.cjs` (default clock plus 2025-01-20, 2025-06-01, 2026-01-01 and 2026-06-15) | N/A | [`coverage.md`](coverage.md), [`coverage.json`](coverage.json) | Passed locally; realism review pending |

## Evaluation dataset

- **Files:** `datasets/history/` holds `seed.json`, `dataset.json`, `assets.catalog.json` and `binding.json`, in the normal seed schema. The seed has 67 posts: 47 from the hand-written plan `scripts/history-posts.json` (50 planned slots, 3 skipped) plus the 20 fixture posts, unchanged. It also has 9 sponsorship briefs and 20 images. `scripts/build-history.cjs` draws only dates, times of day and engagement numbers, and rebuilds the files byte for byte.
- **Series:** six recurring series, each with its own posting slot, format and engagement profile. Every post goes out in its series slot. "Myth vs fact" reaches the most people but costs the most unfollows, so ranking has a real trade-off.
- **Post states:** 44 history posts are published, 1 is a draft and 2 are scheduled for December 2026. Sponsored posts are disclosed (`paid_partnership: true`) and released on or after their embargo.
- **Loading:** at the default clock (`2026-11-19T18:00:00Z`), use `scripts/history-bundle.cjs` `loadSeedArgs()`. For any clock from 2025-01-01 to 2026-12-31, use `loadSeedArgs({virtual_now})`; `scripts/history-at.cjs` then cuts the data to what was known at that clock. Later posts, comments, revisions and moderation are left out, a comment hidden later is visible, and engagement grows over each post's first week. The full seed alone is refused (`invalid_seed`) at a clock earlier than its latest stored fact.
- **Coverage:** 607 dated fields on 209 distinct dates, every month of the window, 0 outside it, time zone `America/Los_Angeles`. Every month up to the clock has a published post. December 2026 holds only scheduled posts and embargoes, which are plans that exist at the clock.
- **Provenance:** everything is synthetic, with no real anchor data (see item 3).
- **Change from the approved plan:** the plan started history on or after 2026-01-01. The policy asks for 2025-01-01 to 2026-12-31. This is added delivery work: the proposal file is unchanged.

## Validation report

The committed validation report is [`docs/validation/reelpulse.md`](../../../docs/validation/reelpulse.md), outside this package, so it can record the package hash. It lists versions, the package hash, per-stage results on Node 18, 22 and 23, the package-only run and the run without the registration file.

## Incomplete or open

- Independent human review of the 20 PNGs (key: `docs/validation/reelpulse-visual-checks.md`) and of the dataset's realism and provenance. `review.status` is `pending` in both `dataset.json` files.
- Maintainer/Infra review of `runtime/registrations/reelpulse.json`.
- The official CI run on the pushed head.
- Out of scope by design: GUI, live publishing, playback, transcoding, DM delivery and billing.
