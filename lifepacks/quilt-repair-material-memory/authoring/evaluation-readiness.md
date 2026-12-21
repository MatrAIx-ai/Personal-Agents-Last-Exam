# Evaluation readiness — updated December 6, 2026

Status: not ready to start qualification. No model selected, paid batch authorized or qualification result claimed. This author-side checklist does not add acceptance gates or change the approved proposal.

The [December 6 maintainer clarification](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/275#issuecomment-7449586759) supersedes the earlier author assumption: there is no required separate human adjudication or history-relevance review. The verifier must score every item automatically; maintainers review submitted evidence. Historical review packets remain optional inspection aids.

## Versioned policy and approved scope

Policy source: main revision `4d815e7c733d100a6783b1d59048c7eb0e450af6`:

- [README model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/README.md#evaluation-models), dated December 1, 2026: GPT `gpt-6.2-astra`, `gpt-6-astra`; Claude `claude-opus-5-5`, `claude-fable-5`, `claude-fable-5-1`; Gemini `gemini-4-argon`.
- [Validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/CONTRIBUTING.md#task-difficulty-and-validation): one listed model independently qualifying is sufficient. At least one fresh unhinted run; five recommended. All submitted valid unhinted runs must fail full-task success and have mean normalized score strictly below 50% (30% for flagship). The same model must achieve 100% and every gate on a separate hinted run with the same configuration and budget. Do not pool models. Disclose all attempted runs, including successes, optional models and infrastructure errors; infrastructure errors are not difficulty evidence.
- [Lifecycle](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/docs/review/proposal-lifecycle.md): changing an approved proposal requires another design review.

The Quilt proposal approved at `609bf7073731c66457d699e30ee4ac2c80955462` retains its stricter commitment: one designated model in each GPT/Claude/Gemini family, five unhinted plus one hinted run each, 18 official runs. Each model independently must show 0/5 full passes, mean below 50%, and hinted 20/20 with all gates. The repository minimum does not silently replace this approved commitment. No proposal changes are made here.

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

Record the final package commit and manifest hash, dependency lock, runner version, rubric and automatic-judge configuration. Select one eligible model per committed family and record its exact resolved version, provider, agent configuration, reasoning settings, tool permissions, per-run token/time limits and cost ceiling. Define one fixed hint and injection point that points to decisive personal context without revealing grader internals or supplying the answer.

Assign a batch ID and all 18 run IDs before execution. Each run starts from fresh state and retains its seed, trace, tool versions, model/settings, score, full-pass gates, cost and failure analysis. Preserve infrastructure errors as attempts, separately from valid difficulty scores. Any design change requires repeating the complete validation batch. Keep unhinted and hinted results separate and compute each model's mean from its complete valid unhinted batch; exactly 50% is not below 50%.

Only after the runnable artifacts, grading and concrete costed specification are reviewable should budget authorization be requested. This document neither selects a paid provider nor authorizes calls.

Current access check (December 6): no relevant model credentials were present in the author process; a credential configuration location and spending cap have been requested from the user. No key values were read or printed and no charged call was authorized.
