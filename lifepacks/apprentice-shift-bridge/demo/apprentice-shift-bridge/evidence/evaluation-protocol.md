# Model evaluation preparation — not started

The approved plan calls for one exploratory unhinted pilot per designated model,
then a frozen batch of five independent unhinted and one hinted rollout per
model: three pilots plus eighteen official rollouts. Every rollout contains all
four user-opened sessions. No model executions or model spending are represented
by the scripted replay archives.

## Inputs required before execution

| Input | Current state / required resolution |
| --- | --- |
| Dated GPT, Claude and Gemini roster | Not supplied. The author requested the maintainer's versioned roster in PR #227, comment 7298207070. Do not substitute the example's Gemini model or a moving model alias. |
| Agent and model configuration | Pin exact CLI versions, model IDs, reasoning settings, tool/context/memory configuration and per-session limits with the roster. All three families need compatibility pilots; declarations in an adapter are not proof of successful execution. |
| Execution credentials | Provide them privately in the selected evaluation environment. Do not commit keys, tokens, account files or unredacted environment dumps. |
| Cost authorization | The proposal's $150–450 estimate is not spending authorization. Confirm an actual total cap and allocate pilot/official budgets before any charged call. |
| Adapter acceptance | #320 supplies the pinned task-App/checkpoint extension, but maintainer approval is still pending. Confirm use of this adapter and its hint slot before official trials. |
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
