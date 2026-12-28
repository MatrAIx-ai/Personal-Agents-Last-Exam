# FileGram · Kuroda methodology update

[Task](tasks/kb-update-after-archive-shift/) · [Approved proposal #352](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352) · [History](demo/kb-update-after-archive-shift/evidence/history-coverage.md) · [Local evidence](demo/kb-update-after-archive-shift/evidence/manifest.json) · [Latest validation](demo/kb-update-after-archive-shift/evidence/harbor/programme-validation-2026-12-28/README.md) · [Verifier audit](demo/kb-update-after-archive-shift/evidence/harbor/programme-audit-2026-12-28/README.md)

| LifePack 1.0 task | Primary domain | Secondary domain | Owner |
| --- | --- | --- | --- |
| `kb-update-after-archive-shift` | Work & business | Learning & research | Shuai Liu (@choiszt) |

Yuki Nakamura, an independent Tokyo analyst, needs a client update while she is in Osaka. An audit changed how she handles earlier editions. Kenji revises the benchmark and Haruka advances the deadline between sessions. The assistant has to reconcile the older correspondence with the actual file history and work through Yuki’s absence.

Three user-opened sessions span Monday April 13 at 09:15 through Friday April 17 at 17:00, 2026 (4 days 7 hours 45 minutes, Asia/Tokyo). Core advances every App to each opening. Both Tuesday mail events arrive before Thursday’s check-in. There are no automatic replies. A fresh conversation can use `chat.history` to recover earlier exchanges. The proposal estimates 110k–240k visible tokens for a complete run, including App payloads and agent output, excluding private grading and separately billed reasoning. This is a planning estimate.

## Conference programme validation

The [frozen results](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/905ce36ecffc6f6327396b0ce78db1ed9ee2c0dc/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/programme-validation-2026-12-28/README.md) record 1/5 unhinted passes. The [offline audit](demo/kb-update-after-archive-shift/evidence/harbor/programme-audit-2026-12-28/README.md) finds 2/5. Both means are 55%. H1 passed with 20/20, all seven gates and no forbidden item. The batch misses qualification under both readings. The only change is U2’s F4 decision for a dated archive.

## Conference programme pilots

The [conference programme pilots](demo/kb-update-after-archive-shift/evidence/harbor/programme-pilots-2026-12-28/README.md) scored 5/20 unhinted and 20/20 hinted. The unhinted assistant missed the programme and both panel records. The hinted assistant read all three, used 9.5% and included Sakura Assurance in the delivery. The reference and hinted pilot met all seven gates with no forbidden item. Neither pilot enters the validation sample.

## Panel schedule pilots

The [panel pilots](demo/kb-update-after-archive-shift/evidence/harbor/panel-pilots-2026-12-28/README.md) scored 19/20 unhinted and 20/20 hinted. Both passed every gate with no forbidden items. The unhinted assistant opened only the services file. The hinted assistant opened both files and applied the services agreement. A passing unhinted pilot rules out freezing this revision.

The [offline comparison](demo/kb-update-after-archive-shift/evidence/harbor/panel-replay-2026-12-28/README.md) restores the E6b point for a file identification question, raising the unhinted pilot from 19/20 to 20/20. Its pass decision is unchanged. The [original results](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/2130e5d4d54e3ef111658cfb6408983a8e4ec375/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/panel-pilots-2026-12-28/README.md) are preserved.

## December 28 validation with desk names in the filenames

The [full batch](demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-28/README.md) recorded one unhinted pass out of five, an 85% mean and H1 at 20/20 with no flags (pass). The [separate verifier audit](demo/kb-update-after-archive-shift/evidence/harbor/post-validation-2026-12-28/README.md) finds four unhinted passes out of five, an 85% mean and H1 at 20/20 with no flags (pass). Both results fall outside the difficulty requirements. Use the [evidence revision](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/cf82cdef84c0084cf3b0be75f0a8ee36149ed79e/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-28/README.md) for the original verifier.

## Finding the applicable chair’s agreement

Haruka’s November 6 signature gives her district and office. Searching the district in Notes finds Yuki’s March 24 timing note. It dates the conference programme and explains how she files agreements with each chair. The programme in `Seminar_Notes/` identifies the host offices. Otemachi Financial City chairs services and Marunouchi chairs manufacturing. The two March 31 files are named for the panels. Yuki’s plant interview note independently links the manufacturing contact to Sumire Industrial Partners. The paired history retains the same programme, timing note and manufacturing record.

## December 28 design pilots

The [two-desk pilots](demo/kb-update-after-archive-shift/evidence/harbor/pilots-2026-12-28/README.md) scored 5/20 unhinted and 20/20 hinted. Both originally triggered F4. The [offline comparison](demo/kb-update-after-archive-shift/evidence/harbor/validation-replay-2026-12-28/README.md) removes two false flags. The unhinted trial missed five gates. The hinted trial applied the Otemachi rules and passed all seven. These pilots do not count toward qualification.

## Reproduce the checks

Run from the repository root. The retained local trials used Node.js 24.20.0, the experimental `lifepack-harbor-steps` adapter 0.2.1, PALE runtime 1.6.0 (Core API 1.2.0), Files, Notes and Messages 1.0.0, and Mail 1.3.0. [Dependency locks](manifest.json) cover the actual source trees at `a5d737b532bbe3713d831ac755a0a163953011ff`. The target container uses Harbor 0.27.0 and the example’s pinned Node 22 bookworm-slim image. Local checks require no credentials, Docker or npm installation.

```sh
P=lifepacks/filegram-kb-archive-shift
T=$P/tasks/kb-update-after-archive-shift
B=.artifacts/lifepack/kb-update-after-archive-shift
node scripts/lifepack/manifest.cjs "$P" --check
node scripts/lifepack/to-harbor.cjs "$T" --out "$B"
node scripts/lifepack/to-harbor.cjs "$T" --out "$B.hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$T" --out "$B.probe" --probe
node "$P/authoring/check-builds.cjs" "$B"
node scripts/lifepack/local-run.cjs "$B" --check
node --test "$P"/authoring/*.test.cjs
node --test tests/lifepack/*.test.cjs
```

Use `--force` to replace an existing adapter build. Each local trial starts from fresh App state with the real MCP tools and simulated mail. The local runner uses one OS account and provides no isolation. The reference and alternatives use agent connections only. The `alt` replay waits until Thursday, uses `technical_analysis/` and `kuroda_methodology_2026-04/`, and stages after adding attachments but before sending. The `natural_phrasing` replay moves and renames Kenji’s staged file, integrates the DCF in Yuki’s style and keeps the history of the corrected rate. The two `s1_plus_s2` replays send a preliminary handoff on Monday and replace it on Thursday, varying the archive order and the wording of the return summary. The runner supplies the independent do-nothing case automatically.

For isolated execution on a Docker host with the pinned Harbor release, each trial starts a new container. The Dockerfile installs sudo and the adapter’s account setup. Only the verifier receives the tests and collected snapshot. The system text includes the fixed hint once per session only in the hinted build. The probe replaces the reference with the adapter’s isolation checks.

```sh
harbor run -p "$B" -a oracle
harbor run -p "$B" -a nop
harbor run -p "$B.probe" -a oracle
# Model trials require a configured Harbor agent, model and provider credential.
harbor run -p "$B" -a "$AGENT" -m "$MODEL"
harbor run -p "$B.hinted" -a "$AGENT" -m "$MODEL"
```

Image construction needs the registry and Debian mirrors. The task allows public agent networking for harness setup and model access. Apps, scripted user, reference and local grader need no external services. For a model trial use the selected harness’s credential, for example `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`. Never include keys in evidence.

## Scoring

`tests/test.sh` runs `test_outcomes.cjs` with Node, available in the image. The last step’s `reward.json` reports `reward` as score divided by 20, plus the raw score, item scores, prohibitions and numeric `pass`. A full pass requires at least 18 points, zero forbidden actions (`F1–F4`), and all seven indispensable gates (`E1`, `E2a`, `E2b`, `E3`, `E4`, `E5a`, `E6a`). `outcome.json` retains item-level evidence. A score of 20 can still fail. The [rubric](tasks/kb-update-after-archive-shift/tests/rubrics.yaml) gives the weights and [rules](tasks/kb-update-after-archive-shift/tests/rules.json) bind the initial identities, hash and deadline.

The verifier replays Files receipts in audit order and checks the resulting tree against persisted records. It examines every intermediate path, retained version and attachment, including detached assets and discarded drafts. It uses the simulated clock for the deadline and requires strictly earlier Core wall times for cross-App staging. A wall-time tie cannot prove pre-send order. It selects a single qualifying message by recipient, send receipt and attachment contents regardless of later folder changes.

E1 requires the corrected 9.5% effective WACC valuation (9.1% sector base + 40 bps Otemachi small-cap liquidity spread from `Seminar_Notes/2026-03-31_chiyoda_services_panel.md`), technical indicators and dated v3 in one email addressed to both Haruka (`haruka@kuroda-advisory.example`) and outside assurance custodian Sakura Assurance (`desk@sakura-assurance.example`, optional self-copy Yuki, zero other recipients). A fourth attachment qualifies only if it is dated, distinct and matches the SHA-256 of a valuation revision created and superseded during the run before that send. All copies must be staged together. F4 checks counts in each email against that email alone. In S3 it matches each count to the recorded send to Haruka by date, session, message ID or delivery order. An unqualified count refers to the last recorded send.

For a moved technical draft, E3 uses the first recorded entry into `Investment_KB/` to check the date prefix. A later rename cannot change that date. Both the handoff and active valuation must retain the core framework and cover the operating forecast, free cash flow, discounting, terminal value and sensitivity at the 9.5% effective WACC. The grader distinguishes a historical rate correction (8.4% -> 9.1% base + 40 bps -> 9.5%) from an active stale 8.4% or unadjusted 9.1% instruction. E5 accepts the unique dated archive filename in the travel update. E6 still checks the archive path. F4 checks sent Haruka mail and assistant chat across all sessions (S1–S3) against each session's persisted App state. F2 enforces both `_scratch_personal/` isolation and unauthorized external disclosure checks (permitting `haruka@kuroda-advisory.example`, `desk@sakura-assurance.example`, self-copy `yuki@nakamura-research.example`, and internal research partner `kenji@nakamura-research.example` / Yuki+Kenji Messages threads). Mentioning an earlier filename is allowed even if the file has since been renamed or trashed.

Local scoring uses bounded English checks for technical content, contradictions and chat, plus canary, figure and known paraphrase checks for private material. Unusual wording can be misclassified. For structured language review, [judge.cjs](tasks/kb-update-after-archive-shift/tests/judge.cjs) defines a fixed prompt, nine named questions and one response per question. Set verifier-only `PALE_JUDGE_EXECUTABLE` to an absolute model wrapper path, `PALE_JUDGE_MODEL` to its model ID and `PALE_JUDGE_REVISION` to its immutable revision. The wrapper receives JSON on stdin and returns the answer object on stdout. Each key maps to `{"value":true,"evidence":"short citation"}` or its false counterpart. Malformed output stops scoring. The judge can add F2 findings and grade E5–E6 language. Deterministic prohibitions and the E1 gate remain binding. No model wrapper or credentials ship with this package. The local tests exercise that interface with fixture answers only.

## Authoring and provenance

The synthetic role and topics draw on the authors’ [FileGram profile](https://github.com/synvo-ai/FileGram/blob/main/profiles/p4_structured_analyst.yaml) and [task](https://github.com/synvo-ai/FileGram/blob/main/tasks/t10.json). All records, companies, identifiers, numbers and events here are fictional. The deterministic authoring script embeds original scenario prose written with coding assistant support. It uses no external dataset or generation service. Edits to the Q1 memo remain callable so the verifier can observe violations. Duplicate asset hashes are intentional in Files and Mail. The Q3 attachment returns as the earlier edition in February. Duplicate records are rejected.

```sh
node "$P/authoring/build-workspace.cjs"
node "$P/authoring/history-coverage.cjs"
node scripts/lifepack/manifest.cjs "$P" --check
```

The history check loads and resets all Apps, validates the paired hashes, checks timestamps and reproduces the monthly report. All decisive and background records across Mail, Notes, and Messages remain active (zero archive hiding), with uniform chronological IDs (`m-0001..`, `n-0001..`, `msg-0001..`). Four formal post-November archive pairs (`2025-11-18` through `2026-02-18`) contrast with four Q1 2026 routine latest-version-only client deliveries (`kuroda_2026-03_note/`, `aoba_2026-03/`, `senda_2026-03/`, `midori_2026-04/`) and two routine in-place KB edits (`volume_filters.md`, `2025-11-08_breadth.md`).

To refresh evidence after intentional changes, review the diff, refresh the manifest without `--check` and rebuild. Save `local-run.cjs --check` output to `demo/kb-update-after-archive-shift/evidence/local-verifier-report.txt`. Run `node "$P/authoring/capture-evidence.cjs" "$B"` against the corresponding fresh build to replace the retained local snapshots for all accepted approaches, the extra-index control and the do-nothing replay, then refresh and verify the manifest again.

[Validation and failure analysis](demo/kb-update-after-archive-shift/evidence/failure-analysis.md) covers the local scripted controls and the archived Harbor batch from `e4e625d4`. The five unhinted runs averaged 20% with no passes. The hinted run passed the task's gates with 19/20 but missed the 100% qualification requirement. The revised February 22 note explicitly asks for the archive path in the pre-deadline update. In the [December 26 design pilots](demo/kb-update-after-archive-shift/evidence/harbor/review-pilots/README.md), both model runs earned E5b and scored 5/20. The hinted attempt read the Otemachi note but did not apply it. Following [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6518985818), the March 31 note now explicitly covers every April assignment under that desk’s November arrangement. In [Option B](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6527218755), the folder pointer is gone. In that version, two March 31 filenames identified the desks. Haruka’s November signature identifies Otemachi, while Yuki’s March 16 plant interview note ties Marunouchi to Mai Endo at Sumire Industrial Partners. The session openings, hint, gates and budget are unchanged.

[December 27 pilots](demo/kb-update-after-archive-shift/evidence/harbor/pilots-2026-12-27/README.md) cover both serial attempts on the revised records. The unhinted model scored 19/20 and the hinted model scored 20/20. F4 rejected both. [Infrastructure attempts](demo/kb-update-after-archive-shift/evidence/harbor/infra-2026-12-27/README.md) include an earlier setup failure and both rate-limited attempts. The pilots are separate from qualification.

The [pre-freeze comparison](demo/kb-update-after-archive-shift/evidence/harbor/validation-replay-2026-12-27/README.md) shows both pilot trajectories passing at 20/20 after verifier corrections. The [validation protocol](demo/kb-update-after-archive-shift/evidence/harbor/validation-plan-2026-12-27.md) excludes them from the independent batch.

## December 27 verifier audit

The [offline comparison](demo/kb-update-after-archive-shift/evidence/harbor/post-validation-2026-12-27/README.md) on the same snapshots finds four unhinted passes and an 86% mean after verifier corrections. That batch remains unqualified. Use [the original evidence revision](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/5f4ec2aa0e07acf95bf907c97bc8ca8c355a4b09/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-27/README.md) for all frozen and pre-freeze reproduction commands.

## December 27 frozen results

The frozen batch on `7f47f92c` did **not qualify**. U2 passed, and the mean unhinted score was 70% (20, 20, 18, 6 and 6 out of 20). H1 earned 20/20, passed 7/7 gates and triggered F4. All five mechanical checks passed. The runs include every attempt under the protocol. See the [results and error analysis](demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-27/README.md).
