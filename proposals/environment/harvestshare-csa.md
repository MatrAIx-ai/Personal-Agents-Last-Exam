# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Chen (Xiaojian Chen) — @Jerry391. No other author.
- **Reference app or website / URL (required):** Harvie — https://www.harvie.farm/
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** Shopping & groceries

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

| 💳 **Money & insurance** | 🛍️ **Shopping & groceries** | ✈️ **Travel & commuting** |
| --- | --- | --- |
| 🩺 **Health & care** | 🍽️ **Food & dining** | 💬 **Social & communities** |
| 🏠 **Home & utilities** | 🏛️ **Public service & law** | 🎬 **Media & entertainment** |
| 📚 **Learning & research** | 💼 **Work & business** | 📰 **News & information** |
| 🌤️ **Weather & outdoors** | 🎮 **Games & play** | 🏃 **Fitness & wellbeing** |

## 2. What you plan to build

**✍️ Your answer (required):** HarvestShare is a resettable CSA farm-share portal for one farm, modelled on Harvie only (Local Line was considered as prior art and is not a reference product; where Harvie has no equivalent screen, the gap is named rather than borrowed): subscribe to a seasonal share size, choose a pickup site and day, preview the week's box, swap items within the farm's rules, place a vacation hold or donate a box, buy add-ons, and track credits when weather shortens a harvest. A household that dislikes kale, is away for two weeks, and collects from a site with a Friday cutoff sees its box, swaps, hold and credit state change together. Every outcome a task is likely to grade is stored state with a receipt.

Why this is useful for personal-agent tasks: a farm share is seasonal, perishable and preference-sensitive. The correct action depends on state the agent did not create — box contents, swap inventory, pickup-site capacity and cutoff, hold windows, weather credits. It exercises seasonal planning, preference swaps, hold/donate choices, credit accounting, and exactly-once notification when a box is ready.

Related work, and why this is additional value rather than a duplicate (duplicate check performed 2026-12-04):

- PR #306, Ladlebox Meal-Kit Subscription: prepared meal-kit subscription, with no seasonal farm share, pickup site or harvest credit.
- PR #196, Platewright recipe box and household meal planner: recipes and meal planning, with no farm subscription or box state.
- PR #276, Task: Save a shared harvest for the meals the gardener actually cooks: a single task, not a maintained Environment App.
- PR #311, Marketly general marketplace: general shopping/cart/delivery, with no seasonal share or harvest workflow.
- No Environment proposal for a CSA or farm share was found in the duplicate check.

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 (`examples/apps/mail`) — required and pinned, for box-ready, hold-confirmed, credit-issued, share-renewal and pickup-change notifications. Every run assembly, registry load and Web Host assembly carries Mail 1.3.0, and a notification is part of each workflow's expected outcome. Calendar and Contacts are optional connections demonstrated with `--with` in integration checks only (pickup day → Calendar event, farm contact → Contacts lookup); they are not pinned dependencies.
- **Other apps and websites (required):** None. HarvestShare requires only the shared runtime and its pinned Mail 1.3.0 dependency, which every assembly carries. No external service, account or network access is needed at run time.

### Integration details

- **Operations and access (required):** Public runtime 1.6.0, Core API 1.2.0, contribution revision 2. `contribution/contribution.json` declares the six portable operations plus clock access discovered via Infra `tools/list`, with `reset_scope: app_instance`. MCP tools, all under `harvestshare.*`: reads `harvestshare.shares.list`, `harvestshare.boxes.list`, `harvestshare.boxes.get`, `harvestshare.pickup_sites.list`, `harvestshare.addons.list`, `harvestshare.credits.list`; writes `harvestshare.shares.subscribe`, `harvestshare.shares.update_size`, `harvestshare.shares.hold`, `harvestshare.shares.donate`, `harvestshare.shares.cancel`, `harvestshare.boxes.swap`, `harvestshare.addons.order`, `harvestshare.addons.cancel`, `harvestshare.pickup.change_site`. Every write requires `expected_version` and `request_id`, so stale-version writes are rejected and retries are idempotent. Modify/cancel paths cover every core entity: share subscribe/update-size/hold/donate/cancel, box swap, add-on order/cancel, pickup-site change. Missing-data behaviour: unknown IDs return `not_found`, swapping to an out-of-stock item or holding after the site cutoff is refused, empty result sets return an empty list, and a missing optional preference is reported as absent — no silent defaults. No operation requires credentials beyond the run's own access token.
- **State and lifecycle (required):** One HarvestShare App instance holds one farm's records for one season, loaded from a seed bundle through the public `env.load_seed` path; `app.json` declares the default seed `dataset/seeds/farm-001.json`, and `fixtures/minimal.json` is a separate smoke fixture. Pages and tools share one run state and one virtual clock: a change made through a tool is visible on the pages and vice versa. `fixtures/clock.json` sets the initial virtual now to `2026-11-15T09:00:00-08:00`, separating history from forward boxes. Per-entity states and transitions: share `active → held → active`, `active → donated` (per box), `active/held → cancelled`, `active → renewed`; box `planned → customised` (swaps) `→ ready → collected`, `planned → held`, `planned → donated`; add-on order `ordered → fulfilled`, `ordered → cancelled`; credit `issued → applied`, `issued → expired` (derived from the virtual clock); pickup assignment `assigned → changed`. Pictures are static files under the App's own `web.root`/`web.public` (60 generated/licensed farm, produce and box images varied per view/record), outside the 64-asset cap. Documents are business fields on records (e.g. `share.agreement_asset_id`, `credit.statement_asset_id`); the catalog sample is 24 assets total (12 share agreements, 12 credit statements) under 1 MiB decoded, within the 64-asset cap — HarvestShare's own count and budget. State resets to the loaded seed (`reset_scope: app_instance`); no state is shared between instances.
- **Events and notifications (required):** Incoming events, each with the runtime envelope `{event_id, event_type, source, subject, time, data}`, each transition defined the same way (precondition, effect, exactly one Mail, retry with the same `event_id` returns the prior result and does not resend): `harvestshare.box.ready` (payload `box_id`, `share_id`, `pickup_site_id`, `ready_at`; effect: box ready for collection, household notified), `harvestshare.harvest.short` (`box_id`, `short_items`; effect: credit issued for the shortfall, household notified), `harvestshare.pickup.changed` (`share_id`, `from_site_id`, `to_site_id`; effect: pickup assignment changed, household notified). Promised notifications and their transitions: box-ready (above), hold-confirmed (share `active → held`), credit-issued (harvest-short above), share-renewal (share renewed), pickup-change (above). Mail is pinned in `app.json.dependencies` and `contribution/contribution.json.dependencies.required_apps`, and every assembly carries Mail 1.3.0. Complete Mail wire message example (`urn:pale:email-message:2`, `event_type` `org.pale.mail.notification.v1`, `content.asset_ids` maxItems 0):

  ```json
  {"schema":"urn:pale:email-message:2","event_id":"evt-box-ready-001","event_type":"org.pale.mail.notification.v1","source":"harvestshare","subject":"box-001","time":"2026-11-15T09:00:00-08:00","data":{"channel":"email","recipient":{"kind":"person_ref","id":"household-001"},"source_object":{"app_id":"harvestshare","account_id":"household-001","object_type":"csa_box","object_id":"box-001"},"content":{"title":"Your HarvestShare box is ready","body":{"format":"text/plain","text":"Your CSA box (box-001) is ready for collection at pickup site site-001. Please collect before the site cutoff."},"asset_ids":[]},"extensions":[]}}
  ```

## 4. Construction plan

| # | Deliverable | Verification | Effort |
| --- | --- | --- | --- |
| 1 | App package (`app.json` declaring default seed `dataset/seeds/farm-001.json`, `contribution/contribution.json` with six portable operations, clock via Infra `tools/list`, `reset_scope: app_instance`; `contribution/gui.json` declaring surface, audience and `state_connection` to the shared run state/clock; Mail 1.3.0 pinned in both dependency declarations) and GUI shell with five views on declared hash routes: `hs-share`, `hs-box-preview`, `hs-swap`, `hs-pickup`, `hs-credits`. Five layout pairs against Harvie only, one URL per pair (host https://www.harvie.farm/ plus the named page where the deep path is unverified — no invented deep URLs): `hs-share` (share subscription page), `hs-box-preview` (box preview page), `hs-swap` (swap/customise page), `hs-pickup` (pickup site page), `hs-credits` (credits/account page). At least 3 of the 5 pairs must be scored for a run to count, each scored pair comparing at least 8 of 13 fact rows, both sides measured with `--shots`, reference captured full-page. Control sweep as its own deliverable. | Layout report under `evidence/layout/` (`reference.json`, `candidate.json`, `layout-compare.txt`, `report/`, README) stating pairs scored, fact rows per pair and pass/fail (pass mark 0.5); justified sign-in/purchase-only N/A pairs omitted from both lists with the reason recorded. Control sweep pass condition: every navigation item, link, tab, button, filter, sort, pagination control, dialog and form responds, no dead controls, console free of unhandled errors and unexpected failed requests, and reload, back/forward and direct route visits return the same page and state. | 6–7 person-days (GUI earlier in sequence) |
| 2 | Reference captures of Harvie business pages (live page or authorized live-session MHTML, or manual capture recording who captured it, when, which page and what is masked; redacted before measurement) — not help or marketing pages. Pictures: 60 generated/licensed varied images static under `web.root`/`web.public` outside the asset cap; catalog document sample 24 assets under 1 MiB. | Evidence index linking each pair to its capture with the who/when/page/masked record; asset manifest showing 24 catalog assets and 60 static pictures. | 1 person-day |
| 3 | Synthetic dataset 2025-01-01 through 2026-12-31: 400 households, 500 shares, 6,000 boxes, 1,800 add-on orders, 600 credits, in per-farm seed bundles. One authoritative date field per source: shares `subscribed_at`, boxes `pickup_date`, add-ons `ordered_at`, credits `issued_at`. Month distribution 2025-01..2026-12 per source with explicit CSA seasonality: boxes peak in the main harvest Jun–Oct (400/month, 4,000 over the two years), shoulder Apr–May and Nov (250/month, 1,500), and winter Dec–Mar storage shares (about 62/month, 500), totalling 6,000; share subscriptions concentrate Jan–Mar and Aug–Sep sign-up windows, add-on orders peak Jun–Oct, credits follow harvest-short weeks in Jun–Nov. Coverage reported as two labelled tables — per-bundle and union — judged on the per-bundle table; default seed `dataset/seeds/farm-001.json` named in `app.json`, `fixtures/minimal.json` smoke-only. Generation method: seeded deterministic generator with stated parameters (share-size mix, seasonal crop calendar by month, swap/preference rates, hold/donate rates, add-on attach rate, harvest-short probability and credit value; dependent records postdate their dependencies). `fixtures/clock.json` initial virtual now `2026-11-15T09:00:00-08:00`. Timezone `America/Los_Angeles` throughout. | Coverage report with per-bundle and union tables by month and source on the authoritative date fields, showing the seasonal box distribution, counting only App-readable records from the seed files that actually load. | 2–2.5 person-days |
| 4 | Integrations: Mail 1.3.0 present in every assembly (pinned dependency); box-ready, hold-confirmed, credit-issued, share-renewal and pickup-change notifications demonstrated as part of each workflow's expected outcome using the complete wire message in §3; Calendar/Contacts optional connections via `--with`. | Real dependency demonstration alongside business/MCP tests; exactly-once notification verified under retry. | 1.5–2 person-days |
| 5 | Validation/evidence: business/MCP tests per workflow including modify/cancel paths and missing-data behaviour; ordered workflow demonstrations; layout report and control-sweep result. | Test output and evidence index linking each claim to its capture, report or test. | 1.5–2 person-days |

Success and error examples, one per workflow:

| Workflow | Success | Error |
| --- | --- | --- |
| Subscribe / hold | Share subscribed, vacation hold confirmed before cutoff, confirmation Mail sent once. | Hold after the pickup-site cutoff is refused, box unchanged. |
| Box swap | Disliked item swapped for an in-stock alternative within farm rules. | Swap to an out-of-stock item is refused; original box stands. |
| Harvest short / credit | Short box issues a credit, household notified once, credit applied to a later box. | Duplicate harvest-short retry issues no second credit. |
| Pickup change / add-ons | Pickup site changed before cutoff; add-on ordered and fulfilled with the box. | Change to a full site is refused; cancelled add-on is not fulfilled. |

Milestones, dependencies and effort:

- **Sequence (GUI earlier):** (1) proposal approval; (2) App package skeleton, `contribution/gui.json`, hash-routing GUI shell wired to shared run state/clock; (3) business operations and events; (4) GUI views completed, control sweep; (5) dataset generator and coverage; (6) Mail integration; (7) reference captures, layout measurement and evidence.
- **Dependencies:** Harvie demo/test access for reference captures (owner: Chen @Jerry391); Mail 1.3.0 pinned dependency present in every assembly.
- **Effort:** 12–14.5 person-days total (rows above sum to the total: min 6+1+2+1.5+1.5=12; max 7+1+2.5+2+2=14.5).
- **Scope boundary:** No real payments, delivery logistics, wholesale sales or multi-farm instance. Resolved: credits expire on the virtual clock as stated; swaps are limited to in-stock items within the farm's stated rules.
