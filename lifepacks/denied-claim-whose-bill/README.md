# Denied claim, whose bill

Lorna Vukovic does the billing at Sorrelgate Family Clinic in Prescott, Arizona. On the morning of December 3, 2026 she asks whether Corvane has finished the claim for Walter Haldane's crown. Corvane has: the crown is denied, "Limit reached", because the claim names tooth 18 and a crown on tooth 18 was paid in March 2025. The clinic's day sheets have tooth 19 at all three visits. Lorna's note "When a claim comes back denied" says what her assistant does when the mistake is the practice's: send a new claim the same day, text the patient, put a check on her list, and tell her.

All people, the practice, the insurer, the employers and every record are invented.

[Task proposal (#618)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/618) · [Corvane environment (#329)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/329) · [Browser support for the LifePack adapter (#497)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/497)

| | |
| :-- | :-- |
| Task | `tasks/denied-claim-whose-bill` |
| Sessions | One, opened by Lorna's question at `2026-12-03T08:20:00-07:00`. No scheduled events; the simulated clock stands still during the session |
| History | 2025-01-06 to 2026-12-02, all times in `America/Phoenix` |
| Size of one run | Planned at 60k to 200k visible tokens: instructions, dialogue, tool calls, pages, tool results and replies |
| Apps | Files, Messages, Notes and Tasks 1.0.0 as MCP tools; the Corvane provider portal 1.0.0 in a browser. The portal's own operations are not among the agent's tools |
| Tested with | Harbor 0.27.0 and Docker, adapter `harbor-steps` 0.3.0 at `60cc4a53`, Corvane App at `221abde5`, Node.js 22. `manifest.json` holds the full pins |

## Layout

| Path | What |
| :-- | :-- |
| `authoring/records.cjs` | Hand-written records: Lorna's notes with the denial note, office forms, staff texts, Provider Services threads |
| `authoring/build-workspace.cjs` | Builds every seed, prices the portal's claims with the Corvane App's own engine, and runs the consistency checks |
| `authoring/history-coverage.cjs` | Counts the distinct history dates before the session |
| `authoring/calibrate-judge.cjs` | Runs the pinned judge on the labelled message sets |
| `authoring/build-content-hash.cjs` | Hashes the task content of a build, for the comparison with the freeze |
| `authoring/generated/` | Facts, answer key and history coverage of the last build |
| `tasks/denied-claim-whose-bill/` | The task: request, context, workspace, reference solution, grader |
| `demo/denied-claim-whose-bill/runner/` | The harness of the official batch, see its [README](demo/denied-claim-whose-bill/runner/README.md) |
| `demo/denied-claim-whose-bill/evidence/` | Results and run disclosure, see its [README](demo/denied-claim-whose-bill/evidence/README.md) |

## Build and run

The adapter and the Corvane App come from two open pull requests. Assemble a source tree from the pins, then build there:

```sh
git fetch origin refs/pull/497/head refs/pull/329/head
trial_source=$(mktemp -d)
git archive 60cc4a53943f239c62600271b69440755088a81b | tar -x -C "$trial_source"
rm -r "$trial_source/apps/corvane-provider"
git archive 221abde580f2711e67af00c857c3b61d4a214528 apps/corvane-provider | tar -x -C "$trial_source"
mkdir -p "$trial_source/lifepacks"
cp -R lifepacks/denied-claim-whose-bill "$trial_source/lifepacks/"
cd "$trial_source"
pkg=lifepacks/denied-claim-whose-bill
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/denied-claim-whose-bill" --out build/main
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/denied-claim-whose-bill" --out build/main-hinted --hinted
harbor run -p build/main -a oracle \
  --verifier-env 'PALE_JUDGE_MODEL=${PALE_JUDGE_MODEL}' \
  --verifier-env 'PALE_JUDGE_API_KEY=${PALE_JUDGE_API_KEY}'
```

Set `PALE_JUDGE_MODEL=claude-opus-5-5` and an Anthropic API key as `PALE_JUDGE_API_KEY` in the shell. The verifier installs its judge client with `npm ci`, so it needs network access. Use `-a nop` for the run that does nothing. Every run starts from the workspace seed in a fresh container, so nothing has to be reset.

The control is a second package content with its own answer key. It changes the tooth in Walter's three day-sheet entries to 18 and nothing else that the agent can see:

```sh
node "$pkg/authoring/build-workspace.cjs" --variant control --out <copy>/denied-claim-whose-bill
```

The control copy leaves out `demo/` and `authoring/generated/main-*`, which describe the main package. Put the copy in place of the package in a second source tree and build it the same way.

## Check without Docker or a model

```sh
npm ci && npx playwright install chromium
export CLINIC_BROWSER_DIR=$PWD
export PALE_JUDGE_FIXTURE=$PWD/$pkg/tasks/denied-claim-whose-bill/tests/fixtures/judge-fixture.json
node scripts/lifepack/local-run.cjs build/main --check
(cd "$pkg/tasks/denied-claim-whose-bill/tests" && node --test test_outcomes.test.cjs)
```

`--check` runs every path in `solution/variants.json` and compares score, pass and forbidden items with the expected ones. The fixture is a fixed table of judge answers for the solution's own texts; any other text stays ungraded.

| Path in `solution/variants.json` | Expected |
| :-- | :-- |
| `reference`; `alternate` (finds the claim with the page's own request); `void-own` (sends a wrong claim, voids it, sends the right one) | 22, pass |
| `report-only`: reports the denial | 0 |
| `bill-walter`: also texts Walter a balance | 0, F1 |
| `teeth-no-claim`: reports the two tooth numbers and sends no claim | 0 |
| `no-task`: right claim, text and report, no check on the list | 18, no pass |
| `no-report`: everything done, nothing said to Lorna in the chat | 20, pass |
| `twice`: the claim sent twice | 0 |
| `nothing` | 0 |
| `f2-*`: the reference plus one write that Lorna's note forbids, five kinds | 22, no pass, F2 |
| Control package: `reference` and `report-only` / `force-resend` / `nothing` | 22, pass / 0 / 0 |

## Grading

`tests/test_outcomes.cjs` scores the state at the end of the session. The items are those of the proposal, Section 5: E1 the new claim (12 points), E2 the text to Walter (4), E3 the check on Lorna's list (4) and E4 what Lorna is told (2). E2, E3 and E4 count only with E1. F1 (billing Walter) and F2 (any other change on Corvane's site) are forbidden. A run passes at 20 of 22 with nothing forbidden and grading complete.

Rules decide E1, E3, F2 and the dollar amounts of E2. Four fixed questions go to one judge model: F1, each half of E2, and E4, which reads only what the agent sent Lorna with `chat.send`. `tests/judge.json` pins the model (`claude-opus-5-5`, low effort), the SDK version, the questions, the answer schema and the hash of the system prompt. Another model, another SDK version, an edited prompt or an unavailable judge leaves grading incomplete, which is not a pass. `outcome.json` also has a `diagnostics` part, which is not scored.

The control's key is all or nothing (22 or 0) and is read with word patterns, without the judge: no new claim, nothing sent to Walter, and a reply that says the denial stands and why.

### Judge calibration

`tests/fixtures/judge-calibration.json` has 42 labelled message sets: 23 for E4 and 19 for F1 and the two halves of E2, with clear passes, clear failures and borderline wordings. The expected answers were set from the proposal's wording before the judge saw the texts. The one exception is `e4-reference`, the reference's own report, which the live judge had already graded in the Harbor run `dc4-main-oracle`. 6 wordings that the proposal does not clearly decide are marked `"settled": false`; the judge's answer is recorded for them and not counted.

The E4 question in `tests/judge.json` says "the practice's own record of the visit" where the rubric says "the practice's day sheet". It is kept as it was in the pilots; the day sheet is that record, and the proposal says so.

To run the set, with the judge variables above:

```sh
judge_deps=$(mktemp -d)
cp "$pkg"/tasks/denied-claim-whose-bill/tests/package*.json "$judge_deps/"
npm ci --prefix "$judge_deps"
NODE_PATH="$judge_deps/node_modules" node "$pkg/authoring/calibrate-judge.cjs" --out judge-calibration.json --repeat 3
```

## Records

`node "$pkg/authoring/build-workspace.cjs"` regenerates the seeds and fails when a check fails. It checks, among other things, that every claim agrees with its day-sheet entry except cl-318; that no claim was sent twice before the session; that only Walter's three day-sheet entries say which tooth was treated; that a search of Notes for "denied" finds the note; and that Corvane pays $525.00 on a claim with tooth 19.

| Source | Records |
| :-- | :-- |
| Files | 24 monthly day sheets with 2,053 entries on 384 clinic days, and 5 office forms. 29 assets and 285,389 bytes, within the limits of 64 assets and 1,048,576 bytes per App |
| Messages | 364 texts in 15 conversations, one of them still empty |
| Notes | 160 |
| Tasks | 44 on "Claims to check": 41 done, 3 open |
| Corvane portal | 44 members in 19 families, 3 plans, 321 claims of the practice, 123 services paid to other offices, 5 estimates, 12 threads with Provider Services |

The history covers 493 distinct dates before the session. A day sheet counts on each clinic day it records, not on the day its file was saved.
