# Business Web App

Launch the [public Web Host](../README.md) with the package registry. Use its access link once to establish a session. Each route then supports a direct visit and reload. All business operations pass through the same Agent MCP connection. The shared contribution profile uses a reviewer entrypoint while the additive Web Host extension serves the interactive pages.

| Route example | Actions |
| --- | --- |
| /search | Filter by date, class, holder and number. Compare selected results. |
| /patents/SYN-A1 | Inspect claims, passages and the original-size drawing. |
| /patents/SYN-A1/history | Inspect dated transactions and follow documents. |
| /office-actions/OA-41 | Review examiner language and cited evidence. Start or open a response. |
| /responses/D1 | Edit, validate, select extensions, acknowledge warnings, confirm submission or archive. |
| /fees | Review windows, entity prices, reservations, decisions and receipts. |
| /watchlist | Manage watches and soft warnings. Tighten hard rules. |
| /alerts | Triage notices, open responses and inspect Mail delivery separately. |

The Host exposes package PNG sheets as static files. Only publish material suitable for access without a session. The detail viewer loads a native sheet when listed in the [drawing index](sheets.mjs) and a Core crop otherwise. Tab storage retains Compare selections by search entry and reasons by fee. All external text uses DOM text nodes. The editor keeps unsaved inputs in tab storage scoped by run, epoch and response. Leave warnings cover links and page unload. Confirmation dialogs have a 500 ms arm delay and single-flight submission.

Run `npm run browser` here with the repository Playwright development dependency and its Chromium browser installed. Set `PALE_BROWSER_CHANNEL=chrome` for an installed Chrome channel. This test starts an isolated Host, visits all eight routes, checks the drawing size, interrupts a request, causes a concurrent write, recovers edits and confirms filing, archiving and authorization against MCP. The suite simulates a failed fetch and a lost reply. Console errors and missing resources fail the run. See the [delivery evidence](../evidence/README.md) for full-seed search, ordered captures, Mail receipts and remaining reference gaps. From the repository root, run `node apps/patentdesk/scripts/capture-evidence.cjs` to regenerate implementation screenshots and the request log. This replaces prior request IDs in the log and leaves the public reference untouched.
