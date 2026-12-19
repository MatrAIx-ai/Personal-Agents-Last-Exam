# Page-by-page evidence

## December 16: request links, favicon and refreshed captures

[Re-review of c5ce914](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7760159766).
Opening `#/request?request=%E0%A4%A` now lands on `#/not-found` with
“Enter a valid service request number.” Reload preserves that message;
Try again focuses the lookup field. A valid but absent number is still shown.
Each viewport trace records the normalized links in `review.invalidLinks` and
the HTTP 200 response and decoded dimensions for the local [311 icon](../gui/public/favicon.ico)
in `review.favicon`.

| Retaken on the Web Host | Desktop | Mobile |
|---|---|---|
| Updated record | [1280 px](implementation/supplement-agency-feedback.png) | [390 px](implementation/mobile-supplement-agency-feedback.png) |
| Department of Health and Mental Hygiene | [1280 px](implementation/supplement-agency-DOHMH.png) | [390 px](implementation/mobile-supplement-agency-DOHMH.png) |
| Unknown agency | [1280 px](implementation/supplement-agency-ZZZ999.png) | [390 px](implementation/mobile-supplement-agency-ZZZ999.png) |
| Correction | [1280 px](implementation/supplement-record_corrected.png) | [390 px](implementation/mobile-supplement-record_corrected.png) |
| Inspection | [1280 px](implementation/supplement-inspection_logged.png) | [390 px](implementation/mobile-supplement-inspection_logged.png) |
| Page not found | [1280 px](implementation/supplement-unknown-page.png) | [390 px](implementation/mobile-supplement-unknown-page.png) |
| Reversed range | [1280 px](implementation/supplement-reversed-dates.png) | [390 px](implementation/mobile-supplement-reversed-dates.png) |
| Invalid request | [1280 px](implementation/supplement-malformed-request.png) | [390 px](implementation/mobile-supplement-malformed-request.png) |

## December 15: agency feedback and shared links

[Re-review of fc9ed0f](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7726964653).
Run `node tests/browser.cjs` from the App directory. In each viewport's
output directory, see `browser.json` and these `supplement-*.png` files:

| Check | Reproduction and corresponding capture |
|---|---|
| Agency names | Change R202611-15 from DOT to DOHMH, then to an unknown code. Compare `review.agencies` with `agency-DOHMH` and `agency-ZZZ999`. |
| Agency Feedback | On that request, compare the independent Core read with the sentences in `record_corrected` and `inspection_logged` under `review.feedback`. |
| Unknown route | Open `#/nonsense`; the heading receives focus and Back to lookup restores the search field. See `unknown-page`. |
| Reversed range | Open `#/lookup?from=2026-11-20&to=2026-11-01`: `reversed-dates` shows the notice and 429 results. Repeat with a borough and offset: the borough stays selected and results start at 1. |

The test also checks all eight footer destinations and verifies that navigation
and filter recovery leave the independent Core snapshot unchanged.

## Interaction regressions

[December 14 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7693737142)
on `15b1063`. Each row is exercised against the running Web Host. The
`review` object in each [desktop](implementation/browser.json),
[wide](implementation/layout-browser.json) and [mobile](implementation/mobile-browser.json)
trace records the observed routes, focus, widths, versions and retry outcomes.

| Review | Steps and result |
|---|---|
| 1, 3 | Open `#/request?request=%E0%A4%A`, an absent ID, or [R209912-99](implementation/supplement-unknown-request.png). One not-found view offers Try again, which focuses the request field. |
| 2 | Tab B previews two changes on R202611-13; A removes the watch. B returns to [settings with both choices](implementation/supplement-cross-tab-recovery.png) and a fresh version, with no write. Reload, preview and [confirm](implementation/supplement-reconfirmed.png) restore one watch. Stale removal and acknowledgement also require a fresh decision. |
| 4 | Enter on Bronx keeps the marker focused. Tab then reaches Manhattan. Search, confirmation, Help and activity move focus to the heading. Page navigation targets the results. |
| 5 | Leave [activity](implementation/supplement-request-activity.png) open. A separate Agent adds R202611-15; Infra reopens R202611-13. Both appear without navigation or a click. Focus stays on the original watch. A draft stays focused with no background reads over a full polling interval. |
| 6 | [Settings](implementation/supplement-watch-settings.png) has Cancel, not Discard preview. Cancel and the request breadcrumb leave Core unchanged. |
| 7 | Unknown problem, area, status and borough URL filters are removed before counting; `problem=%3Cscript%3E` shows the same 429 requests as Any. |
| 8 | [Offset 9999](implementation/supplement-last-page.png) becomes 420, showing 421–429 of 429 with Previous only. [Page two](implementation/15-evaluation-page-two.png) displays 16–30 of 429. |
| 9 | [80 letters at 390 px](implementation/mobile-supplement-long-number.png) wrap within the viewport; document width equals 390 px. |
| 10 | [Department of Transportation](implementation/supplement-request-number.png) and [Department of Environmental Protection](implementation/08-unmatched-agency.png) expand DOT and DEP. |
| 11 | The old numeric lookup is gone. [Former number](implementation/supplement-legacy-lookup.png) has no match, as in MCP; both search boxes accept the displayed case number. |
| 12 | Whitespace prompts for a number. There is one error sentence. “Request number” fits in the header; activity acknowledgement and the watch categories use the same terms and order as their controls. |

For all three writes, the browser test also truncates the **response after
Core commits**, not the request. A user retry sends the identical request
ID, expected version and arguments. The duplicate receipt is checked against
an independent snapshot: no second mutation, receipt or version change.

## Request number, navigation and read-only wording

1. **One request number.** The [request](implementation/supplement-request-number.png)
   shows `R202611-13`.
   The test copies that value from the detail field to Agent `search_cases`
   and `read_case`, saves a Reopened watch in the browser and injects a
   local status change through Infra. [Watches and activity](implementation/supplement-request-activity.png)
   and both MCP lists show the same ID. Compare the `handoff` values in
   [1280](implementation/browser.json), [1363](implementation/layout-browser.json)
   and [390](implementation/mobile-browser.json) runs.
2. **Breadcrumbs.** The header keeps lookup, watches and Help. Service
   Requests opens lookup. Service Request Status takes the user from
   [preview](implementation/04-watch-preview.png) or [removal](implementation/supplement-remove-breadcrumb.png)
   back to detail without saving or removing anything.
3. **Read-only mode.** On a separate scenario Web Host, direct links to
   settings, preview and removal show [plain guidance](implementation/supplement-read-only-watch.png)
   and no confirmation control. The independent Core state is unchanged.

Mobile: [request](implementation/mobile-supplement-request-number.png) ·
[watch and activity](implementation/mobile-supplement-request-activity.png) ·
[removal](implementation/mobile-supplement-remove-breadcrumb.png) ·
[read-only](implementation/mobile-supplement-read-only-watch.png).

## Layout and interaction checks

- [Matched layouts](layout/pairs.html) · [official #319 report](layout/report/index.html) ·
  [raw results](layout/report.json) · [capture provenance](layout/README.md).
  **Loaded lookup 0.6652** (1363 × 936) and **closed Street Condition/Cave-in
  detail 0.9625** (1280 × 850), mean **0.8138**, threshold 0.50.
- The lookup now pairs an interactive borough map with working filters and a
  request-number help link. See [borough selection](implementation/supplement-map-borough-filter.png)
  and [retired number rejection](implementation/supplement-legacy-lookup.png). The detail
  page groups unboxed values into two columns, places Subscribe before them
  and presents the latest update in Agency Feedback. The [updated record](implementation/supplement-agency-feedback.png)
  reads “The agency corrected this record.”
- The candidate follows real action boundaries: the browser tests check date,
  problem and borough filters; expected Core reads; save/edit/remove/acknowledge
  with access rules; clean-context deep links; and no client-side JS errors
  or failed Web Host requests. Each viewport was independently replayed.

NYC311 Watch is a separate sandbox. Source captures illustrate information
placement only; they are not GUI/runtime assets. Do not publish unmasked
names, contact details, addresses, real case IDs, or personalized screens.

| Surface | Original official reference | Implementation |
| --- | --- | --- |
| Lookup | [NYC311 lookup](https://portal.311.nyc.gov/check-status/) · [loaded capture](original/nyc-lookup-loaded.jpg) | [Lookup](implementation/01-lookup.png) and [history lookup](implementation/14-evaluation-lookup.png); request number and its help link above the borough map, filters and matches. The scored [evaluation lookup](implementation/lookup-1363x936.png) is distinct from the smoke-only click-through |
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
[mobile interaction traces](implementation/mobile-browser.json) have 19 numbered and 21 supplementary views apiece.
The branch runtime matches main `02a6c570be386b9b0fb52437439313efafc66eb5`; screenshot filenames and
browser build are in [browser.json](implementation/browser.json).
The latest checked-out implementation is recorded by the enclosing commit
rather than self-embedding its eventual hash. Independent Core Agent/Infra
readbacks are part of [the browser script](../tests/browser.cjs).

1. [Lookup](implementation/01-lookup.png), [no match](implementation/02-not-found.png), [early observation](implementation/03-case-before-observation.png).
2. [Watch settings](implementation/supplement-watch-settings.png) → [Preview](implementation/04-watch-preview.png) → [discard](implementation/05-discard-no-write.png) → [save](implementation/06-saved-watch.png), [stale edit denied](implementation/07-stale-preview.png).
3. [Unrelated agency update](implementation/08-unmatched-agency.png) → [one closure reminder](implementation/09-single-closure.png) → [acknowledgement](implementation/10-acknowledged.png).
4. [Edit](implementation/11-edited-watch.png) → [remove](implementation/12-removed-watch.png) → [reset](implementation/13-reset.png). [After browser reload](implementation/supplement-acknowledged-after-reload.png), acknowledgement remains visible before reset.
5. [Historical lookup](implementation/14-evaluation-lookup.png) → [pagination](implementation/15-evaluation-page-two.png) → [derived open](implementation/16-evaluation-derived-open.png) → [recorded closure](implementation/17-evaluation-recorded-close.png). Projection alone creates no activity.
