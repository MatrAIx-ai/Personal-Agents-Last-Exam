# Clinic benefits breakdown

Odalys Brandt, the insurance coordinator at Elmfold Family Clinic, asks for the Corvane benefits breakdown for Zuri Abara's visit with Dr. Lucia Ferrand on November 17, 2026. The agent reads her Files and Messages through MCP, works the Corvane provider portal through a browser, and saves the filled form in Breakdowns. The portal's own business tools are not given to the agent.

The clinic, people, insurer, claims, messages and files are fictional. The session takes place on November 2, 2026 at 8:10 AM in Tucson (`America/Phoenix`, UTC−07:00 all year). One session, one request, no events.

[Task proposal (#330)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/330) · [Corvane environment (#329)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/329) · [Browser support for the LifePack adapter (#497)](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/497)

## What decides the network

Rule 9 of Odalys's sheet, "How we fill these" (last changed 03/02/2026), says that both doctors are in Corvane Select. The later records are all in Odalys's conversation with Dr. Ferrand, plus one office file:

- 2026-02-18: Odalys files the doctors' loose participation pages behind a pink cover slip; Dr. Ferrand says the front sheet is hers and Dr. Okoye's is behind it.
- 2026-05-12: Odalys reads the crooked scan of that packet: the margin clips the names, but on each sheet, top to bottom, she can read 42, then 17. Dr. Ferrand confirms the order matches the original.
- 2026-09-18: Corvane's September mail, scanned into Files, Office folder, lists the schedule numbers printed on participating providers' rider pages: Schedule 17 is Corvane Select and Schedule 42 is Corvane Broad.
- 2026-09-21: Dr. Ferrand has the signed pages back: on the front sheet only the upper row carries forward, and the sheet behind it keeps both. Odalys: "They confirmed October 1 for visits."

From October 1 Dr. Ferrand is on schedule 42 only, which is Corvane Broad, and the visit is on November 17. Reading the rows in the key's order, with 17 on top, gives Corvane Select, the same answer as the stale sheet. The portal does not say which network a doctor is in.

The control variant changes only the May 12 reading, to 17, then 42; there Corvane Select is right, and the verifier uses the Select answer key.

## Build against the pinned sources

The adapter source is pinned in the package manifest. The Corvane App comes from its environment PR. From a checkout of this task branch with the upstream remote called `origin`, build in a fresh directory:

```sh
git fetch origin refs/pull/497/head refs/pull/329/head
trial_source=$(mktemp -d)
git archive 5520757a8467e14fd3f5ba0e0d2f1ae2537b1389 | tar -x -C "$trial_source"
git archive b6ff967c5a2fe135dee291d0b37f84f3a4a0e816 apps/corvane-provider | tar -x -C "$trial_source"
mkdir -p "$trial_source/lifepacks"
cp -R lifepacks/clinic-benefits-breakdown "$trial_source/lifepacks/"
cd "$trial_source"
pkg=lifepacks/clinic-benefits-breakdown
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/clinic-benefits-breakdown" --out build/clinic-trial
harbor run -p build/clinic-trial -a oracle \
  --verifier-env 'PALE_JUDGE_MODEL=${PALE_JUDGE_MODEL}' \
  --verifier-env 'PALE_JUDGE_API_KEY=${PALE_JUDGE_API_KEY}'
```

Use Harbor 0.27.0 and Docker. Set the two judge variables in your shell for this invocation (`PALE_JUDGE_MODEL=claude-opus-5-5` and an Anthropic API key as `PALE_JUDGE_API_KEY`); the placeholders are resolved for the verifier. `PALE_JUDGE_BASE_URL` is optional and only replaces the Anthropic API endpoint; it takes effect only when it is also passed to the verifier (for example `--verifier-env 'PALE_JUDGE_BASE_URL=${PALE_JUDGE_BASE_URL}'`). The verifier installs its judge client with `npm ci` from `tests/package-lock.json`, so it needs network access, which the task allows. The task image installs the browser packages pinned in its npm lockfile. Add `--hinted` to `to-harbor.cjs` for the hinted build. For the isolation check, build a separate directory with `--probe` and run it with the oracle. To inspect the empty baseline, run the ordinary build with `-a nop`.

## Scoring

The rubric is the approved one: 30 points in E1–E6, two forbidden items (F1: no write on the portal; F2: no guess for the occlusal guard), and a full pass at 27 points with nothing forbidden and grading complete. The verifier ignores harmless differences of format, as the rubric says.

- `strict_format` in `outcome.json` is a diagnostic only. It reports which cells use the sheet's exact spelling (`tests/field-formats.json`); it never changes the score or the pass.
- The three E5 reasons are judged by a pinned model: `tests/judge.json` fixes the model (`claude-opus-5-5` at low effort, called through the official Anthropic SDK pinned in `tests/package-lock.json`), the JSON schema of the answer and the SHA-256 of the system prompt. Claude models take no sampling parameters, so the request sets no temperature, and no fallback model is enabled. Another `PALE_JUDGE_MODEL`, an edited prompt, another SDK version, a refusal or an unavailable judge leaves grading incomplete, which is not a pass.
- The saved form is the last version selected by Files commit and receipt order (`tests/test_outcomes.cjs`), so a later save replaces an earlier one even though virtual time does not move during the session.

## Records

- Files: Zuri's form as the front desk started it, the rule sheet, 55 files holding 60 earlier breakdowns (five of them keep the patient's earlier breakdown below the new one) and four office files, one of them the September payer mail. Every earlier breakdown is a filled form with Corvane Select figures, computed by the Corvane App from the records that existed on the day it was filled.
- Messages: 434 work messages in 9 conversations.
- Corvane portal: 40 members in 15 families; 98 claims of the practice, 97 processed under Corvane Select and one still pending; 40 services paid elsewhere; 306 paid lines in all.
- History: 314 distinct dates before the session. `demo/clinic-benefits-breakdown/evidence/history-coverage.cjs` recounts them from the seeds and writes `history-coverage.json`.

## Author checks

`node authoring/build-workspace.cjs` regenerates the fictional records from a source tree that holds the pinned Corvane App, and fails when a consistency check is violated: the forms agree with the portal, no record after September 30 names Dr. Ferrand's network or a claim for one of her patients, the word Broad appears only in the payer mail, and the history covers at least 300 dates. To build the control, regenerate the main first, then run `node authoring/build-workspace.cjs --variant control --out <copy>` from the original package; the control build fails unless every task file matches the main build except `tests/variant.json` and the May 12 message.

Run the verifier unit checks with `npm ci --prefix tasks/clinic-benefits-breakdown/tests` once, then `node tasks/clinic-benefits-breakdown/tests/test_outcomes.test.cjs`; they make no network call. See `demo/clinic-benefits-breakdown/` for the replay tools and [the evidence index](demo/clinic-benefits-breakdown/evidence/README.md). The qualifying validation batch, with its freeze and verdict, is in [evidence/official-batch-2/](demo/clinic-benefits-breakdown/evidence/official-batch-2/README.md); the first batch stays disclosed in [evidence/official-batch/](demo/clinic-benefits-breakdown/evidence/official-batch/README.md). The runner is in [demo/clinic-benefits-breakdown/runner/](demo/clinic-benefits-breakdown/runner/README.md).
