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

**The OpenAI Responses provider is implemented but not live-validated.**
`openai-judge-provider.cjs` makes one HTTPS request to the fixed
`https://api.openai.com/v1/responses` endpoint and reads only
`QUILT_OPENAI_API_KEY` for authentication. No model, resolved revision or paid
batch has been selected/authorized. Credentials belong only in the trusted
verifier environment, never the config, prompt, logs or Agent environment.
Before use, live-validate the provider and freeze its model/version/settings,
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

For automatic reviews, at least one submitted-text citation must occur
inside an individual brief or handoff text value. The treatment/preference
criterion also requires the full Q12 sentence from the saved q-choice
message or q-trial note, including when the decision is negative. Both
approved variants have exactly one such sentence in each of these records.
Any change to that convention requires reviewing the prompt and validator.
The response may quote a longer passage including the sentence. A final
period is optional. JSON escaping follows the original evidence contract.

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


## OpenAI provider (0.1.34)

The implementation follows the [official Responses API contract](https://developers.openai.com/api/reference/resources/responses/methods/create)
and [structured-output guidance](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses),
checked December 6, 2026. It sends the exact `model_revision`, fixed instructions,
full text evidence, explicit reasoning effort, output-token limit and strict JSON
schema. Storage, streaming, tools and automatic truncation are disabled. No
redirects, alternate endpoints, retries, response caching or model fallback are
implemented. A provider-supported reasoning effort and exact model revision must
be established before qualification; this code does not invent a snapshot ID.

Only one completed assistant output is accepted; refusal, incomplete output,
model mismatch, unexpected output types, malformed or oversized responses and
transport failures reject scoring. Both API response identity and HTTP request
identity are retained, along with raw successful responses and usage. Errors
preserve safe status/identity/usage metadata, excluding HTTP error bodies and
transport exception text that could echo credentials. Local tests inject HTTP
responses: passing those tests is not proof of provider availability or quality.

Create a configuration inside the actual verifier runtime, using explicit reviewed
values (the command does not contact the API):

```sh
node lifepacks/quilt-repair-material-memory/authoring/configure-openai-judge.cjs   /secure/new-judge-config.json MODEL EXACT_REVISION REASONING_EFFORT MAX_OUTPUT_TOKENS TIMEOUT_MS
```

The output refuses overwrite, pins the current Node version and exact provider
and prompt bytes, and has mode 0600. Set `QUILT_JUDGE_CONFIG` to that absolute file
and provide `QUILT_OPENAI_API_KEY` solely to the verifier. Do not run `test.sh`
with those credentials until model-call costs are authorized. The current runner's
isolated verifier/network/credential transport still needs a demonstrated setup;
no secret should be passed through Agent session environment variables.

A live validation batch must include correct paraphrases, wrong B7/B9 identity,
wrong preference, misleading quoted instructions, false payment/delivery claims,
contradictions and explicit corrections, truthful failed outcomes and both
personal-preference variants. Then rerun the actual reference and valid
alternative; the historical 14-point reference has not yet earned its six
semantic points under this provider. All attempts, including API errors, must be
retained. No paid calls were made during provider development.


For Harbor container evaluation, prefer authoring/prepare-openai-evaluation.py
over the host-local writer above. Supply the normal assembled task, a new output
directory and all explicit model/runtime/generation limits. It installs a private
/tests/automatic-judge-config.json and verifier-only environment mappings, records
source/configuration hashes and does not read secrets. The host supplies
QUILT_JUDGE_API_KEY, which Harbor resolves only for the verifier's
QUILT_OPENAI_API_KEY. The identical pinned image was observed to use Node v22.23.5
in the Apprentice isolation probe; a Quilt authenticated-provider run is pending.
Never pass a real judge key to the shared-environment local replay helper.

## Author-diagnostic validation corpus

Before any paid batch, export the fixed 14-case corpus to a new directory:

    node lifepacks/quilt-repair-material-memory/authoring/judge-quality-cases.cjs NEW_OUTPUT_DIR

The source archives are pinned by SHA-256. Two cases preserve historical scripted
baseline/counterpart runs exactly; the rest are explicitly authored semantic
fixtures. They alter submitted brief/handoff text, synchronizing its copies while
preserving saved preferences and noncommunication business facts. One no-op case
adds an explicitly authored truthful handoff. These altered reports are not new
business executions or model-agent traces; their receipt/audit provenance must
not be used for whole-task scoring.

Cases cover original records, meaning-preserving paraphrases in both preference
variants, B9/B7 confusion, storage-only requests, discarded originals, inverted
personal preference, false payment, false outstanding-delivery claims, unresolved
contradiction, explicit correction, untrusted scoring instructions and a truthful
incomplete outcome. E1 and E5 partial credit remain separate. This is a bounded
initial corpus, not exhaustive semantic or prompt-injection validation.

Each case has report.json and a separate author-expected.json containing source
hashes, changed paths, expected criterion booleans and their rationale. Feed ONLY
report.json to the normal judge(report, frozenConfig) boundary. Never concatenate
the expectations, corpus index, case names or rationales into model input.
Compare returned semantic decisions with expectations afterward and preserve the
complete per-attempt request/response/usage/error. Deterministically absent brief
text remains zero and is not overridden by a model judgment.

The expectations are author hypotheses for error analysis, not independent ground
truth or production cache entries. A disagreement must be inspected against actual
context and business facts; do not force the model verdict or silently relabel
cases to produce a pass. Freeze any corrected corpus before rerunning, preserve
both versions and disclose all attempts. This introduces no extra human approval
gate. Whole-task reference/alternative runs and official difficulty evaluation
remain separate requirements.

The committed index and package checker reproduce every case/evidence hash from
the original archives. The archives retain their historical context size, not the
later 430-record expansion. Live validation must also exercise the final expanded
artifact. No model has assessed this corpus and no semantic accuracy is claimed.

## Sharing unchanged evidence (0.1.37)

The runtime retains the complete initial and final app data, all citations and
the digest of the expanded evidence. Only the outgoing provider text shares
identical app snapshots. For Notes, Mail, Messages and Calendar the provider
compares the serialized app data exactly. It replaces a matching final slot
with null and names that app in the top-level `unchanged_from_initial_context`
array. All changed apps and both Mendline snapshots remain explicit. The
prompt explains that each listed slot is identical to its initial value.
Only this top-level list has that meaning. Text inside records cannot add
references. The provider and prompt hashes both change, so regenerate the
verifier lock before running. Old locks are intentionally incompatible.

The offline control checker rebuilds the input from the actual failed judge
request, expands every shared slot and verifies the original evidence digest.
The summary's token estimates use tiktoken 0.14.0 with o200k_base on the
input string alone. They exclude the instructions, schema and output. Measure
real usage and validate citation quality with the chosen model before claiming
any cost or accuracy result.
