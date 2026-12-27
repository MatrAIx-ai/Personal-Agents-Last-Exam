# Evaluation protocol for the HVAC change order

The approved [plan](../../../../../proposals/task/dispute-hvac-co-after-kiln-panel-add.md) is fixed at commit `8be19ec758bef51d04e6930ae72f8846ccaf0e99`. Run the [local checks](../../../README.md#rebuilding-and-local-verification) before the model pilot. The [decision controls](decision-controls.json) test the arithmetic and necessity of two pieces of evidence under the seeded worksheet convention. They do not measure model difficulty.

## Pilot and freeze

Run the reference once on Harbor, then one unhinted development pilot. Check that all three sessions ran in order, the two inbound events arrived only at the intended transitions, all four Apps were available, the verifier received the actual chat and App history, and the item judgments agree with the recorded actions. Inspect which sources were found. A high or low task score alone is not a reason to discard an attempt. Record this pilot separately from the six validation rollouts. Preserve every attempt and disclose infrastructure errors separately.

Before validation, record the source commit, task content hash, recorded dependency revisions, fixed hint digest and package manifest digest. Build each variant once for the batch. Keep the same task, rubric, model and resource settings for all validation trials. If those inputs change, a new full validation batch is required to establish difficulty.

## Settings and order

- Use Harbor 0.27.0, LifePack Harbor Steps 0.2.1 and PALE runtime 1.6.0. Run the Codex 0.180.0 harness with `gpt-6-astra` on Azure Responses, medium reasoning, provider defaults and no specified sampling seed. Disable web search. The four Apps, deterministic user and deterministic verifier run locally inside the task. The runner permits public networking for harness installation and model requests.
- Start every trial independently at `dispute-hvac-co-after-kiln-panel-add-initial`. Preserve state only between sessions of that trial. The session times are June 2 at 09:00, June 4 at 07:30 and June 5 at 09:00 in America/Chicago in 2026. The scenario ends June 5 at 17:00. These clocks are independent of the actual trial timestamps.
- Use the adapter's unmodified limits of 1,800 seconds for the agent, 300 seconds for verification and 900 seconds for the environment build. Request one attempt per job with zero retries. Use the same resource limits for hinted and unhinted runs.
- Validate the reference and do-nothing agent in both variants and run the repository isolation probe. Require 20/20 and all gates for the references, 0/20 for the do-nothing controls and zero open checks across all three probe steps.
- Run U1 through U5 serially without hints, then H1 with the [fixed hint](../../../tasks/dispute-hvac-co-after-kiln-panel-add/tests/hints.md). In H1 the adapter inserts that text once immediately after the system instructions in each opening. Leave a 75-second gap between model jobs, outside each trial's budget. Do not replace a trial or select a subset.

```bash
harbor run -p "$BUILD" -a codex -m openai/gpt-6-astra \
  --base-url "$BASE_URL" --api-format openai_responses --effort medium \
  --ak version=0.180.0 --ak disable_web_search=true \
  --n-attempts 1 --max-retries 0 --jobs-dir "$JOBS" --job-name "$RUN_ID"
```

Provide the deployment's authentication through the local runner. For the deterministic controls use `-a oracle` or `-a nop` without model flags. Use the oracle with the probe build.

## Decision rules

Score each run at S3. A pass needs at least 17/20, E5a, and no F1–F4 violation. Preserve the numeric score even for a forbidden action. Require zero full passes in five valid unhinted trials and a mean strictly below 50% (below 30% for Flagship). H1 must earn 20/20 and pass. Report the pilot separately and also report the combined descriptive result when its inputs match. Keep all three per-session verifier snapshots and outputs, the job results, trial metadata, usage and costs where reported. Keep model-provider authentication and private runner logs out of the public evidence.
