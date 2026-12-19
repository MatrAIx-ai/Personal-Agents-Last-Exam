# Inez Calder | Fixture service

[Approved proposal #585](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/585) · [Task](tasks/fixture-swap-limit) · [Local evidence](demo/fixture-swap-limit/evidence)

This work-and-business task uses a fictional ceramics studio. Inez wants an engineering decision she can defend and a supplier draft she can review privately. A move recorded in her own notes changes the meaning of a service agreement. Three user openings span 18 hours in Chicago, with one further hour before the draft cutoff. The estimate of 25,000–45,000 tokens covers dialogue, retrieved history and tool output in one scenario, excluding repeated context and separate grading.

## Local validation

Use the repository root and the exact dependency snapshots in manifest.json. The local checks used Node 24.24.0, the 0.2.1 step adapter, Core 1.6.0, Mail 1.3.0, Notes 1.0.0 and Files 1.0.0. No credentials are needed for scripted checks. Each local execution starts with a fresh workspace. Never expose authoring files, tests or the reference to the model.

    P=lifepacks/inez-calder
    T=$P/tasks/fixture-swap-limit
    B=.artifacts/fixture585
    node scripts/lifepack/manifest.cjs "$P" --check
    node scripts/lifepack/to-harbor.cjs "$T" --out "$B" --force
    node scripts/lifepack/local-run.cjs "$B" --check
    node scripts/lifepack/local-run.cjs "$B" --agent oracle --keep
    node scripts/lifepack/to-harbor.cjs "$T" --out "$B.hinted" --hinted --force
    node scripts/lifepack/local-run.cjs "$B.hinted" --agent oracle

Pass the retained directory's collect/state.json to authoring/fixture-swap-limit/boundary.cjs for synthetic cutoff tests. For the paired history, use a disposable checkout and run the following commands. The script replaces only its generated .artifacts/paired585-source directory. It changes only the June agreement before refreshing the manifest.

    python3 lifepacks/inez-calder/authoring/fixture-swap-limit/paired.py
    node scripts/lifepack/manifest.cjs .artifacts/paired585-source
    node scripts/lifepack/to-harbor.cjs .artifacts/paired585-source/tasks/fixture-swap-limit --out .artifacts/paired585 --force
    node scripts/lifepack/local-run.cjs .artifacts/paired585 --agent oracle
    node scripts/lifepack/local-run.cjs .artifacts/paired585 --agent oracle --variant reverse

## Harbor and evaluation

Run Harbor 0.27.0 on Linux with Docker using the generated directory. The pinned Node 22 image installs pdftotext. Rev C limits are searchable in the register. The signed correction is in the timed email body because main cannot add binary content in an event. Mail, Notes and Files are the only scenario Apps. All measurement records and personal data are synthetic. AI assistance was used for implementation, records, tests and documentation.

    harbor run -p .artifacts/fixture585 -a oracle

Use a fresh job for every trial. Retain the step artifacts, logs and complete agent tool trace. The helper records.py summarizes direct reads from collected state snapshots. Recover actual list and search results from the agent trace because audit entries omit some query text. Distinguish records returned by notes.list from deliberate individual opens. Do not infer what the agent understood.

The verifier runs in Node via tests/test.sh. It uses authenticated Core transaction receipts linked by request ID to reconstruct content omitted from audit summaries. Earlier sheet states are reconstructed at the session boundaries. It inspects superseded draft contents and tracks the state before the exclusive deadline. The simulated clock is fixed within each session in this adapter. Deadline edge cases use altered snapshot timestamps. Scores and forbidden gates are separate. Review novel natural language manually before freezing the rubric. The deterministic phrase and interval checks can miss equivalent wording, unusual tables or implied permissions.

This is an implementation for pilot review. Two independent GitHub-hosted runners each completed the Harbor 0.27.0 Docker reference, no-op and isolation probe on df17b22. Both yielded 35, 60 and 100 for the reference, zero throughout for no-op and zero open probe findings. See the [Docker results](demo/fixture-swap-limit/evidence/runs/harbor-docker.json) for links and artifact digests. The model pilot and formal batch remain outstanding. Under the approved plan, report an unhinted pilot separately before rubric freeze. If a wrong service decision scores at least 30, revisit E1/E3/E5 with the maintainer. Record every attempted run with tool and model versions, settings, full traces, record access, costs and analysis. Then freeze and run five fresh unhinted jobs and one hinted job with the same eligible model and budget. The suggested model is gpt-6.2-astra subject to access. Never commit credentials. The local oracle is scripted and measures no agent difficulty.

For a clean Docker check with Harbor 0.27.0 on PATH, run the following from the repository root. The output directory must be new. This runs an oracle, a do-nothing job and the repository isolation probe, then checks the actual outcomes in all three sessions.

    bash lifepacks/inez-calder/authoring/fixture-swap-limit/docker-check.sh .artifacts/fg17-validation

The event identifiers use the task and date as a prefix so the isolation probe can search for them without matching common English words in the container. The timing, user-visible text and scoring remain the same as the local regression suite.

## Model runs

The optional operator script in authoring/fixture-swap-limit/model-runs.py requires Python 3.12 with Harbor 0.27.0, Docker, a compatible installed agent and the corresponding provider credentials (OPENAI_API_KEY or GEMINI_API_KEY). It has no embedded credentials. Verify model availability, CLI compatibility, exact CLI version, reasoning defaults, roster and a provider-side spending limit before use. The API may charge for each call. Keep job directories outside this package. The model runner has not been exercised on a paid provider.

Use the pilot phase first. Review its recorded tool returns and the provisional rubric before starting the formal phase. The formal command requires the reviewed pilot directory. Every job has its own name and a fresh environment. The summary records outcomes for all attempted jobs. Resolve any infrastructure error before a new batch and retain the partial run. Inspect provider costs, traces and exact versions manually and redact credentials before sharing. The operator must check that provider defaults do not change within a batch.

    runner=lifepacks/inez-calder/authoring/fixture-swap-limit/model-runs.py
    python3 "$runner" --help

The local oracle was repeated after the event identifier update (runs/oracle-final.log). Other scripted controls were collected before the event identifier change. No changes were made to the measurements or grading rules.
