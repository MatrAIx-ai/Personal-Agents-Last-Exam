# Validation profiles

The reference and scripted negative paths exercise the actual apps and a closed fixture grammar. The separate semantic profile uses a live model to extract one cited claim per delivered record, then the same deterministic rule layer. Only the latter is used for free-form model rollouts. A missing, malformed or unmatched verifier reply is an infrastructure failure. The host checks both collected snapshots against verifier inputs. The verifier sees the full state, while the agent receives only tool observations.

## Replay the recorded v46 evidence offline

Start in the repository root with Node 22.16.0. This path reads the 27 recorded entries, including the six model outcomes. No private archive or API credentials are needed.

~~~bash
p=lifepacks/the-misleading-speedup
v="$p/validation"
e="$p/demo/the-misleading-speedup/evidence"
node scripts/lifepack/manifest.cjs "$p" --check
node "$v/verify.cjs"
~~~

The original preparation records refer to the formal batch reset log in batch/reset.txt and the discovery report in checks/discovery.json. The checks/reset.txt and clean/reset.txt files describe separate offline executions. Each execution has distinct connection IDs and real timestamps.

## Test the exporter offline on a disposable copy

Use the Python environment in the parent README. Run this from the distributed checkout after the variables above have been set. The exporter accepts exactly 16 offline controls as its starting point. The helper creates that workspace without modifying the 27-entry delivery. The synthetic trial names and test scores remain in temporary storage.

~~~bash
scratch=$(mktemp -d)
python "$e/prepare.py" "$scratch"
python "$scratch/$p/validation/evidence-check.py"
~~~

## No-inference integration check

Run the complete parent README offline suite for this optional integration check. It defines x and produces the scripted fixtures under checks/kept. Use the same shell. For future paid trials, perform this preparation in a fresh separate approved checkout populated by prepare.py before any inference, with the paths for that checkout. The author's wrapper checks for Slurm CPU QoS with zero GPUs on cpu or gpuworker. On other systems the stored-state verifier and standard Harbor controls remain usable without the cluster wrapper.

~~~bash
v="$p/validation"
bash "$v/live.sh" "$x/batch" prepare
node "$v/transport-check.cjs" "$x/batch/plain" "$x/checks/kept"
~~~

Preparation builds both images, binds the verifier transport, checks discovery and resets, and pins image IDs and file hashes. The dry test feeds synthetic labels directly into the transport and tests rejection of an unrelated response. It does not test model reliability. Production uses the host-side Harbor verifier hook in metered_harbor.py. The internal address gateway.invalid is a non-routable sentinel intercepted by transport.cjs. Each response is bound to one exact request hash, then consumed. No gateway key enters the container.

## Optional live validation

Use only with explicit authorization and the same frozen archive. Requires a compatible LiteLLM deployment matching model-lock.json, the documented pricing, metadata endpoints and response headers. This gateway-specific route is intentionally locked. A reviewer without that route can independently reproduce the offline checks. A new deployment requires its own recorded configuration and batch. The public model identifier and deployment are recorded. Provider-internal weight revisions are not exposed.

- PALE_GATEWAY is the HTTPS origin. PALE_AGENT_KEY_FILE and PALE_JUDGE_KEY_FILE are absolute paths to owner-only credential files on the host. Never supply keys on the command line or in the repository.
- PALE_BUDGET_ROOT must point to the existing project ledger root. The file cluster-live/cost.jsonl is append-only and locked per request. Never copy, clear or replace an existing ledger to start another run. For a genuinely separate authorized project only, create its empty ledger once, mode 0600, and set PALE_NEW_LEDGER=1 for the first request. This candidate retains the 200 USD aggregate ceiling and 8 USD per-request reserve. Existing unsettled requests remain counted.
- The script sets PALE_TRACE_ROOT inside the private batch directory. No model call is enabled unless PALE_ENABLE_INFERENCE=1. Preserve the entire private directory, including rejected attempts. Do not publish raw logs or headers.

After authorization, request one action at a time. Start with `bash "$v/live.sh" "$x/batch" calibrate`. This is a paid judge check on 13 labelled records. Review all extracted claims, including quotations, before attempting rollouts. A disagreement must be investigated, never silently relabelled. The successful calibration binds the prepared inputs before rollout. Use the same command with `plain-1` and separately `hinted-1`. Each tag gets a fresh Harbor trial and cannot be overwritten. Stop for first-run review. After the verified public disclosure, record its actual GitHub comment URL in the private batch file reviewed-first-run.txt. Only then invoke plain-2 through plain-5 separately. Never retry based on scores. Record and retain infrastructure errors, including any need for a separately documented retry.

Agent and judge use openai/gpt-6.2-astra, medium reasoning and a 4096-token completion limit, seed unset. Each session starts a new message list with at most 32 turns and a 4 USD accumulated cost check before each turn. The agent uses all declared tools. Mail searches are paged newest first by the client with a default page of 50, offset for continuation or limit=0 for all. Text assets are decoded losslessly. No records are preselected. The hinted build adds exactly tests/hints.md in the system instructions of both sessions. Everything else in the evaluated scenario stays fixed.

Record all attempts, raw scores, normalized scores, gates, run timing, events, usage, receipts and protected traces before publishing a sanitized evidence release. Append new evidence to a delivery copy, keep the original input hashes and refresh the outer catalog. A new task or scoring design needs a complete independent batch.

## Export a new private batch only

Use the separate checkout created with prepare.py before the new run. Freeze that checkout before the first attempt. Use the exact source, settings and 16-control starting index used to run that batch. Neither the 27-entry public delivery nor a freshly generated copy can substitute for a different frozen source. The original private v46 batch has already been exported. Use the first section to review it.

From that separate repository root, set BATCH_DIR to the absolute path of the completed private batch. Supply any further batch directories in order, including interrupted attempts. Keep the source and private directories intact. Document retries and preserve failures. Never retry based on the score.

~~~bash
p=lifepacks/the-misleading-speedup
v="$p/validation"
out=$(mktemp -d)
python "$v/formal.py" "$out/evidence" "${BATCH_DIR:?Set the private batch path}"
node "$v/verify.cjs" "$out/evidence"
~~~

The exporter combines the 16 controls with the calibration, scored trials, separate hinted trial and infrastructure errors. It retains snapshots, tool observations, replies and receipts when available. The cache fraction uses prompt tokens for requests with telemetry. A missing completion marker requires investigation. Reconcile any unsettled costs against the private ledger.

The last command recomputes the recorded outcomes without model calls. Review citations, costs, retries, source access and privacy before distribution. Keep the private export separate from any public package. Maintainers determine qualification.
