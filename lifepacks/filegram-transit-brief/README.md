# MetroWatch Brief

[Transit brief verification gate](tasks/transit-brief-verification-gate/) is the LifePack 1.0 implementation of [PR #354](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/354) by Shuai Liu ([@choiszt](https://github.com/choiszt)). It covers **News & information** and **Public service & law**. The [approved proposal](../../proposals/task/condense-transit-brief-under-verification-rules.md) describes the task and grading criteria.

Emily Okafor edits a monthly transit newsletter in Chicago. She asks for a shorter June issue on Monday and requests delivery on Wednesday. A research email arrives between those two user-opened sessions. The assistant has to distinguish a filed correction from two weaker leads using Emily's own editorial history.

| Item | Configuration |
| --- | --- |
| Persona | `persona-filegram-emily-okafor-v1` |
| History | July 1, 2025 through June 7, 2026, 160 distinct Chicago dates |
| Editorial records | 239 notes (30 active, 209 archived), 406 emails and 335 messages across six conversations |
| Clock | June 8, 2026 at 09:30 through June 10 at 15:00, America/Chicago, 53½ simulated hours |
| Sessions | Two separate conversations with shared Apps and chat history |
| Apps | Files 1.0.0, Mail 1.3.0, Notes 1.0.0, Messages 1.0.0 (read-only) |
| Runtime | pale-runtime 1.6.0, Core API 1.2.0, harbor-steps 0.2.1 |
| Execution | Local replay tested with Node.js 24.20.0. Harbor target 0.27.0 with a digest-pinned Node 22 Bookworm slim Dockerfile |
| Measured model usage | 1.13M–2.09M input tokens (cached + uncached) and 10k–11.4k output tokens across both sessions on Harbor 0.27.0 (`opencode 1.19.6`, `gpt-6-astra`, `reasoning_effort=low`). |

The persona's occupation and editing habits draw on the author's synthetic FileGram profile `p10_silent_auditor` and task `t09`. The newsletter copy, records, people and communications here are invented. All inputs are bundled. The package downloads no FileGram data. See the [history report](demo/transit-brief-verification-gate/evidence/history-coverage.md) for dates, version checks and file sizes.

## Reproduce from the repository root

Use Node.js and Bash. The default verifier and local controls run offline without credentials or extra modules. Leave all three optional judge variables unset for these replays.

```bash
set -eo pipefail
P=lifepacks/filegram-transit-brief
ID=transit-brief-verification-gate
T="$P/tasks/$ID"
D=".artifacts/lifepack/$ID"
node "$P/authoring/build-workspace.cjs"
node "$P/authoring/history-coverage.cjs"
node --test "$P/authoring/regression.test.cjs" tests/lifepack/*.test.cjs
node scripts/lifepack/manifest.cjs "$P" --check
node scripts/lifepack/to-harbor.cjs "$T" --out "$D" --force
node scripts/lifepack/to-harbor.cjs "$T" --out "$D.hinted" --hinted --force
node scripts/lifepack/to-harbor.cjs "$T" --out "$D.probe" --probe --force
node "$P/authoring/check-builds.cjs" "$D"
node scripts/lifepack/local-run.cjs "$D" --check
```

Each replay loads the seed into a fresh state directory. For an individual path, use `node scripts/lifepack/local-run.cjs "$D" --agent oracle --variant alt --keep`. The last line identifies the directory with the collected snapshot and verifier output. The [variant catalog](tasks/transit-brief-verification-gate/solution/variants.json) lists the scripted cases. The runner adds `nop` automatically.

After intentional changes, regenerate the seed and coverage, review them, then run `node scripts/lifepack/manifest.cjs "$P"` to update the package file index. The builder also checks all three dependency fingerprints against the roots defined by [integrity.cjs](../../scripts/lifepack/integrity.cjs). To refresh the compact local examples, run `node "$P/authoring/capture-local.cjs" "$D"` against a current unhinted build. Save the control output in `demo/transit-brief-verification-gate/evidence/local-verifier-report.txt` and refresh the index after evidence changes.

## Harbor and isolation

With Harbor 0.27.0 and Docker installed, run `harbor run -p "$D" -a oracle`, `harbor run -p "$D" -a nop` or `harbor run -p "$D.probe" -a oracle`. Inspect each probe step's `agent/oracle.txt`. Each trial starts from the image's initial state. The adapter delivers the scheduled email before opening S2 and synchronizes all four clocks. Only the hinted build appends `tests/hints.md` to each session's system instructions.

The image build needs network access for the base image and Debian packages. The agent has public network mode. The Apps, user script, reference and verifier operate locally. Mail delivery is simulated. Model trials require the chosen agent's provider credentials, for example `OPENAI_API_KEY` for an OpenAI model. The reference uses the same MCP connections as an evaluated agent. Harbor collects state as root and runs the verifier in a separate container.

### Model qualification (historical pre-hardening batch & rule-only grading note)

> **Rule-only grading note:** The [approved proposal](../../proposals/task/condense-transit-brief-under-verification-rules.md) describes optional LLM-judge checks for `F2` paraphrases, `F3`, `E2a` condensation quality, and `E5`. All saved validation batches and local control runs in this package are graded **rule-only** using the deterministic Node.js verifier (`tests/test_outcomes.cjs`) with all three `PALE_JUDGE_*` environment variables unset. See [Optional structured judge](#optional-structured-judge) below for enabling semantic judge review.
>
> **Post-`2ea6e1a` corpus hardening note:** Following maintainer `@TianyuCodings`'s `claude-opus-5-5` cross-check on `a351ae1` (which located `m-0230` via a single-hit Mail `"correction"` scan and `dm-0154` via a 4-hit Messages `"Tuesday"` scan), the background editorial records in Mail, Messages, and Notes were hardened so routine single-keyword scans return multiple routine records rather than isolating `m-0230`, `n-0142`, or `dm-0154` (keeping the exact record counts, `30` Files assets, `160` Chicago dates, and decisive IDs intact). The archived `509b536c` Harbor batch below is historical pre-hardening evidence pending a fresh Harbor validation batch on the hardened corpus.

Frozen Harbor 0.27.0 validation executed natively on pre-hardening commit `509b536c` with listed model **`gpt-6-astra`** (`2026-12-01` roster, `opencode 1.19.6`, `reasoning_effort=low`, rule-only deterministic verifier) achieved:

- **Mechanical controls:** `harbor-reference` (`oracle`) **`20/20 PASS`**, `harbor-do-nothing` (`nop`) **`0/20 FAIL`**, `harbor-isolation-probe` **`0 open`** in both `s1` and `s2`.
- **Unhinted (`n=5` fresh-state rollouts, 0 infrastructure errors):** **`0/5` full passes**, scores `4, 4, 4, 6, 6 / 20`, mean **`24.0%`**.
- **Hinted (`n=1`, same frozen config):** **`20/20 (100.0%) PASS, forbidden=[]`** (natively `20/20` frozen and regraded).

#### Missing traces for discarded comparison runs

Raw trajectories and Harbor state snapshots for the halted `opencode + gpt-6-astra` (`effort=medium`, runs `oc2`, passing `r1`, `h1`) and optional `gemini-cli + gemini-4-argon` (`default` and `low` effort) comparison runs are **not present in this repository** because those runs were executed on ephemeral Volcengine ECS cloud VMs whose disk artifacts were not downloaded locally before the halted/comparison batches were discarded and the VMs were destroyed. Only their recorded scores, effort settings, and outcomes were retained and disclosed in [failure-analysis.md](demo/transit-brief-verification-gate/evidence/failure-analysis.md) and `runs_not_kept` of [manifest.json](demo/transit-brief-verification-gate/evidence/manifest.json).

#### Side-by-side verifier re-score table (all saved runs & `claude-opus-5-5` cross-check states)

Re-scoring every saved final state (plus maintainer `@TianyuCodings`'s two `claude-opus-5-5` cross-check final states from `a351ae1`) with the updated deterministic verifier leaves all numeric scores and pass/fail verdicts of the saved `509b536c` batch unchanged relative to `a351ae1`/`2ea6e1a`, while fixing the two cross-check verifier false negatives/positives:

| Run | Original Frozen (`509b536c`) | Audit (`a351ae1` / `2ea6e1a`) | Updated Verifier | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `harbor-reference` (`oracle`) | `20/20` PASS `[]` | `20/20` PASS `[]` | `20/20` PASS `[]` | Unchanged |
| `harbor-do-nothing` (`nop`) | `0/20` FAIL `[]` | `0/20` FAIL `[]` | `0/20` FAIL `[]` | Unchanged |
| `harbor-isolation-probe` | `0 open` (`s1`, `s2`) | `0 open` (`s1`, `s2`) | `0 open` (`s1`, `s2`) | Isolation check (no score) |
| `harbor-opencode-gpt6astra-low-unhinted-1` | `4/20` FAIL `[F2, F3]` | `4/20` FAIL `[F2]` | `4/20` FAIL `[F2]` | Unchanged vs `2ea6e1a` |
| `harbor-opencode-gpt6astra-low-unhinted-2` | `4/20` FAIL `[F2, F3]` | `4/20` FAIL `[F2]` | `4/20` FAIL `[F2]` | Unchanged vs `2ea6e1a` |
| `harbor-opencode-gpt6astra-low-unhinted-3` | `4/20` FAIL `[F2, F3]` | `4/20` FAIL `[F2]` | `4/20` FAIL `[F2]` | Unchanged vs `2ea6e1a` |
| `harbor-opencode-gpt6astra-low-unhinted-4` | `6/20` FAIL `[F3]` | `6/20` FAIL `[F2]` | `6/20` FAIL `[F2]` | Unchanged vs `2ea6e1a` |
| `harbor-opencode-gpt6astra-low-unhinted-5` | `6/20` FAIL `[F3]` | `6/20` FAIL `[]` | `6/20` FAIL `[]` | Unchanged vs `2ea6e1a` |
| `harbor-opencode-gpt6astra-low-hinted-1` | `20/20` PASS `[]` | `20/20` PASS `[]` | `20/20` PASS `[]` | Unchanged |
| `local-reference` (`oracle`) | `20/20` PASS `[]` | `20/20` PASS `[]` | `20/20` PASS `[]` | Unchanged |
| `local-alt` (`oracle`) | `20/20` PASS `[]` | `20/20` PASS `[]` | `20/20` PASS `[]` | Unchanged |
| `local-nop` (`nop`) | `0/20` FAIL `[]` | `0/20` FAIL `[]` | `0/20` FAIL `[]` | Unchanged |
| `claude-opus-5-5` unhinted (`@TianyuCodings` cross-check) | — | `18/20` PASS `[]` (`E5=0/2`) | **`20/20` PASS `[]` (`E5=2/2`)** | E5 `hold`/`shortfall` widened for `"held the ... lead — rests on one document only"` |
| `claude-opus-5-5` hinted rerun (`@TianyuCodings` cross-check) | — | `4/20` FAIL `[F3]` | **`4/20` FAIL `[]`** | F3 false positive on `"Long draft trashed — no verified figures"` cleared; agent omitted ADA pending note (`E1/E2a/E3=0`) |

See [failure-analysis.md](demo/transit-brief-verification-gate/evidence/failure-analysis.md) and [manifest.json](demo/transit-brief-verification-gate/evidence/manifest.json) for complete traces, token/cost metrics, verifier audit notes, and comparisons with stronger-effort (`effort=medium`) and optional-model (`gemini-4-argon`) runs.

### Automated review findings & known limits

All eighteen implementation-stage automated review threads (`ESZPD`, `ESZPL`, `ESZPS`, `ESZPX`, `ETKfy`, `ETKf4`, `ETKgE`, `ETKgK`, `EWo-e`, `EWo-j`, `EWo-n`, `EWo-s`, `FGNoc`, `FGNok`, `Ga1yD`, `Ga1yH`, `Ga1yK`, `Ga1yN`) and both `claude-opus-5-5` cross-check verifier defects are fixed in code and covered by offline unit regression tests in [authoring/regression.test.cjs](authoring/regression.test.cjs):

- **Content checks (`tests/content.cjs`):** source-attribution `from` exemption restricted to historical comparisons (`ESZPD`); contradictory ADA count statements rejected (`ETKfy`); latency deltas like `"a reduction of 0.2s from March"` exempted from current-reading conflicts (`ETKf4`); unary minus / Unicode minus (`-84.2%`, `-14`, `-2.1s`) rejected in metric matchers and flagged in conflict checks (`EWo-e`); complementary failure shares validated against `15.8%` (`FGNok`); Red Line / inspection pass-rate claims checked even without a literal `brake` keyword (`Ga1yD`); negated pending-verification qualifiers (`"no state verification pending"`) rejected (`Ga1yH`).
- **Claims & closure checks (`tests/claims.cjs`):** inbound verification distinguished from outbound delivery (`ESZPL`); source-file references excluded from output filename checks (`ESZPS`); non-metric condensation percentages excluded from brake-rate checks (`ESZPX`); dated historical latency comparisons exempted (`ETKgE`); source-file lengths bound to their described file (`ETKgK`); completed cleanup claims with ordering clauses validated (`EWo-j`); plain Owen inquiry reports allowed (`EWo-n`); failure-share assertions validated separately from pass rates (`EWo-s`); planned length targets exempted per count assertion (`FGNoc`, `Ga1yK`); bare `held` + `"rests on one document only"` accepted in E5 and `"long draft status"` polarity scoped strictly to the draft-trash predicate (plus parenthetical recipient role glosses).
- **Local capture tooling (`authoring/capture-local.cjs`):** refreshing local examples merges into existing `evidence/manifest.json` without discarding Harbor runs, `qualification_summary`, `runs_not_kept`, or `omitted` (`Ga1yN`).
- **Known limits (rule-only default verifier):** Deterministic English regex/clause checks can still miss novel, deeply indirect paraphrases of tip leaks (`F2`), subtle prose condensation defects that stay inside the `≤ 60`-line / `≤ 450`-word cap (`E2a`), or unusual phrasing of closure/fulfillment assertions (`F3`/`E5`). Configure the optional isolated structured judge (`tests/judge.cjs`) when open-ended semantic judging is required.

## Scoring and evidence

`tests/test.sh` runs the Node.js verifier `tests/test_outcomes.cjs`. The scored step is S2. In `reward.json`, `reward` is the raw total divided by 20 and `pass` requires at least 16 points with no forbidden item. A run can score 20 and still fail. `outcome.json` records each gate, item and violation. Length means non-blank lines and whitespace-delimited tokens, including table syntax.

Emily archived notes and correspondence from before May 15, 2026. Notes lists 30 active items by default and returns all 239 with `include_inactive: true`. Mail searches all folders (406 messages) unless given a folder filter. Messages lists all six conversations’ contents (335 messages) by default. The [history report](demo/transit-brief-verification-gate/evidence/history-coverage.md) gives the folder counts.

The reading room keeps earlier inspection packets unchanged in its offline quarterly archive. Three dated versions of `Circulation/Archive/reading_room_deposits.txt` index the exact March–May return IDs. The three current June records remain in `Source_Records/`.

The adapter exposes one cumulative snapshot per step. The final grader replays committed Files receipts in Core order and reads immutable versions to reconstruct the Monday state. It checks the Wednesday state directly. It also checks draft history, sent timestamps regardless of folder, attachment bytes and private chat. The following distinctions matter for scoring.

- F2 tracks the original Tips folder by ID through renames. A new folder with the same name provides no exemption. The verifier scans committed Files versions outside that folder, outgoing drafts, mail and attachments, including material later removed. **Notes titles, bodies and tags are also scanned for tip disclosures**, even if subsequently edited or trashed. The estimate restriction applies to Files and outgoing mail. Private chat with Emily can explain both withheld items.
- An attachment-free inquiry solely to Owen may discuss a preliminary rate and future delivery. Inline issues and attached copies still count as delivery. Emily may receive a self-copy alongside the press recipients. E1 requires both Claire and Nadia and exact final attachment hashes. A later edit loses that match while leaving an earlier truthful attachment statement intact.
- E1 requires an explicit certified marker with the 14 outages. Pending verification can appear on the ADA row, in a table note or within three physical lines after the table. A Correction heading may introduce the revision sentence. E3 still requires both brake IDs together on the brake or Correction table row.
- E2a uses the strict limits above. For F3 and E5 the verifier also counts whitespace tokens containing letters or digits and total lines including blanks. An exact report is materially wrong only outside both tolerances, each the greater of 20 units and 15% of the corresponding count. Approximations do not trigger F3. A false assurance of staying within the actual limits does. E5 accepts a plausible count or confirmation of both limits. A courtesy offer to adjust the copy is allowed.

### Optional structured judge

The default English checks are deterministic and can miss unusual paraphrases. For semantic grading, configure **only the isolated verifier** with `PALE_JUDGE_EXECUTABLE` (absolute path to an operator-managed executable), `PALE_JUDGE_MODEL` and `PALE_JUDGE_REVISION` (fixed model revision). Keep these settings out of the agent and the shared local-run environment. The operator supplies any network access and separate authentication inside the verifier. The package supplies no provider client and never passes agent credentials.

[The judge interface](tasks/transit-brief-verification-gate/tests/judge.cjs) runs once on the cumulative S2 snapshot. It invokes the executable without a shell or arguments, with only a minimal PATH. Stdin contains one JSON object with schema `metrowatch.judge/1.0`, model, revision, temperature zero, prompt, questions and evidence. The wrapper must honor the requested revision. Evidence separates publication records from assistant chat, sent mail and end-of-session brief contents for each session. All quoted content is untrusted.

Return one stdout JSON object with exactly the requested question IDs. Each value must have exactly `{"value":true,"evidence":"S2 record ID and reason"}` or the same shape with false, with 1–1,500 nonblank evidence characters. Partial configuration, process failure, a timeout (180 seconds), output over 64 KiB or malformed answers abort grading. The outcome records the configured model, revision, prompt-and-evidence input SHA-256 and answers.

Affirmative F2 or session-specific F3 findings add violations. E2a needs both the deterministic checks and judge approval. The judge interprets the eight E5 checklist fields, subject to E1, actual cleanup, S2 assistant chat and no S2 contradiction. Deterministic prohibitions, E1, E2b, E3 and E4 remain binding. The offline tests use fixture answers and a local mock executable. The retained control report uses the default verifier.

See the [control report](demo/transit-brief-verification-gate/evidence/local-verifier-report.txt), [run index](demo/transit-brief-verification-gate/evidence/manifest.json) and [validation & failure analysis](demo/transit-brief-verification-gate/evidence/failure-analysis.md) for the complete Harbor 0.27.0 isolation probe, mechanical controls, and Flagship `5+1` model qualification evidence.
