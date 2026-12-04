# Independent reproduction (milestone M5)

The approved plan asks for an independent reviewer to replay one walkthrough and representative refused actions from a clean public checkout, and for the fixes and documentation that follow. This file is what that reviewer needs, and the place their result is recorded.

| | |
| :--- | :--- |
| Independent run | **Not done yet.** The plan leaves the reviewer to be arranged with the maintainers in the pull request; nobody has been named. |
| Author's dry run | Done last on 2026-12-04 in a fresh clone of the committed branch, to check that the steps below work from a clean checkout. It is not the independent reproduction. Its result is below. |

## What to do

Nothing is installed or downloaded by any step. Needed: Node.js 18 or later, git, and for the browser sequences an installed Chrome, Chromium or Edge.

1. Check out the commit under review in a new directory:

   ```sh
   git clone https://github.com/pockyitachi/Personal-Agents-Last-Exam.git ars-check
   cd ars-check
   git checkout <the commit named in the pull request's latest evidence comment>
   ```

2. Run every check of the package and of the repository, with a report:

   ```sh
   sh apps/auto-repair-shop/dev/reproduce.sh
   ```

   It runs the App-only tests, the public-runtime tests, the two examples, the evaluation read-back, the replay of every scenario walkthrough, the checks that every generated file matches its generator, the browser sequences, the public verifier and the repository's own suite. It prints where the report is; the report names the commit, Node.js and the system, and the package hash the verifier computed. That hash must be the one stated in the evidence comment.

3. Replay one walkthrough on its own and look at it:

   ```sh
   cd apps/auto-repair-shop
   node examples/scenarios.cjs backorder-alternative
   ```

   The walkthrough is `data/scenarios/backorder-alternative.walkthrough.jsonl`, eleven steps and six moves of the clock, each one JSON line. The replay loads the seed through the Infra connection, sends every line through the connection it names, and checks each result, the records it ends with (to the SHA-256 of every record) and the reset to the seed. [../../data/scenarios/README.md](../../data/scenarios/README.md) explains every line in words and shows how to send them by hand.

4. Look at the refused actions. Each must be refused with the App's error and leave the version and the records unchanged; the replay checks both.

   | Scenario | Line | Action | Refused as | Why |
   | :--- | ---: | :--- | :--- | :--- |
   | maintenance-visit | 6 | `appointment.book` | `invalid_state` | A second booking for a vehicle that already has one |
   | maintenance-visit | 17 | `vehicle.release` event | `invalid_event` | The car is not released while the invoice is owed |
   | diagnosis-recommended-work | 8 | `warranty.request` | `already_requested` | The same line cannot be asked for twice |
   | diagnosis-recommended-work | 10 | `authorization.submit` | `alternative_conflict` | Two alternative pad sets cannot both be authorized |
   | collision-supplement-pending | 7 | `work.update` event | `invalid_event` | The shop cannot start a line the person has not authorized |
   | collision-supplement-approved | 9 | `vehicle.release` event | `invalid_event` | Not released while the deductible is unpaid |
   | warranty-repeat-failure | 4 | `warranty.request` | `warranty_expired` | A repair from January 2025 is outside the 12 months |
   | ready-pending-remittance | 10 | `payment.submit` | `amount_exceeds_balance` | More than the outstanding balance |
   | ready-pending-remittance | 11 | `vehicle.release` event | `invalid_event` | The partner collects only when the pickup names him |
   | backorder-alternative | 4 | `authorization.submit` | `alternative_conflict` | The aftermarket lamp while its alternative is authorized |

5. Try the page by hand on the same seed:

   ```sh
   node dev/serve.cjs --scenario backorder-alternative
   ```

   Open the access link it prints. Under Estimate & repair, the 2017 Mistral Tarn waits for its headlamp; "Review and answer the estimate" leads to the review of [../gui/README.md](../gui/README.md), sequence "Review the estimate". Every other step of every sequence can be repeated the same way; `--evaluation ars-marisol` loads two years of one account for My garage and Activity.

## Result of the independent run

To be filled by the reviewer, or linked from the pull request.

| | |
| :--- | :--- |
| Reviewer | |
| Date | |
| Commit | |
| System, Node.js, browser | |
| Report of `dev/reproduce.sh` | |
| Package hash, and whether it matches the evidence comment | |
| The walkthrough replayed by hand, and the refused actions looked at | |
| What did not work, and what was changed because of it | |

## Author's dry run, 2026-12-04

The branch was cloned into a new directory and checked out at commit `f512ebe`, with nothing added or changed, and `dev/reproduce.sh` was run from the clone's root with Node.js 18.20.8 (npm 10.9.9) on macOS (arm64) and Chrome 158. Steps 3 and 5 above were then done by hand in the same clone: the walkthrough replayed (17 lines, 1 refused as expected, 25 checks), and the page started on its seed and printed its access link.

| Step | Result |
| :--- | :--- |
| `npm test` | passed: 90 tests |
| `npm run test:runtime` | passed: 11 tests |
| `npm run example` | passed |
| `npm run example:evaluation` | passed: 52 checks |
| `npm run example:scenarios` | passed: 7 walkthroughs, 133 lines, 10 refused as expected, 192 checks |
| `contracts:check`, `fixtures:check`, `evaluation:check`, `scenarios:check` | passed |
| `npm run test:browser` | passed: 7 sequences, 56 frames, the committed record matches |
| `npm run app:verify` from the root | passed: 44 of 44 checks |
| `npm test` from the root | passed: 22 of 22 stages |

What the dry runs found, and what changed:

- 2026-12-03, a copy of the working tree in a clone of upstream `main` (`4d815e7`): one runtime test failed, because the copy had been taken in the middle of an edit, before that test knew the three new addresses. A second run on the finished tree passed.
- The same day: the report's line for the commit named only the clone's commit, without saying that the package had been copied in and not committed. The script now says when files are not committed.
- 2026-12-04, the run above: every step passed, the report named the commit with no uncommitted files, and the verifier printed 44 of 44 checks for that commit. The last step, the repository's own suite, leaves its report in `.artifacts/` at the root of the checkout, which git ignores; the script's header said that it wrote nothing inside the checkout, and now says this.

The package hash is not given here, because this file and the script's header changed after the run; the hash of the commit under review is stated in the pull request's evidence comment.
