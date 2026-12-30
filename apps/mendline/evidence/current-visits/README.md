# New repairs on previously serviced textiles

Reproduces [review items 1 and 2](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/274#issuecomment-8116265307).
Use a fresh run. The historical dataset retains its 30 jobs per account.
The seed builder now assigns a distinct winter visit to 11 Ruth items,
11 Devin items, 12 Cam items and 11 Lee items. The remaining items already
have open work. The new assessment uses an attached part, updated terms
and a January 8 expiry. Earlier receipts and earlier assessment terms stay
with their original visits. The interactive launcher adds one quoted request
and one awaiting assessment per account through the domain handlers before
import, for 32 jobs at startup. The 997-record history count excludes these
eight interactive examples and the provider specifications.

[Browser and MCP replay](replay.json) starts a fresh workspace per account.
At 390 px the customer requests repair of the first textile, cancels at home,
closes the job from Invoices and claims and reloads. The test then uses the
fourth textile for a new intake, first assessment, collection, receipt,
quote acceptance, ticket approval and production start. An older visit event
and repeated custody operations with new event IDs must fail without mutation.
A retry using the same event ID remains subject to Core deduplication.
[Navigation checks](routes.json) cover the updated account and restart.

A consumed visit cannot be used for a second return cycle. The one-visit Q12
fixture refuses that request immediately. A replacement intake after cancelling
an unfulfilled draft is still supported while valid assessment terms remain.
The Agent cannot authorize a new service visit or inject assessment prices.

From the repository root, with Playwright and Chrome installed, run

```sh
node --test apps/mendline/tests/*.test.cjs
node apps/mendline/tests/runtime-replay.cjs
node apps/mendline/tests/dataset-import.cjs
node apps/mendline/tests/browser-routes.cjs
node apps/mendline/tests/current-visits.cjs
```

Set PALE_BROWSER_EXECUTABLE to your installed Chrome executable when needed.
The service events are supplied by the test's Infra client. They are not
automatic responses from a standalone browser session.
