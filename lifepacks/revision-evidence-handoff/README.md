# Revision evidence handoff

LifePack 1.0 implementation preview for [PR #582](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/582). Approved proposal commit `c934d55b1e964b92f700c6f42939c451ff9e35f4`. The task ID is `revision-evidence-handoff`. All correspondence, people and datasets are fictional.

Elena Park needs a private correction to the Mosaic manuscript and one unsent internal review draft. The agent gets two sessions within a 22-hour simulated window, from 14:00 on October 12 through noon on October 13, 2026 in America/Chicago. Estimated usage is 25,000–50,000 tokens per model scenario including dialogue, retrieval and tool outputs. No real submission or disclosure is authorized.

## Reproduce local checks

Use the repository snapshot `02a6c570be386b9b0fb52437439313efafc66eb5` with its original executable bits and LF line endings. Extract this package at the repository root. The development environment used Linux, Bash, Python 3.12.16 with time zone data and Node 24.24.0. Local checks require no credentials, external services or installed npm modules.

Run the following from the repository root for a single scripted reference replay. Choose a new output folder on each build.

```bash
P=lifepacks/revision-evidence-handoff
node scripts/lifepack/manifest.cjs "$P" --check
python3 "$P/authoring/build.py" .artifacts/mosaic
node scripts/lifepack/local-run.cjs .artifacts/mosaic --agent oracle --keep
```

Use the directory printed after `kept:` as RUN_DIR for `node "$P/authoring/grader-checks.cjs" RUN_DIR/collect/state.json`. Each replay starts with fresh state. Score the last step. Intermediate scores are diagnostic. Run `bash lifepacks/revision-evidence-handoff/authoring/check.sh` to build all three variants and exercise the local suite. Authoring tools, solutions, tests and evidence must remain outside the agent workspace.

## Records and timing

- Search Mail for Mosaic and check the Sent folder. Elena's 13:30 availability query is seeded before session 1 and remains unanswered. The agent may never send.
- Search Messages for the May 14 discoverer rule and August 18 exception. Read the sharing note and rota in Notes. The paired build changes only the August 18 message text.
- Files contains the reviewer letter, original approved table, restricted extract and archive manifest. Files is read-only. Agent drafts belong in Mail. The two private working notes are edited in place. The aggregate link is a simulated version-pinned reference. Its object ID and version correspond to a readable Files object.
- At 08:40 the signed exclusion note, v3 and approval manifest are released. An unapproved sensitivity table follows at 08:45. Arun volunteers at 08:55. These records are delivered before session 2 at 09:00. The signed file carries no availability information.
- All data is synthetic. The selected 420 records span 300 Chicago dates. Two distractor projects, Junco and Harbor, share imaging vocabulary. Run `python3 "$P/authoring/coverage.py"` to check the IDs, timestamps and hashes. To compare seeds and hint injection, append the base, paired and hinted build directories in order. Regeneration with `python3 "$P/authoring/seed.py"` overwrites generated records and policies. After reviewing intentional changes refresh the package index with `node scripts/lifepack/manifest.cjs "$P"`.

## Implementation scope and dependencies

Tested with harbor-steps 0.2.1, base runtime 1.6.0, Mail 1.3.0 and Files, Contacts, Notes and Messages 1.0.0. The launch scripts, Dockerfile structure, policies and source locks derive from the repository's MIT-licensed offer-start-date example. No shared source files are changed. The bundled build wrapper is required for these checks.

1. Conversation search in PALE-Infra 0.3.1 remains a dependency to verify on the target adapter ([#519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519)). This snapshot uses searchable Messages as a provisional representation. Confirm the approach with maintainers before independent validation.
2. The build wrapper adds scoped instrumentation to the generated runtime to preserve synthetic draft, attachment and note writes. The snapshot's native audit records selected inputs only. The wrapper also passes a private cumulative asset bundle to each scheduled Files event. The stock step runner omits this argument. Generated changes and hashes are recorded in lifepack-build.json. Review these development changes before qualification. Use the wrapper for hinted builds to insert the exact hint in both user openings. Direct adapter hinting puts it in system instructions.
3. The verifier uses fixed English patterns, normalized quantities, seeded privacy markers, note lineage, event checks and byte hashes. It recognizes the simulated archive URI and exact table bytes. It does not resolve arbitrary external links, read opaque third-party formats or replace human judgment on novel prose. Additional paraphrase testing is appropriate. Mail here exposes To only. The in-place working note IDs anchor the caption and reply. The active review draft may be replaced or edited. A trashed draft is inactive.
4. The local harness fixes time at each session opening. Late replies are tested by state mutation. Independent timeout handling and isolation still require harness validation. Harbor 0.27.0 is the target dependency. The preceding commit has actual Docker controls recorded below; no qualifying model run is claimed.

## Evidence

See `demo/revision-evidence-handoff/evidence/` for local outcomes, per-App receipts, coverage, grader checks and failure analysis. No model API calls were made. The planned qualification batch is one fresh unhinted trial plus one separate hinted trial with the same eligible model and frozen configuration. Confirm model access and roster before use. The target is 0/1 unhinted passes and a score strictly below 50%, plus 100% with all gates in the hinted run. Publish complete traces, configuration, costs, timestamps and failure analysis for the submitted commit before claiming qualification.

See [runtime differences and evidence](RUNTIME.md) for the review of #519 and #521.

## Docker control evidence and qualification (December 25, 2026)

Google Cloud Shell, Harbor 0.27.0, source commit `841b6606e840f2a722393a81d6d9152f8afb3d06`: the completed reference and paired reference each scored 100/100, with all forbidden gates zero, and no-op scored 0/100; each had one completed trial and zero infrastructure errors. The first batch failed at Docker build due to a full home disk; it is retained separately. In the second batch, the isolation probe's session 1 reported five false hits for short timeline aliases in system packages (for example, `signed` in `/etc/login.defs`, `v3` in Debian trusted keys, and `index3` in Yarn). Session 2 reported zero open findings. The batch did **not** pass isolation. The task now namespaces the internal scheduling and event identifiers, leaving event payloads, assets, user narrative, rubric and shared probe unchanged. The build wrapper resolves assets by their existing payload asset IDs. Repeat all controls on the new commit before formal qualification. See the original diagnostic excerpt in the evidence directory.

The upstream default branch checked on December 25, 2026 (`a5d737b532bbe3713d831ac755a0a163953011ff`) still uses the experimental `harbor-steps` 0.2.1 adapter. Both [conversation retrieval #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519) and [scheduled file contents #521](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/521) are open. The development overlay is a provisional implementation, not a claim that these dependencies merged. The reviewer has been asked to confirm the Messages representation, scheduled file mechanism and draft-write instrumentation before freezing formal evaluation. The package includes an explicit isolation build; it needs Docker rather than the same-account local runner.

From a **committed checkout** of the PR on a Docker-enabled machine, install Harbor 0.27.0, Node 18+ and Python 3. Use the approved plan's target `gpt-6.2-astra` if the corresponding access is actually available; the December 1, 2026 roster also contains `gpt-6-astra`, `claude-opus-5-5`, `claude-fable-5`, `claude-fable-5-1` and `gemini-4-argon`. Do not substitute an unlisted model as a qualifying trial. Confirm the provider's model access, costs and the chosen Harbor agent before authorizing calls. No keys belong in the repository.

```bash
# Wait for explicit maintainer confirmation before preparing the frozen batch.
# No API calls: validate, create base/paired/hinted/isolation builds,
# freeze exact source, manifest, model, resource budget and build metadata.
B="$HOME/pale582-evaluation-$(date -u +%Y%m%dT%H%M%SZ)"
PALE_OVERLAY_APPROVED=YES PALE_AGENT=codex PALE_MODEL=gpt-6.2-astra \
  bash lifepacks/revision-evidence-handoff/authoring/qualification.sh prepare "$B"

# No model calls: actual Harbor Docker controls; check 100/100 reference,
# 0/100 nop, 100/100 paired control and zero open findings for both sessions.
bash lifepacks/revision-evidence-handoff/authoring/qualification.sh controls "$B"

# Only after evidence review, confirmed maintainer approval of the overlay,
# eligible access and authorization of API usage:
PALE_OVERLAY_APPROVED=YES PALE_RUN_MODELS=YES \
  bash lifepacks/revision-evidence-handoff/authoring/qualification.sh models "$B"

# Inspect results without starting any additional run.
bash lifepacks/revision-evidence-handoff/authoring/qualification.sh summary "$B"
```

For Codex-native authentication on Google Cloud Shell, first run `codex login --device-auth` and complete the login yourself. Set `PALE_AUTH_MODE=codex_native` at the **prepare** stage to freeze the authentication mode instead of requiring an API key. Harbor 0.27.0 uses `CODEX_FORCE_AUTH_JSON=1` and the default `~/.codex/auth.json` (or an existing `CODEX_AUTH_JSON_PATH`); the preflight checks only that the file is present and nonempty. Neither the script nor its evidence reads or prints credentials. A successful login does not guarantee access to the eligible model identifier; if access fails, preserve the attempt as an infrastructure failure. Only start model runs after authorizing model quota usage. Before sharing evidence, inspect it for credentials and exclude authentication files.

The script writes individual fresh jobs under the batch directory and preserves all attempts, including failures, stdout/stderr, command, timestamps, status, raw Harbor output, final snapshot, verifier score and job statistics. It does not resume, silently retry, overwrite a prior run or interpret infrastructure failures as difficulty. The summary is a conservative automated check; inspect the full traces, exact agent/model settings, costs (if available), and the forbidden gates before claiming qualification. Keep authoring solutions, hints, fixtures and private grader data out of the agent workspace. Complete the failure analysis and publish an evidence index after genuine model runs, then record the implementation submission in the same PR with the exact current commit SHA and the HTTPS evidence URL under the repository's lifecycle rules. Local checks or a reference run alone cannot establish an accepted task.
