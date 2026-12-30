# TablePlan layout evidence

[Open the Birley gallery](birley/compare.html) or [review the state notes](birley/README.md). The 31 desktop and 13 mobile comparisons include two validation attempts. Seven states lack Birley originals. The [Spoonfed demo template](birley/compare.html#templates) supplies four additional examples for populated orders, detail, change and cancellation. They do not count towards Birley coverage. See [measured image sizes](birley/frames.json).

## Archived demo and exploration

[Review all seven Spoonfed pairs](spoonfed/compare.html) with the [state mapping and differences](spoonfed/README.md). The ezCater files below cover the earlier exploration only.

## Historical ezCater comparison

**Result: INCOMPLETE — 3 of 7 pairs measured, scored-subset average 0.30 (pass mark 0.50).** The original Chromium capture returned HTTP 403. A later independent Firefox 161.0 session rendered the real restaurant menu, configuration dialog and anonymous cart pricing. Four existing-order states remain unscored; they are not silently omitted or labelled N/A.

| Pair | Original-product state | Score / status |
| --- | --- | --- |
| menu | Meal restaurant menu, empty cart | 0.40 |
| draft | Add event details modal: address, delivery time, headcount | 0.39 |
| quote | Cart pricing summary with one item; before checkout | 0.11 |
| orders | Populated customer orders | Incomplete: no authorized existing-order session |
| detail | Confirmed order details | Incomplete: no existing order |
| amendment | Order modification review | Incomplete: no existing order |
| cancellation | Cancellation confirmation | Incomplete: no existing order |

## Capture and interpretation

Reference captures: live https://www.ezcater.com/catering/meal-new-york on 2026-12-02 UTC; exact capture times are in `reference.json`. Reference browser: installed Firefox 161.0 and geckodriver 0.37.1 on Linux, anonymous temporary profile. No credentials were accessed. The cart query identifier is omitted from published URLs. No checkout, purchase, order amendment or cancellation was submitted.

All measured pairs use a **1280 × 900 CSS-pixel viewport** and the unchanged repository FACTS v9 function. Firefox window size was adjusted until `innerWidth/innerHeight` matched exactly. These original pages scroll inside a container; their document height is 900, so viewport screenshots cover the measured document. Candidate JPEGs cover the first 2400 pixels under the skill's capture rule. Candidate browser is Chromium 141.0.7390.37, Playwright 1.56.1, Node 22.16.0. The browser-engine difference is recorded; the viewport is identical.

The Firefox sequence first rendered unstyled HTML, then on a fresh attempt loaded styles and interactive controls. A later session initially showed a challenge; one normal refresh reached the menu. After menu capture, clicking Edit opened the event configuration dialog. The draft capture is before entering personal data. Closing the dialog and adding one Ultimate American Christmas Meal opened an anonymous cart; navigation encountered another challenge and one normal refresh restored the page with a visible item, delivery fee, tax and total. The quote capture is this **provisional cart summary**, not a final checkout or a guaranteed quote. Delivery address/date are incomplete. This difference must be considered when judging its correspondence to TablePlan's immutable, fully configured quote.

### Intentional differences and low scores

- Menu: ezCater has an 80px top navigation band, a right-side 404px cart and restaurant/food imagery; TablePlan has a 215px left navigation rail and text-based package cards. Top bar, rail side and picture share each score zero. Both have two cards across, but card dimensions differ.
- Draft: both states expose event configuration in a modal; TablePlan also includes its single-package configuration. The generic measurement includes background menu geometry, so the report's nearest-page warning is expected for these modal states. The screenshots, not the metric alone, establish the state match.
- Quote: the original retains the restaurant menu alongside a right-hand cart summary; TablePlan uses a dedicated confirmation page for an immutable quote. The content-width agreement is 40%, and the card/list structures differ. The 0.11 score is retained, not tuned away. The provisional-versus-final pricing distinction remains a review limitation.

These are measured differences, not a claim that visual fidelity passes. Independent reviewer assessment and four missing states are still required.

## Reproduce

For public menu/configuration capture with installed Firefox and geckodriver on PATH:

```sh
python3 apps/tableplan/scripts/capture-firefox-reference.py /tmp/ezcater-firefox-new
```

The helper uses an isolated anonymous profile, waits for styles and fonts, and waits 60/90/120 seconds in one session and allows at most two normal refreshes. It does not solve challenges or mutate a cart. It captures menu/draft and explicitly retains the other five states as unscored. The current quote capture followed the manual anonymous-cart steps above. Site access is intermittent, so a failed rerun remains an error rather than replacing evidence with a challenge page.

Candidate and scoring commands:

```sh
node apps/tableplan/tests/browser.cjs
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/tableplan/evidence/layout/reference.json \
  apps/tableplan/evidence/layout/candidate.json \
  --title 'TablePlan and ezCater — Firefox partial reference capture' \
  > apps/tableplan/evidence/layout/layout-compare.txt
```

Open `report/index.html` locally for side-by-side screenshots and measurements. The candidate captures are from implementation base `1fae563` plus the follow-up published as `4723de7`; no GUI runtime code changed in this capture follow-up. Shared Host/runtime 1.6.0, Core 1.2.0, synthetic run `browser-tableplan`, account `tableplan-maya`. The final App package digest is recorded by the public verifier outside the App package.

`reference-access.json/png` preserve the earlier Chromium failure; they do not describe the successful Firefox captures. The public help article is a service-fact reference only, never a workflow screenshot substitute. Images and published URLs were inspected for private account data. No raw MHTML, cookies, private profile or anonymous cart identifier is committed.

[Authorized desktop capture instructions](AUTHORIZED-CAPTURE.md) remain available for a connected browser that can supply missing order states. The user reports desktop access but no existing orders.

## Low-frequency follow-up

A later Firefox session kept one browser/profile and waited in 60/90/120-second windows, with at most two normal refreshes per state. The actual run needed one refresh to recover the styled menu/cart. It then traversed item selection, tableware choice and headcount confirmation (13 people), without submitting an order. Proceed to Checkout navigated to **https://account.ezcater.com/u/signup/identifier**, showing sign-up and sign-in choices. `checkout-auth-gate.json/png` record that access prerequisite, not a scored workflow page. The gate screenshot is 1280 × 950 and is intentionally excluded from the 1280 × 900 comparison.

The earlier three valid reference captures remain unchanged. No new score is claimed: the anonymous session cannot provide the final authenticated checkout or existing-order states. The operator's separate desktop account is reported to have no orders. More reloads do not create those required states. No authentication query parameters, email, cookies or private profile are included in the evidence.

The helper now records each attempt, tolerates an initial navigation timeout by observing the current document after waiting, and rejects generic-serif fallback rendering. A previous overly permissive font check was detected and corrected; no unstyled capture was accepted for scoring. The full low-frequency action/timing record is in `docs/review/tableplan-implementation/firefox-low-frequency.json`.
