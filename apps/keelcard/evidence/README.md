# Keelcard GUI evidence

The interactive web wallet lives in `gui/web/` and runs on the shared Host. Its browser walkthrough is `tests/gui-browser.cjs`:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome npm --prefix apps/keelcard run test:gui
```

The walkthrough starts a Host on a temporary state directory, uses the real session and CSRF flow, submits the forms below and checks each result again through MCP. The screenshots here come from that run at 1440 x 900 (and 390 x 844 for the mobile one) in Chrome 156.0.8078.47, App commit `a64b2e1`, run in the sandbox profile on fixture (a). No screenshot shows a full card number, a security code or a verification email.

## Screenshot pairs

The reference is the Privacy.com web app. Only its sign-in page is public. Every other page needs a signed-in account with real cards and payments, so its reference screenshot and layout score are N/A. A reviewer with a Privacy.com account can open the same pages to compare the workflows.

| Workflow | Reference | Keelcard | Layout | Notes |
| --- | --- | --- | --- | --- |
| Entry | [app.privacy.com/login](https://app.privacy.com/login), [1440](layout/report/index.html), [390](layout/mobile-390/report/index.html) | [01-welcome](screenshots/01-welcome.jpg) | 0.82 at 1440, 0.89 at 390 | Owner and access shown in place of credential fields, because the Host session already signs the browser in. |
| Cards dashboard | N/A, needs a signed-in account | [02-cards](screenshots/02-cards.jpg), [10-mobile-cards](screenshots/10-mobile-cards.jpg) | N/A | Card grid, balance summary, search and status filter. Bottom tabs on small screens. |
| Create a card | N/A, needs a signed-in account | [03-create-denied](screenshots/03-create-denied.jpg), [04-created](screenshots/04-created.jpg) | N/A | A $201 limit is refused against the $200 delegate ceiling, then the corrected form issues the card. |
| Limits and verification | N/A, needs a signed-in account | [05-verification](screenshots/05-verification.jpg), [11-owner-approval](screenshots/11-owner-approval.jpg) | N/A | Wrong email code shows the attempts left. Owner approval mode explains why a delegate cannot confirm. |
| Close a card | N/A, needs a signed-in account | [06-close-confirmation](screenshots/06-close-confirmation.jpg) | N/A | Confirmation dialog. Escape keeps the card open. |
| Transactions and disputes | N/A, needs a signed-in account | [07-dispute](screenshots/07-dispute.jpg) | N/A | Authorization detail with the limits in force, an opened dispute and its withdrawal. |
| Statements | N/A, needs a signed-in account | [08-statement](screenshots/08-statement.jpg) | N/A | Monthly statement with line items that reconcile opening and closing balances. |
| Account, funding and alerts | N/A, needs a signed-in account | [09-account](screenshots/09-account.jpg) | N/A | Funding balance and alert preferences. |

## What the walkthrough checks

- Entry, then every page from the visible navigation, direct visits to each route, reload, back and forward.
- Card creation, pause and resume, rename, a confirmed reveal and hide, and close with confirmation.
- Lowering a limit, requesting an increase, a wrong code, the right code, cancelling a request, merchant and category blocks.
- Opening and withdrawing a dispute, alert changes, statement detail.
- A denied write, a stale edit that keeps the typed value, a lost reply retried with the same request, and an independent MCP write that appears after focus.
- Empty states for a search with no match, a wallet with no cards and empty activity, plus the larger freelancer fixture at 360 px.
- No horizontal scroll at 390 x 844, no console or script errors, and no failed requests beyond the asserted ones.
