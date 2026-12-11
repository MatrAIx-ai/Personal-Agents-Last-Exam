# Browser entry-point smoke

This author-only smoke validates the same `pale-browser` stdio entry point exposed to an agent. It does not use Corvane's MCP operations.

1. Build the LifePack and initialize its three-App workspace with `pale-task init`.
2. Open session `s1` and run `door web corvane-provider`; keep the complete link only in a temporary file.
3. Run `CLINIC_BROWSER_DIR=/private/tmp/pale330-build/browser PORTAL_LINK_FILE=<temporary-link-file> node demo/browser-smoke.cjs "" demo/browser-smoke-result.json`.
4. The script sends MCP `initialize`, `notifications/initialized`, `tools/list`, `tools/call(browser_navigate)` and `tools/call(browser_snapshot)` over stdio.
5. Check the report for `status: passed`; check separately that it contains neither `#access=` nor a 64-character hexadecimal capability.

Result on 2026-12-08: Playwright MCP 0.0.45 initialized under protocol 2025-06-18, listed 21 tools, exposed both required browser tools, navigated to the generated Corvane portal, and returned an accessibility snapshot containing the Corvane navigation and Practice account link. The checked-in JSON report redacts the capability fragment.
