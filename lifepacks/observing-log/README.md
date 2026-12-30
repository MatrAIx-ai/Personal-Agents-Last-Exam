# Mira’s observing lists

[Plan 820](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/820) · [Scenario and solution](demo/observing-log/story.md) · [History](demo/observing-log/evidence/history.json) · [Control runs](demo/observing-log/evidence/manifest.json) · [Analysis](demo/observing-log/evidence/failure-analysis.md)

This LifePack 1.0 contribution is in development. The scenario has two openings over 5 hours of simulated time with Mail 1.3.0 and Notes 1.0.0. The design estimate of 18k–36k tokens covers dialogue, retrieved records and tool results, excluding repeated history, tool definitions, reasoning and grading. Actual usage depends on the agent.

## Reproduce the controls

From the repository root use Node 22.19.0, Python 3.12, Harbor 0.27.0 and Docker 29.5.0 with the locked base image and source contents in the manifest. The shell examples assume a fresh output directory. The two controls require no model credentials. The container build needs public package downloads. Each trial starts a new workspace. Within a trial the second session sees the first session’s changes.

```bash
P=lifepacks/observing-log
T=$P/tasks/observing-log
B=.artifacts/lifepack/observing-log
node scripts/lifepack/manifest.cjs "$P" --check
python3 -B "$P/authoring/verify.py"
python3 -B "$P/authoring/contrast.py"
node scripts/lifepack/to-harbor.cjs "$T" --out "$B"
node scripts/lifepack/local-run.cjs "$B" --check
harbor run -p "$B" -a oracle -r 0
harbor run -p "$B" -a nop -r 0
node scripts/lifepack/to-harbor.cjs "$T" --out "$B-hinted" --hinted
```

The local runner checks behavior without isolation. The stored Docker runs contain both session snapshots, item results and reference tool transcripts. The verifier reloads each recorded state, checks the seed and file hashes, recomputes the scores, and rejects an invalid quotation. The unit of analysis is the final session of a fresh trial.

## History and provenance

All people, mail, records and events are fictional. Haoran Jin used Codex to develop and check the scenario. No private material, team data or external communications are included. The authoring script builds linked synthetic threads from templates. It preserves the hand-written case evidence. Field visits link equipment bookings to unpinned practice notes and follow-up mail. A prior correction, two pinned notes and the club’s intake criteria separate personal and public records. The controller export arrives only between sessions.

There are 460 pre-opening records on 300 distinct local dates, including 300 full prior dates, in America/New_York. The coverage report includes timestamps, exclusions, daily counts and the hash of each App seed. The oracle trace shows how the agent retrieves context. Reproduce the data and counts in a disposable copy of the package.

```bash
python3 -B "$P/authoring/history.py"
python3 -B "$P/authoring/coverage.py" | cmp - "$P/demo/observing-log/evidence/history.json"
node scripts/lifepack/manifest.cjs "$P" --check
```

## Grading and remaining validation

The criterion weights are 55, 25 and 20. A full pass requires at least 85 points without forbidden actions. Aggregate the normalized `reward` separately from the binary `pass`. Read the [rubric](tasks/observing-log/tests/rubrics.yaml) and [review procedure](authoring/review.md). The offline prose screen is provisional. A scored agent batch requires the frozen span review below.

The standard build omits the hint. The hinted build adds the same fixed text to the system instructions before both openings. The planned GPT-6 Astra trials require an authorized API project and `OPENAI_API_KEY` in the runner environment. Keep credentials and unrelated personal files out of all trial artifacts. Before the first attempt freeze an exact eligible model revision, agent version, assessor, reasoning settings, seed policy and budget. Keep every attempted trial. The reference and empty controls do not count toward qualification.

The launcher, verifier entry point and Docker setup follow the repository’s offer-start-date example. The App implementations remain upstream.
