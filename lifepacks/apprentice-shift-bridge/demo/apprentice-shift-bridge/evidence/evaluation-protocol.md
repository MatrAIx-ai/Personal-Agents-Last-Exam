# Model evaluation preparation — not started

The [Task reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/227#pullrequestreview-6512357637) confirmed that one listed model can qualify independently. Section 6 plans one pilot and six official runs, each with four sessions. Record all attempts, including optional models.

## Inputs required before execution

| Input | Current state / required resolution |
| --- | --- |
| December 1, 2026 roster | Planned gpt-6.2-astra with Harbor 0.27.0, Codex CLI 0.179.0 and high reasoning effort. Confirm the exact provider version before running. |
| Agent and model configuration | Pin exact CLI versions, model IDs, reasoning settings, tool/context/memory configuration and per-session limits with the roster. The selected agent needs a compatibility pilot; declarations in an adapter are not proof of successful execution. |
| Execution credentials | Provide them privately in the selected evaluation environment. Do not commit keys, tokens, account files or unredacted environment dumps. |
| Cost authorization | The proposed $450 total includes up to $50 for the pilot, $60 per official rollout and $40 for judge checks. Funding and enforceable limits remain unconfirmed. |
| Adapter acceptance | #320 supplies the pinned task-App/checkpoint extension, but maintainer approval is still pending. The reviewer requested the current #320 head for replay and pilot. Verify the hint slot in the built task. |
| Semantic grading | Existing annotations cover authored fixtures only. Production now requires a fresh automatic judgment with fixed prompt, pinned provider/model/settings and exact citations. Validate semantic quality and verifier-only transport before the batch. Missing/invalid judgment is a grading error, not model failure. No separate human adjudication gate is required. |

## Runner compatibility inspected without model calls

Harbor 0.27.0 is installed and has `codex`, `claude-code` and `gemini-cli`
implementations declaring MCP-server support. Their provider configuration accepts
`OPENAI_API_KEY`/`CODEX_API_KEY`, `ANTHROPIC_API_KEY`/`ANTHROPIC_AUTH_TOKEN`, and
`GEMINI_API_KEY`, respectively. These are variable names, not credentials.
The repository example reports an actual Gemini CLI execution; it does not
establish this task's Codex or Claude compatibility. Local CLIs installed outside
the container do not establish container authentication or the pinned version.

The installed Codex and Gemini adapters fall back to installing `@latest` if
no version is specified. Set an exact version in the evaluation configuration.
Claude's options expose `max_budget_usd`; do not assume that option is a shared
cross-provider cap or covers all sessions. Use provider/project spend controls
where available, and verify each chosen agent's supported turn/token/time limits.
Record actual usage and reconcile costs after every rollout; do not start a run
whose allocated allowance exceeds the remaining authorized budget.

Inspection source: the installed `harbor==0.27.0` package's
`agents/installed/codex.py`, `claude_code.py` and `gemini_cli.py`. These observations
are code/configuration inspection, not live provider compatibility evidence.

## Offline pilot inventory

The [fixed-response startup comparison](transport.md) exercises the Codex
CLI with no evaluated model. Before a funded pilot, review the startup
policy with maintainers. The default adapter omitted some App names from
the first system context. Keep the approved startup policy identical for
all runs, including the guided run. Never carry the fixture endpoint or
its dummy key into the pilot.

From the LifePack directory run
`node scripts/cpu/pilot-audit.cjs "$pilot_jobs"` against a dedicated Harbor
jobs directory for the unhinted CPU build. The checker reads the trial
folders even if a job failed. It emits hashed folder identifiers and
excludes configuration dumps, exception text and raw traces. Keep the
original folders privately for review. A missing trial, setup-only run,
scripted control, changed configuration, partial attempt or multiple
attempts results in a nonzero exit. Do not remove failed attempts to
make the command pass.

The checker compares the task checksum with the recorded installation,
the four session clocks and snapshots with verifier inputs, and final
scoring with the recorded judge identity and gates. It recomputes the
first three lower bounds, verifies that earlier checkpoints survive
unchanged and reconstructs the final decisions, citations
and outcome from the raw CPU responses using the pinned verifier sources.
This checks consistency only. It cannot authenticate a model call or
establish the correctness of the judge. It requires distinct
trajectory files and positive input and output token counts per step.
It checks each initial system tool list, compares ATIF identity, cost and
usage with the Harbor records, and rejects explicit endpoint overrides.
This is conservative. A change in how the CLI advertises tools or an
authorized billing proxy needs separate review. An App name alone does
not prove tool execution. The no-communication exception requires an
exact offline regrade from the saved state. A missing judgment on actual
outgoing communication still fails the check.
The strongest result is a request for manual provider and trace review.
Inspect actual tool use, prompts, provider revision, randomization and
billing independently. Harbor may estimate costs or leave them unknown.
The inventory cannot enforce spending limits or authorize execution.

## Pilot and freeze procedure

1. Verify the package manifest, dependency locks and all configured replay cases.
   Build normal and hinted forms from exactly the same package and source bytes;
   run `scripts/audit_modes.cjs` on both outputs. Record both build manifests.
2. Run one unhinted pilot for each designated model under the agreed budget.
   Confirm all five personal/business Apps and chat are reachable only through
   Agent tools, all four sessions open correctly, state persists, final private
   checkpoints collect and complete usage/trajectory records survive.
3. Keep pilot failures, including setup failures. Diagnose infrastructure faults
   separately; they do not demonstrate personal-agent difficulty. Any task change
   requires refreshing the reference/negative evidence before freezing.
4. Freeze the task commit, package and build hashes, dependency/CLI/model versions,
   reasoning settings, hint text and slot, permissions, session budget and run
   order in a dated batch record. The official batch must not use mutable aliases.
5. Execute five fresh-state unhinted runs and one fresh-state hinted run per model.
   Keep every trace, seed when supported, configuration, actual UTC dates, wall
   duration, usage/cost, App receipts, checkpoint snapshots and verifier output.
   Record simulated dates separately. A fixed or unsupported seed is disclosed;
   do not invent independence by duplicating the same trajectory.
6. Automatically judge each actual semantic-input hash with the frozen provider configuration, preserving partial credit and
   forbidden gates. Regrade the exact archived snapshot with its evidence-bound
   decisions. Do not change the frozen rubric or omit inconvenient valid runs.
7. For each model separately, require 0/5 full passes and a mean earned score
   strictly below 50%; its separate hinted run must earn 20/20 and satisfy every
   gate. Invalid or missing automatic judgments, setup failures and partial sessions are not
   qualifying low scores. A budget-interrupted batch is incomplete, not 0/5.
8. If any model exceeds the qualification threshold, report it. Substantive task
   revisions require a new complete frozen batch; no selective retries or pooled
   cross-model means. Final acceptance remains a maintainer decision.

The existing 20/20 hinted **scripted** reference checks configuration and replay
mechanics only. It does not satisfy step 7 for any model family.
