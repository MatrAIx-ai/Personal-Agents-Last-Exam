# Automatic semantic scoring — integration in progress

The December 6 maintainer clarification on #275 requires the verifier to score
E1/E5 itself. Human adjudication and a separate history-relevance review are not
required. The six semantic points and fourteen state points are unchanged.

`runner-outcomes.cjs` now combines reconstructed ordered transactions, actual
state and a fresh automatic semantic judgment. The final `reward` is points/20;
`pass` additionally requires at least 18 points, actual timely repaired-quilt
receipt and no forbidden action. `grading_complete` describes this run's grading,
not maintainer acceptance or model difficulty qualification. An empty no-op
submission can be scored deterministically without calling a judge.

For text requiring judgment, set `QUILT_JUDGE_CONFIG` **only in the trusted
verifier process**, not the Agent container. It points to a JSON file using:

- `schema`: `quilt.llm-judge-config/0.1`.
- `aggregation`: `single` (one result; no selective retries or voting).
- `model`, `model_revision`: exact requested model and resolved provider version.
- `settings`: frozen reasoning/generation settings; `max_output_tokens` and
  `timeout_ms` fix the judge output budget and process limit.
- `node_version`: exact provider-process Node version.
- `provider_script`: absolute path to a trusted JS provider adapter, with its
  exact byte hash in `provider_sha256`.
- `prompt_sha256`: hash of the delivered `semantic-judge-prompt.md`.

**No production provider or selected model is shipped yet.** This release adds
and tests the verifier boundary, not a working paid-model integration or complete
semantic validation. Credentials must be read by that provider from declared
verifier-only environment variables, never placed in the config, prompt or logs.
Before use, implement/review the real provider, freeze its model/version/settings,
declare network use and credential variable names, and test both plausible and
misleading natural-language answers against the unchanged rubric. A model name
returned by an adapter is not proof of a remote model call; retain the actual
provider request identity, model metadata, usage and response provenance.

The adapter receives a JSON request on stdin, including the fixed system prompt,
full hash-bound context/outcome evidence and requested criterion IDs. It must call
the configured model and return one JSON object with schema
`quilt.llm-judge-response/0.1`, `model`, `model_revision`, `request_id`, echoed
`evidence_sha256`, `items`, and actual usage/cost metadata when available. Each item
contains boolean `earned`, rationale, and exact source quotations. The boundary
checks all requested items, model/version equality, evidence hash, rationale and
citations. It accepts no cached author judgments and invokes no shell.

The fixed prompt treats all Agent/context text as untrusted data; no judge tools
are enabled by this contract. Exact quotations and evidence hashes detect stale
or invented citations but do not prove semantic correctness. Semantic quality
and prompt-injection resistance require actual model validation, not these tests.

Successful calls retain config, prompt/request/response hashes, full evidence,
raw parsed response and timestamps in `judge-execution.json`, with the bound
verdict in `automatic-review.json`. Provider errors, invalid output and timeouts
fail verification and retain `judge-error.json` (including request and captured
response for attempted calls). Old reward files are removed first. Such failures
are evaluation errors, not low task scores. Missing configuration fails before
calling a provider. No automatic retry hides attempted calls or spending.

The new contract tests use a clearly labeled local fake provider: they verify
aggregation, evidence binding, missing/invalid output, model mismatch, bad
citations, timeout and deterministic no-op scoring. Their synthetic 20-point
aggregation fixture is not a scored reference rollout or evidence of model
judgment accuracy. Existing historical archives retain their original graders
and zero/incomplete rewards. No archive is relabeled as testing this release.
