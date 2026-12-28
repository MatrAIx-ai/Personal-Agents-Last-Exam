# Merrowby validation report

Written by `node scripts/validation-report.cjs` from the public checkout. Versions: Merrowby 1.0.0, public runtime 1.6.0,
Core API 1.2.0, Mail 1.3.0, Files 1.0.0, Calendar 1.3.0 (used only through Agent tools, so no Calendar code
runs here), Node.js v24.11.1, Playwright 1.56.1, platform darwin.

| Command | Directory | Result | Tests or checks |
| :--- | :--- | :--- | :--- |
| `npm run test` | apps/merrowby | passed | 89 of 89 passed |
| `npm run example` | apps/merrowby | passed |  |
| `npm run contracts:check` | apps/merrowby | passed |  |
| `npm run fixture:check` | apps/merrowby | passed |  |
| `npm run notices:check` | apps/merrowby | passed |  |
| `npm run dataset:check` | apps/merrowby | passed |  |
| `npm run test:runtime` | apps/merrowby | passed | 1 of 1 passed |
| `npm run test:mail` | apps/merrowby | passed | 2 of 2 passed |
| `npm run test:files` | apps/merrowby | passed | 1 of 1 passed |
| `npm run test:evaluation` | apps/merrowby | passed | 1 of 1 passed |
| `npm run test:web` | apps/merrowby | passed | 1 of 1 passed |
| `npm run test:browser` | apps/merrowby | passed |  |
| `npm run contracts:check` | . | passed |  |
| `npm run app:verify -- --app apps/merrowby --output .artifacts/merrowby-verify.json` | . | passed | 88 of 89 passed, 1 skipped |

The machine-readable copy, with the last lines of each command's output, is `validation.json` beside this file. `npm run test:browser` needs the
repository's pinned Playwright and Chromium (`npm ci` and `npx playwright install chromium` at the repository root).
