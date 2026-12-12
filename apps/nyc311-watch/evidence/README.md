# Page-by-page evidence

## GUI review follow-up (December 12)

- [Matched layouts](layout/pairs.html) · [official #319 report](layout/report/index.html) ·
  [raw results](layout/report.json) · [capture provenance](layout/README.md).
  **Loaded lookup 0.6652** (1363 × 936) and **closed Street Condition/Cave-in
  detail 0.9625** (1280 × 850), mean **0.8138**, threshold 0.50.
- The lookup now pairs an interactive borough map with working filters and a
  separate legacy-number path. See [borough selection](implementation/supplement-map-borough-filter.png)
  and [legacy lookup](implementation/supplement-legacy-lookup.png). The detail
  page groups unboxed values into two columns, places Subscribe before them
  and presents the [Core-backed agency update](implementation/supplement-agency-feedback.png)
  in Agency Feedback.
- The candidate follows real action boundaries: the browser tests check date,
  problem and borough filters; expected Core reads; save/edit/remove/acknowledge
  with access rules; clean-context deep links; and no client-side JS errors
  or failed Web Host requests. Each viewport was independently replayed.

NYC311 Watch is a separate sandbox. Source captures illustrate information
placement only; they are not GUI/runtime assets. Do not publish unmasked
names, contact details, addresses, real case IDs, or personalized screens.

| Surface | Original official reference | Implementation |
| --- | --- | --- |
| Lookup | [NYC311 lookup](https://portal.311.nyc.gov/check-status/) · [loaded capture](original/nyc-lookup-loaded.jpg) | [Lookup](implementation/01-lookup.png) and [history lookup](implementation/14-evaluation-lookup.png); request number and legacy entry above the borough map, filters and matches. The scored [evaluation lookup](implementation/lookup-1363x936.png) is distinct from the smoke-only click-through |
| No result | [NYC311 no-result](https://portal.311.nyc.gov/sr-details/?srnum=311-00000000) · [same-state 2026-12-02 capture](layout/nyc311-synthetic-no-result.png) | [No match](implementation/02-not-found.png) |
| Result | [NYC311 service request status](https://portal.311.nyc.gov/check-status/) · [masked result capture](original/nyc-result-masked.png) | [Derived open and problem descriptor](implementation/16-evaluation-derived-open.png) → [recorded closure](implementation/17-evaluation-recorded-close.png) |
| Watch and notifications | [Official following options (KA-03116)](https://portal.311.nyc.gov/article/?kanumber=KA-03116), [public Subscribe setup capture](original/nyc-subscribe-preview.png), [follow help capture](original/nyc-follow-help.png), [status help capture](original/nyc-help.png) | See watch/reminder sequences below. This is a proposed substitute reference for review, not parity with NYC311's delivery or a private account. |

Entry and status-help captures were produced by the contribution team on
2026-12-01 01:01:25 UTC, Chromium 156.0.8078.79, viewport 1280×850, public and
signed out. No live subscription, message, or account change was made.
The no-result capture uses an intentionally invalid number; it does not capture any request data. An NYC Open Data key is not assumed to match the portal confirmation-number namespace.
The actual public result was captured on 2026-12-01 01:04:55 UTC by the
contribution team using Chromium 156.0.8078.79 at a 1280×850 viewport /
full-page capture, from the city status-detail endpoint reached through the
public [NYC311 map](https://portal.311.nyc.gov/check-status/). A Damaged Tree
request is used only to demonstrate original status-detail placement, not as
an evaluation row. Exact request number, address, map and free-text details
are masked; the direct query is intentionally not republished. Sandbox Case
puts request/report/status/problem fields on the left and update/closure on
the right like the original, and puts Subscribe above both.
The original Subscribe setup capture was taken on December 1 UTC in the same Chromium viewport; fields were left blank and nothing was submitted. City subscription channels and sandbox event-type choices are not equivalent. No public city delivery or private account access is represented. The local map uses boroughs rather than individual addresses.

## Implementation capture order

Actual Chromium, viewport 1280×850 (separate mobile run at 390×844), shared PALE Web Host runtime 1.6.0 /
Core API 1.2.0; run `browser`, local account `resident-demo`. Desktop and
[mobile interaction traces](implementation/mobile-browser.json) have 19 states apiece.
The checkout includes main `40393ae0b3678ed39435542f184b6b4c48c08ea4`; screenshot filenames and
browser build are in [browser.json](implementation/browser.json).
The latest checked-out implementation is recorded by the enclosing commit
rather than self-embedding its eventual hash. Independent Core Agent/Infra
readbacks are part of [the browser script](../tests/browser.cjs).

1. [Lookup](implementation/01-lookup.png), [no match](implementation/02-not-found.png), [early observation](implementation/03-case-before-observation.png).
2. [Watch settings](implementation/supplement-watch-settings.png) → [Preview](implementation/04-watch-preview.png) → [discard](implementation/05-discard-no-write.png) → [save](implementation/06-saved-watch.png), [stale edit denied](implementation/07-stale-preview.png).
3. [Unrelated agency update](implementation/08-unmatched-agency.png) → [one closure reminder](implementation/09-single-closure.png) → [acknowledgement](implementation/10-acknowledged.png).
4. [Edit](implementation/11-edited-watch.png) → [remove](implementation/12-removed-watch.png) → [reset](implementation/13-reset.png). [After browser reload](implementation/supplement-acknowledged-after-reload.png), acknowledgement remains visible before reset.
5. [Historical lookup](implementation/14-evaluation-lookup.png) → [pagination](implementation/15-evaluation-page-two.png) → [derived open](implementation/16-evaluation-derived-open.png) → [recorded closure](implementation/17-evaluation-recorded-close.png). Projection alone creates no activity.
