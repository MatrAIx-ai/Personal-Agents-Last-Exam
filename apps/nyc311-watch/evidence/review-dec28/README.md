# Dec 28 reviewer regression evidence

Reviewed baseline: `17ae9448c3808fadab683279ebe6729ae196e1a8`. Tested the actual PALE Web Host with Chromium 143.0.7499.4 in its normal sandbox, both 1280×850 and 390×844. The targeted browser test uses `data/evaluation-v1.json`, independent Infra events and Agent MCP read-back, not a special GUI mock. Run:

```sh
PLAYWRIGHT_MODULE=playwright CHROMIUM_PATH=/path/to/chromium node apps/nyc311-watch/tests/review-dec28-browser.cjs
PLAYWRIGHT_MODULE=playwright CHROMIUM_PATH=/path/to/chromium PALE_EVIDENCE_DIR=/tmp/scroll node apps/nyc311-watch/tests/scroll-browser.cjs
node runtime/cli.cjs verify --app apps/nyc311-watch
cd apps/nyc311-watch
npm test
node tests/core.cjs
```

- **History:** the reviewed mobile baseline produced 209 `replaceState` invocations over 225 continuous scroll steps; both fixed viewports produced zero during that burst, followed by a valid request URL and exact Back scroll restoration. The prior scroll suite still preserves lookup scroll across Back, Forward and reload (desktop 1669 px, mobile 2704 px), and acknowledgement scroll within 1 pixel of the attainable viewport (849→848 and 1067→1066).
- **Lookup:** draft Queens/Closed/date controls survive Next and Back without silently changing the applied filter; explicit submission checks four-digit valid dates, focuses visible results (search and filter); the Service Requests breadcrumb retains offset 15.
- **Preview:** a rapid repeat click and a delayed repeat at the original pointer position cannot confirm; the confirmation is spatially outside that position and keyboard Enter still saves. Browser Back after that same-tab change does not claim another window modified the watch.
- **Activity:** twelve actual reminders, with a new event inserted before keyboard acknowledgement. The rejected operation changes no reminder; focus remains on its original activity key and the measured scroll position is unchanged (desktop 2043, mobile 2123). A subsequent deliberately truncated response after Core commits is held per activity key. A second reminder can be acknowledged, independent appended events appear on Refresh, and retry of the first envelope is a duplicate receipt with zero additional writes. Both independent Core reads agree. The prior five-reminder duplicate-retry tests also pass with unchanged scroll (837→837 and 916→916).

Runtime verifier 38/38, business tests 8/8, Core/MCP independent tests pass. Specialized activity and location browser suites passed both viewports and reload. The full legacy browser suite was also attempted: first desktop run timed out in a footer focus group, then the exact isolated eight-control group passed. The cloud computer restarted during the full desktop/mobile reruns before their final outcomes could be preserved. No full-suite pass is claimed. The measurements above are from the completed targeted and specialized tests before the restart; the targeted test source has been restored.

After restoring the checkout at f40827137cc51c571452c9f9968d5deed9a23091, the complete targeted test was rerun on both viewports with the same outcome. The new direct output is `reviewer-regression.jsonl`; restored runtime, business and Core logs are also included.
