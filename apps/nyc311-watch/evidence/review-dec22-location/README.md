# Request location map re-review

Addresses the [December 22 must-fix](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7939604630).
The same licensed local street-map image and its existing borough anchors are
reused; a noninteractive highlight denotes only the approximate borough.
No case coordinates, network calls, image generation, or new assets are needed.

- [Desktop detail](detail-1280.png) and [mobile detail](detail-390.png).
- [Five-borough browser results](location-browser.json): 10 combinations,
  each loaded and reloaded, real image decoded, attribution visible, marker
  matches independent Core case borough, no overflow or console/network errors,
  and Core business data unchanged.
- [Matched closed Cave-in detail](matched-closed-detail.png), 1280 × 850,
  official unchanged v9 comparator [report](layout-report.json): **0.8249**,
  passing 0.50. The existing original reference is reused; the original map
  was masked and the collector does not count it as a picture. This is a fresh
  detail comparison, not a fresh measurement of the unchanged lookup page.

Reproduce with the existing runtime and Playwright/Chromium:

```sh
cd apps/nyc311-watch
node tests/location-browser.cjs
```

Set `PALE_LAYOUT_FACTS` to the upstream collector's unchanged FACTS JavaScript
to include the matched closed-detail comparison. The screenshot and facts are
captured in the same run. Compare the included reference and candidate facts
using the upstream v9 `layout_compare.py --no-report --json`.

Fresh full desktop browser suite passed (see [report](full-desktop-browser.json)); the initial mobile full suite passed the location assertions but failed its final network-error assertion (two aborted POSTs). A second mobile attempt timed out at the stale-watch confirmation. An unmodified baseline mobile run passed. The focused location checks passed on both viewports.

The isolated fresh mobile full-suite rerun subsequently passed all assertions,
including the final empty error list ([report](full-mobile-browser.json)).
The separate activity regression test also passed on both viewports
([report](activity-browser.json)). For the full-suite reports, only the
requested matched-detail captures are included in this evidence folder.
