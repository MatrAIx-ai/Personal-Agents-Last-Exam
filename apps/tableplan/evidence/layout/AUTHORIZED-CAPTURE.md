# Capture from an accessible desktop browser

The server retry of the direct restaurant menu and homepage still returned HTTP 403. A separate headed browser could not start because this process lacks desktop-display authorization. No connected Codex browser session was available. The operator reports normal desktop access and a signed-in account without orders. These are distinct from the server's observed failures.

A subsequent independent Firefox run captured menu, event configuration and provisional cart pricing; see [current results](README.md). The instructions below now primarily support missing order states.

## Simplest handoff: save actual pages

On the accessible desktop Chrome, reach each state listed below and use Save page as → Webpage, Single File (`.mhtml`, when offered by Chrome). Keep the captures outside Git, record the source URL and state name, and transfer the files to a local directory accessible to this checkout. MHTML may include account information; do not publish raw files. A screenshot alone cannot supply DOM geometry. Use the automated option below if Single File is unavailable.

| Name | State required | Current availability |
| --- | --- | --- |
| menu | Actual restaurant menu | Captured with Firefox |
| draft | Delivery and quantity configuration | Captured with Firefox |
| quote | Review/pricing before Place order | Provisional cart captured; final checkout not captured |
| orders | Orders list corresponding to the candidate | Only empty list available; capture separately, do not score against a populated list |
| detail | Existing confirmed order details | No order available |
| amendment | Existing order edit/review | No order available; never submit a change for capture |
| cancellation | Existing order cancellation dialog | No order available; never confirm cancellation for capture |

Do not make a purchase just to acquire reference evidence. A provider-authorized demo environment or an authorized existing-order capture can supply the unavailable states. Until then, those pairs stay incomplete. Any justified sign-in/purchase N/A must be explicit in the evidence index; it is not seven successful comparisons.

## Automated desktop capture

Run from a checkout on the computer with normal site access. Requires Node, Python 3, repository Playwright dependencies, and installed Google Chrome:

```sh
node apps/tableplan/scripts/capture-authorized-reference.cjs /absolute/path/outside-repo/ezcater-reference
```

This opens a separate Chrome profile. Navigate manually and sign in yourself if needed. The script never reads or asks for credentials and performs no checkout, change or cancellation clicks. For each state, type `capture` in the terminal, confirm that the requested state is visible, or type `skip` with a reason. It saves the unchanged FACTS v9 measurements, JPEG, live MHTML and provenance. Captures use 1280 × 900 and the first 2400 pixels, matching the candidate. Review account information before sharing. Skipped states remain explicit errors, not automatic N/A. The temporary browser profile is deleted on exit.

If a separate browser has already been explicitly started with local remote debugging, pass `--cdp http://127.0.0.1:9222`. This attaches only to that explicitly selected endpoint; it does not discover profiles or export cookies. Keep debugging bound to loopback. Modern Chrome requires a separate user-data directory for debugging; the default launch above avoids manual setup.

Score captured live facts after checking all seven state matches:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  /absolute/path/outside-repo/ezcater-reference/reference.json \
  apps/tableplan/evidence/layout/candidate.json \
  --title 'TablePlan and ezCater' > /absolute/path/outside-repo/ezcater-reference/layout-compare.txt
```

For hand-saved MHTML, use `layout_facts.py` with `--browser chromium --width 1280 --height 900 --shots` and named `file:///...` inputs. Inspect each rendered snapshot for missing resources, wrong state and account data before accepting measurements. Do not silently omit unavailable names: merge their explicit measurement errors into the reference JSON before scoring. The report must stay incomplete until every required state is genuinely measured or an explicitly documented scope exception is reviewed.

The original site's official instructions establish that modification and cancellation act on existing scheduled orders: [edit](https://help.ezcater.io/en/articles/10305649-can-i-make-updates-to-my-order), [cancel](https://help.ezcater.io/en/articles/11401125-how-to-cancel-my-order). These articles establish access requirements only; they are not layout references.
