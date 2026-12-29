# Validation report

Every check below passed on 29 December 2026. The validated tree is commit `60d39c2b` of branch `env-proposal/hushgrove-privacy-requests`, which answers the implementation re-review of `5e8c708f` and regenerates the GUI screenshots and sequences. The only later change is this report. Run every command from a clean checkout of the branch.

## Versions

| Component | Version |
| :--- | :--- |
| Hushgrove | 1.0.0 |
| Public runtime | 1.6.0 (Core API 1.2.0, contribution revision 0.4.0) |
| Mail | 1.3.0 (`examples/apps/mail`) |
| Messages | 1.0.0 (`apps/messages`) |
| Calendar | 1.3.0 (`examples/apps/calendar`) |
| Node.js | 24.11.1 on macOS |
| Playwright for Node | 1.56.1, the repository's pinned version |
| Chromium | 141.0.7390.37, installed by that Playwright |

The CI jobs `public-runtime (18)` and `public-runtime (22)` also run Node 18 and 22. Node 18 was not available on the machine used for this run.

## Hushgrove package scripts

From `apps/hushgrove`:

| Command | Outcome |
| :--- | :--- |
| `npm test` | 55 tests passed, 0 failed, in about 5 seconds |
| `npm run test:mcp` | 3 tests passed |
| `npm run test:mail` | 3 tests passed |
| `npm run test:web` | 1 test passed |
| `npm run test:browser` | 107 browser checks passed: the 89 of the earlier run and 18 added for the re-review's points |
| `npm run example` | The walkthrough finished |
| `npm run contracts:check` | No difference |
| `npm run fixtures:check` | No difference |
| `npm run dataset:check` | 27 files checked; 3,657 dated rows on 691 distinct dates; no empty month |
| `npm run contracts`, `npm run fixtures`, `npm run dataset`, `npm run coverage` | Each rewrote its files with no difference in git |
| `npm run gui -- --run gui-smoke --state-dir <temporary folder>` | Started the Web Host on the nell account and printed its access link |
| `npm run evidence` | 6 tests and 107 browser checks passed; wrote `evidence/reports/` and `evidence/gui/` |

## Repository scripts

From the repository root:

| Command | Outcome |
| :--- | :--- |
| `npm run app:verify -- --app apps/hushgrove --output .artifacts/hushgrove-verify.json` | Passed: 44 checks; the business and event-example stages passed |
| `npm test` | 22 of 22 stages passed |
| `npm run contracts:check` | The generated copies match |
| `npm run contracts:build` | No difference in git |
| `npm run example:delivery-to-mail` | 5 real MCP checks passed |
| `npm run example:mail-to-mail` | 8 real MCP checks passed |
| `npm run example:attachments` | Passed |
| `npm run test:personal-apps` | 83 cross-App checks passed |
| `npm run example:personal-apps` | Passed |
| `npm run test:web` | 5 tests passed |
| `npm run test:web:browser` | Passed for every reference App |

`npm run app:serve` and `npm run web` start servers for a person to use; they are not checks.

## Base runtime compatibility

The base runtime of upstream `main` at `43bb3f3a` was extracted on its own and its submission verifier was run against this checkout, as the `base-runtime-compatibility` job does:

```sh
git archive upstream/main runtime package.json | tar -x -C <base folder>
node <base folder>/runtime/ci/verify-submissions.cjs . <report folder> 40393ae0b3678ed39435542f184b6b4c48c08ea4
```

It selected `hushgrove` only and reported `hushgrove: PASS`. The runtime folder has no difference between the branch's base, `40393ae0`, and that upstream commit.

## Layout comparison

The three scored agency pages were measured live in the author's Chrome on 28 December 2026 with the skill's unchanged `FACTS` function, and the three Hushgrove pages with `layout_facts.py` in headless Google Chrome through Playwright 1.60.0 for Python, both at 1486 by 734. The Hushgrove side was measured again after the review's layout changes, and once more at `60d39c2b`, which gave the same facts and the same pictures. `layout_compare.py` scored registry 0.86, broker 0.76 and complaint 0.90: average 0.84, pass, with all three pairs scored. See [layout/README.md](layout/README.md).
