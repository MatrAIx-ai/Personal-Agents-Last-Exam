# Match activity wording in the app and MCP

[Reviewer follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/268#issuecomment-7849271496) · patch based on `0f81634a34e45dc19d89bf9954736fb09efeca34`.

The activity page displays the message returned by Core. The administrative update reads “The agency updated the request.” The closure message retains the distinction between an agency closure and confirmed repair. Previously stored administrative reminders show the updated wording when read or acknowledged, without rewriting historical records.

The focused browser test loads the evaluation account at noon New York time on November 28, watches R202611-12 and injects the inspection update through Infra. It then reopens and closes the case to exercise both message types. Both messages match the independent Agent read and remain identical after reload, at 1280×850 and 390×844.

Results: [official verifier](verify.json) (38/38), [business](business.txt) (8/8), [independent Core/MCP](core.txt), [focused Chromium receipt](activity-browser.json), [full Chromium regression](full-browser.json), [desktop](activity-1280.png), [mobile](activity-390.png). Tested with Node 24.24.0 and sandboxed Chromium 156.0.8078.79.

Reproduce from the app directory with the public PALE runtime and local Playwright:

```sh
export PALE_RUNTIME_ROOT=/path/to/Personal-Agents-Last-Exam/runtime
export CHROMIUM_PATH=/path/to/chromium-headless-shell
export PLAYWRIGHT_MODULE=/path/to/node_modules/playwright
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
node --test tests/business.test.cjs
node tests/core.cjs
node tests/activity-browser.cjs
node tests/browser.cjs
PALE_WIDTH=390 PALE_HEIGHT=844 node tests/browser.cjs
```
