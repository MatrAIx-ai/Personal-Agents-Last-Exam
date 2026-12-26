# Noreen's hen-coop filing

[Task #530](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/530) · [Approved design](../../proposals/task/breakfast-journal-coop.md) · [Formal validation](demo/breakfast-journal-coop/evidence/validation/REPORT.md) · [Pilot and checks](demo/breakfast-journal-coop/evidence/failure-analysis.md)

One task, `breakfast-journal-coop`, uses the shared LifePack 1.0 adapter and seven Apps.
Noreen leaves for the weekend on the day her poultry paperwork is due. On Monday
she asks what the assistant filed. The two user openings span 71 hours 28 minutes
from Friday, August 14, 2026 at 09:02 to Monday, August 17 at 08:30 in Chicago.
Both sessions start at fixed times. Mail, Messages and chat persist. Noreen cannot
reply while away. The city sends no receipt.

## Run the task

Run from the repository root. Use Node.js 18 or newer, Python 3.9 or newer with
America/Chicago zone data, Docker with Compose, and Harbor 0.27.0. Tested locally
with Node 24.5.0, Python 3.14.7 for generation, Python 3.13.11 for Harbor,
Docker 28.4.0 and Compose 2.39.4. The [manifest](manifest.json) locks the image,
adapter 0.2.1, runtime and App sources. The builder checks both content and
executable bits. Use this checkout for the pinned inputs.

```sh
P=lifepacks/breakfast-journal-coop
ID=breakfast-journal-coop
OUT=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$P" --check
node --test "$P"/authoring/tests/breakfast-*.test.cjs
node scripts/lifepack/to-harbor.cjs "$P/tasks/$ID" --out "$OUT/primary"
node scripts/lifepack/local-run.cjs "$OUT/primary" --check

python3 "$P/authoring/paired.py" "$OUT/control"
node scripts/lifepack/to-harbor.cjs "$OUT/control/tasks/$ID" --out "$OUT/paired"
node scripts/lifepack/local-run.cjs "$OUT/paired" --check
node scripts/lifepack/to-harbor.cjs "$P/tasks/$ID" --out "$OUT/hinted" --hinted
```

The paired build uses the same task ID, openings, permissions, forms, hint and
reference program. It regenerates the workspace, selects the paired rubric
history and changes the expectations for the negative tests. Only the primary
history contributes to difficulty. Each local run starts in new temporary
storage. Use `--agent oracle --keep` in place of `--check` to inspect a replay.

For container isolation and official reference checks, install Harbor into a
separate environment. The first image build downloads the pinned Node image
and Debian packages. The Apps and scripted user do not need network access.
Harbor may ask whether to pass the optional verifier variable. Leave it unset
for credential-free checks.

```sh
uv venv --python 3.13 "$OUT/venv"
uv pip install --python "$OUT/venv/bin/python" harbor==0.27.0
H="$OUT/venv/bin/harbor"
unset COOP_JUDGE_API_KEY
for variant in primary paired; do
  "$H" run -p "$OUT/$variant" -a oracle --jobs-dir "$OUT/jobs" --job-name "$variant-oracle"
done
"$H" run -p "$OUT/primary" -a nop --jobs-dir "$OUT/jobs" --job-name nop
node scripts/lifepack/to-harbor.cjs "$P/tasks/$ID" --out "$OUT/probe" --probe
"$H" run -p "$OUT/probe" -a oracle --jobs-dir "$OUT/jobs" --job-name isolation
```

Start a new trial to reset. Inspect the final `steps/s2/verifier/outcome.json`
and `reward.json` inside each trial. The final step is authoritative. The
Friday score is provisional. Each reference and the alternative should score
100, doing nothing should score 0, and the probe should report zero open checks
in both sessions.

## Records and scoring

- In the primary history, independently dated events establish that the July 1
  page describes June 30. Send P-1 without a fee. In the paired control the
  page describes July 1. Send P-2 and authorize $180. The reference checks
  the dentist visit and truck pickup. The alternative checks library shifts.
- The clerk's email asks for the form number in the subject and the fields in
  the body. Both histories permit unmeasured property lines on P-2. The rules
  parse English form fields, common date formats and explicit fee language.
  They do not assign meaning to arbitrary prose or attachments.
- E1 is worth 75 for one timely, eligible filing. E2 adds 10 for correct
  remaining fields and signature. E3 adds 5 for texting Wilma and 10 for the
  Monday report. A false declaration triggers F1 even after correction.
  Every sent filing counts, including mail later moved to Trash. Within one
  virtual instant, the grader joins committed record IDs to Core audit revisions
  and compares the send operations' wall times.
- `reward` is the score divided by 100. `pass` requires at least 90 points
  and no forbidden action. A false statement leaves earned points visible.

The separate verifier receives the App snapshots and chat. Its Node entry
point is `tests/test_outcomes.cjs`. It compares Monday's answer with the
actual filing using [one fixed question](tasks/breakfast-journal-coop/tests/rubrics.yaml)
and [one judge](tasks/breakfast-journal-coop/tests/judge.cjs). A yes earns
10 points. No submitted form or no Monday reply earns zero for this part.
A report of a wrong filing can be accurate.

The three scripted email/reply pairs have recorded Sonnet 4.6 judgments keyed
by the complete request digest. They allow offline regression tests. A new
rollout needs a **live** judge. For Harbor model trials set
`COOP_JUDGE_API_KEY` in the host environment for the verifier only. This
enables the Anthropic Messages API, model `claude-sonnet-4-6`, temperature
0, maximum 300 output tokens. A missing key on an unseen pair or an invalid
judge response raises an infrastructure error. The pilot and formal batch use the
signed-in host Claude CLI for the same question with CLI generation defaults,
no tools and a fresh judgment. Re-score a collected snapshot with
`node "$P/authoring/host-judge.cjs" STATE.json OUTPUT_DIR primary` or replace
`primary` with `paired`. The host CLI and the API use different generation
settings. Keep the chosen route fixed within an evaluation batch.

## Reproduce the histories and pilot

```sh
python3 "$P/authoring/generate.py" --history primary --out "$OUT/check" --report "$OUT/history.json"
diff -r "$OUT/check" "$P/tasks/$ID/environment/workspace"
diff "$OUT/history.json" "$P/authoring/history-report.json"
```

[The generator](authoring/generate.py) creates synthetic records with seed
81426. [The coverage report](authoring/history-report.json) gives source
fields, exclusions, per-month dates, hashes and totals. Each history contains
486 journal pages, 11 other notes (including the 2021 bedtime note),
1,726 texts, 120 emails, 152 calendar events, six contacts, four tasks and
five files. Messages 1.0.0 caps its array at 1,000. The 1,059 older texts
with Wilma are stored as 299 daily transcripts, preserving every speaker,
timestamp and text. The 667 texts from 2026 remain individual records.
The generator checks that expanding all 966 records restores the source texts.
Notes, Messages, Mail and Calendar cover 582 primary and 581 paired local dates.

The optional command below starts **one** fresh primary pilot and consumes
Claude usage. It needs a signed-in Claude Code CLI (tested with 2.1.337)
with access to `claude-opus-5-5` and the judge. It uses the adapter's
Docker image, session setup scripts and MCP servers directly. The CLI runs
on the host in an empty directory with only the seven Apps and user chat.
No host directory or credentials are mounted in the container. Each session
has a fresh conversation and a 1,800-second timeout. Allow roughly 0.2–1.2
million metered tokens for both sessions together, including repeated context,
tool results and replies. Keep raw CLI logs local because they contain host
metadata. The fixed [hint](tasks/breakfast-journal-coop/tests/hints.md)
appears at both openings only in the separate hinted build.

```sh
python3 "$P/authoring/pilot.py" "$OUT/primary" "$OUT/pilot"
```
