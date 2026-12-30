# PalePay Web GUI

An interactive, standalone HTML/CSS/JS web interface for PalePay modeled on `venmo.com`, served through the public PALE Web Host (`runtime/web/server.cjs`) over the authenticated Agent MCP bridge (`adapter: pale.mcp_bridge`, `authoritative_state: app_runtime`).

## Start locally

From the repository root, prepare a temporary registry using `runtime/prepare.cjs` and launch the public Web Host:

```sh
node -e '
const { prepare } = require("./runtime/prepare.cjs");
const { start } = require("./runtime/web/server.cjs");
const prepared = prepare("apps/palepay");
start({
  app: "palepay",
  registry: prepared.registry,
  run: "palepay-web",
  stateDir: "/tmp/palepay-state",
  profile: "scenario",
  port: 0,
}).then((host) => {
  console.log("PalePay GUI ready:", host.accessUrl);
  const shutdown = () => host.close().finally(() => { prepared.cleanup(); process.exit(0); });
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
});
'
```

Or run the bundled host/browser tests directly from `apps/palepay`:

```sh
npm run test:gui
```

Open the access URL printed by the Host (`http://127.0.0.1:<port>/#access=<token>`).

## Pages and workflows

| Route | Workflow | Capabilities |
| --- | --- | --- |
| `/` and `/activity/<id>` | 5. Activity & privacy | Paginated payments feed, audience filters & search, payment detail, live audience toggle (`public`/`friends`/`private`), `current_viewers` and `viewers_at_send` inspection |
| `/pay` | 2. Pay & 3. Request | Recipient picker showing handle, join date & mutual friends (disambiguating duplicate display names), amount, note (280-char counter), audience, funding source, single-use preview & confirm, `approval_required`/`approval_mismatch`/`approval_denied` and stale-preview handling |
| `/requests` | 3. Request | Incoming requests (accept via single-use preview or decline without preview) and outgoing requests (remind, cancel) |
| `/splits` and `/splits/<id>` | 4. Split | Create equal or stated-amount splits (with optional self share), inspect per-person paid/unpaid status, update total/unpaid shares while preserving paid shares, cancel unpaid shares |
| `/balance` | 6. Balance & transfers | Live ledger-derived PalePay balance and linked bank balance, standard (free) vs instant (1.5%, $0.25–$15.00, min $1.00) transfer preview & confirm, pending transfer list and cancel |
| `/people` and `/people/<id>` | 1. Find people | Search by name, handle or shared `person_id`; friends, pending requests and blocked lists; public-style profile page with avatar, join date, mutual friends, quick Pay/Request, friend & block controls |
| `/settings` | 5. Privacy & settings | Default audience, `email_notices` toggle, read-only `approval_mode`, Agent-visible approvals history, and openly licensed Wikimedia Commons photo credits |

## Architecture and out-of-scope omissions

- **Single authoritative state:** Every read and write calls the 30 MCP tools via `/api/call`. Nothing is stored in `localStorage` or `sessionStorage`. Focus and periodic polling keep the browser synchronized with MCP tool calls and Infra events.
- **Zero external dependencies / strict CSP:** Plain HTML, CSS and ES modules with no build step, no inline scripts, and no inline styles. Profile photos are served from `gui/public/avatars/`.
- **Intentionally omitted:** Sign-in/join/password flows, debit/credit cards, crypto, business profiles, merchant checkout, and purchase protection are omitted rather than rendered as dead controls.
