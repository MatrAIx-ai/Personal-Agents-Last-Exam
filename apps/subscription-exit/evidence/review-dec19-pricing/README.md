# Public prices and renewal quotes

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/20#issuecomment-7848360788) · parent `1912e0002590d18536393f3557e4ce5857b17f2c`.

Compare plans uses the public monthly price effective at the current UTC clock, regardless of subscription history. Next bill uses the existing account's modeled renewal price, but does not quote the new rate or expose the notice before January 15. January renewals keep their prior price; February-and-later modeled renewals use the new rate. The historical charge rows and their dates are unchanged.

| Account and clock | Public quote | Next bill / history |
|---|---:|---|
| Theo, January 14 | USD 11.99 | USD 11.99 quoted; no change notice |
| Soren, January 10 | USD 5.99 | USD 5.99 quoted; no change notice |
| Theo, January 15 at 00:00 UTC | USD 12.99 | USD 12.99 quoted for the February 1 renewal |
| Noor, January 20 before signup | USD 12.99 | No upcoming bill; January 26 signup records USD 12.99 |
| Ada, June 1 after cancellation | USD 12.99 | No upcoming bill; historical charges unchanged |

`read_plan` and `read_status` both return the public quote as `public_minor`; the account's renewal quote remains `renewal_minor`. For a free account there is no renewal and `renewal_minor` mirrors the public quote for existing callers. The GUI gates the history notice on `price_notice_active` and a scheduled renewal with a changed amount.

Reproduce from the App directory with public runtime `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`, Node 24 and Chromium. Supply local paths for the runtime, Chromium binary and Playwright module.

```sh
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
node --test tests/business.test.cjs
node tests/core.cjs
node tests/browser.cjs
```
