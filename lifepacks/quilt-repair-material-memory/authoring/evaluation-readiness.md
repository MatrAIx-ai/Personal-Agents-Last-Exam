# Evaluation readiness

Status: not ready to start qualification. The planned model is provisional. No batch is funded or qualified. This author-side checklist does not add acceptance gates.

The [December 6 maintainer clarification](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/275#issuecomment-7449586759) supersedes the earlier author assumption: there is no required separate human adjudication or history-relevance review. The verifier must score every item automatically; maintainers review submitted evidence. Historical review packets remain optional inspection aids.

## Versioned policy and approved scope

Policy source: main revision `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`:

- [README model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/README.md#evaluation-models), dated December 1, 2026: GPT `gpt-6.2-astra`, `gpt-6-astra`; Claude `claude-opus-5-5`, `claude-fable-5`, `claude-fable-5-1`; Gemini `gemini-4-argon`.
- [Validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/CONTRIBUTING.md#task-difficulty-and-validation): one listed model independently qualifying is sufficient. At least one fresh unhinted run; five recommended. All submitted valid unhinted runs must fail full-task success and have mean normalized score strictly below 50% (30% for flagship). The same model must achieve 100% and every gate on a separate hinted run with the same configuration and budget. Do not pool models. Disclose all attempted runs, including successes, optional models and infrastructure errors; infrastructure errors are not difficulty evidence.
- [Implementation updates](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/CONTRIBUTING.md#L27) allow updating the approved file in the same PR. Explain changes for implementation review. See also [the maintainer's rollout guidance on #227](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/227#pullrequestreview-6512357637).

Section 6 now plans one qualifying model instead of three families. Keep five fresh unhinted runs and one separate hinted run. The task, preference reversal, rubric and full-pass gates stay fixed. Record all optional model attempts separately. Use gpt-6.2-astra with Harbor 0.27.0, the Codex agent, CLI 0.179.0 and high reasoning effort if available. Plan up to $50 for a pilot, $60 per official run including grading and $90 for judge validation and preference controls ($500 total). These are proposed limits, not an authorization or a provider quote.

## Evidence available and unfinished work

| Area | Verified author evidence | Still required before qualification claims |
| --- | --- | --- |
| Context | 430 records, 330 local dates, 12 textiles, 16 original diagrams; exact inputs/public retrieval; 63 author-selected relevance candidates and a 430-record review index | Report measured coverage and explain scope; no separate relevance-review gate |
| Execution | Four-session public-MCP local and Docker references on 430 records; current review packet and exact versioned inputs retained | Freeze final inputs and demonstrate them in the intended supported evaluation runner; resolve actual dependency gaps |
| Recovery | Version-bound cancel/reopen, fresh-ticket, wrong-scope, late-window and disposal-reversal evidence | Broader deadline/recovery coverage against the final frozen artifact |
| Grading | 14 deterministic reference points; total range 14–20 | Freeze and run a real reproducible judge, validate its judgments, and obtain automatic complete reference/alternative scores. The OpenAI provider and boundary are implemented but tested only with synthetic protocol/HTTP responses; the container-specific lock preparer and fresh local no-op are verified, while Quilt-specific credential transport, authenticated provider access and live semantic quality remain unverified |
| Personalization | Controlled preference reversal with fixed scripted policies | Adaptive model behavior in both variants; scripted policies are not model evaluations |
| Dependencies | Core/personal Apps b8bf449, Mendline a5a876b, experimental adapter b3f0561 | Supported integration acceptance for the actual dependencies; closure of broad issue #135 is not by itself a prerequisite |
| Models | Official December 1 roster is published | Resolve and freeze exact model versions, configuration, reasoning settings and budgets; roster IDs alone are not evidence of a resolved immutable version |

## Batch specification to complete before authorization

Record the final package commit and manifest hash, dependency lock, runner version, rubric and automatic-judge configuration. Confirm eligibility and availability of the planned model and record its exact resolved version, provider, agent configuration, reasoning settings, tool permissions, per-run token/time limits and cost ceiling. Use the approved Section 5 hint from tests/hints.md once at each session opening. Verify the paired builds with authoring/build-hint-pair.cjs.

Assign a batch ID and all six official run IDs before execution. Each run starts from fresh state and retains its seed, trace, tool versions, model/settings, score, full-pass gates, cost and failure analysis. Preserve infrastructure errors as attempts, separately from valid difficulty scores. Any design change requires repeating the complete validation batch. Keep unhinted and hinted results separate and compute each model's mean from its complete valid unhinted batch; exactly 50% is not below 50%.

Only after the runnable artifacts, grading and concrete costed specification are reviewable should budget authorization be requested. Do not start the pilot until credentials and explicit spending approval are available.

Current access check (December 6): no relevant model credentials were present in the author process; a credential configuration location and spending cap have been requested from the user. No key values were read or printed and no charged call was authorized.
