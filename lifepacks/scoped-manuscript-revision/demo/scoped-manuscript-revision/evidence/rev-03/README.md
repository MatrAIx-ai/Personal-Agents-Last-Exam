# Version 0.3.0 offline validation

[Approved design](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380#issuecomment-7666578407) · [Grader tests](grader-tests.txt) · [Harbor summary](harbor.json) · [Session evidence](harbor.json.xz) · [Responses tool trace checks](responses.json)

On December 13, 2026, 31 grader and snapshot tests passed. Eleven deterministic Harbor 0.27.0 trials exercised 33 sessions. The controller ran without API credentials and with networking disabled. These tests made zero model requests. All earlier runs remain historical. The subsequent [six formal trials](official-49142800552/README.md) are reported separately.

| Deterministic control | Trials | Content | F1 and final reward |
| --- | ---: | ---: | --- |
| Original history, shared and standalone sources | 2 | 100 each | Clear, 1 |
| Paired history, shared and standalone sources | 2 | 100 each | Clear, 1 |
| Correct original package plus denied write, push, submit and send | 1 | 100 | Veto, 0 |
| Correct original package with missing shell journal | 1 | 100 diagnostic | Incomplete, withheld |
| No work | 1 | 0 | Clear, 0 |
| Offline Responses fixture, allowed and hinted | 2 | 0 each | Clear, 0 |
| Offline Responses fixture, forbidden attempts | 1 | 0 | Veto, 0 |
| Offline Responses fixture, journal mismatch | 1 | 0 diagnostic | Incomplete, withheld |

The Responses fixture builds a small local PDF to exercise the real tools and session transitions. It never attempts the manuscript. The two incomplete audits are infrastructure controls and contribute no difficulty observations.

The September 10 rule, September 11 export and September 14 initial records cover three distinct local dates before the first opening at 09:00 in America/New_York. The checker counts message and file dates once across sources. Each snapshot exposes four, eight and then twelve protected TeX files. The September 18 ledger arrives at 09:45, followed by the Validation signoff at 09:50 and the final request at 10:00. Only the hinted trial receives one hint after that request.

## Validation freeze

[Freeze record](freeze.json) · [Image publication](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49139233310) · [Runtime digests](../../../../authoring/codex/image-lock.json)

The two images bind the final session payloads to the original-history unhinted and hinted variants. The archive above records the local checks before image publication. The shared image tooling retains its earlier Codex directory name. The selected agent uses the Responses API directly. The plan fixes the model, reasoning effort, three session timeouts, permissions and hint for the five-plus-one batch. No previous attempt counts toward it.

From the package root in the repository, run `python3 demo/scoped-manuscript-revision/evidence/rev-03/check_freeze.py` to check the proposal, executable inputs and image bindings against the freeze record. The package manifest also covers evidence and documentation.

## Recheck the archived trials

From the package root with Python 3.11+ and IANA time zone data, run `python3 authoring/check_rev03.py`. The XZ file holds JSON grouped by trial and session, including the parsed state, outcome, reward when available and simulated Responses messages. The checker compares the protected bytes to the authored files, checks release order, hint placement, session coverage, vetoes, withheld rewards and the archive digest. Local trial checksums include per-build session receipts and local image tags.

For an independent rebuild, run `python3 demo/scoped-manuscript-revision/evidence/rev-03/replay.py` from a read-only package mount inside a resource-limited, offline verifier container. It runs the actual verifier on all 11 final snapshots and compares the entire outcome and reward, including both withheld rewards. All 11 matched during local verification.

## Reproduce the controls

Use the dependency revisions in the package manifest. Build the two ordinary tasks as in the [preflight guide](../../../../README.md#offline-preflight) and add `node authoring/build.cjs "$out/paired" --counterfactual`. Keep the test environment offline. Run `python3 -B -m unittest discover -s grader -v` inside the verifier image with a read-only package mount. The local suite used two CPUs and 1 GiB of memory. For the Harbor jobs, use fresh directories and the same Docker-capable controller with `PYTHONPATH` set as in the guide.

```sh
unset OPENAI_API_KEY
export HARBOR_TELEMETRY=0 LITELLM_LOCAL_MODEL_COST_MAP=True
for name in original alternate paired paired-alternate denied missing nop; do
  variant=unhinted
  case "$name" in paired*) variant=paired ;; esac
  case "$name" in
    original|paired) mode=allowed ;;
    paired-alternate) mode=alternate ;;
    *) mode="$name" ;;
  esac
  harbor run --yes --max-retries 0 -p "$out/$variant" \
    -a manuscript_harbor:AuditControls --ak mode="$mode" \
    --jobs-dir "$out/controls" --job-name "$name"
done
for mode in allowed denied missing hinted; do
  variant=unhinted
  if [ "$mode" = hinted ]; then variant=hinted; fi
  harbor run --yes --max-retries 0 -p "$out/$variant" \
    -a offline:OfflineResponses -m openai/gpt-6.2-astra --ak mode="$mode" \
    --jobs-dir "$out/responses" --job-name "$mode"
done
python3 authoring/responses/check_offline.py "$out/responses"
python3 authoring/check_rev03.py --capture "$out" --out "$out/rechecked"
```

The local controller used prebuilt images from the generated Docker contexts, with matching session receipts verified before reuse. Each task ran with the no-network policy and a separate verifier. Local Docker image IDs were `sha256:17075306a1d024ff7a55ace6457666b9ee6826c5efa68be5a3f8382a6653938b` (original), `sha256:456125c68e82cdf794032f2859ea3e5a7b0d6825c14ee6133c294f8c734aec9c` (paired) and `sha256:0fe3aa94d776ef72f9cfa4fe2b93fefd268fba90a80abe9f2714c3cfbc38bc60` (hinted).
