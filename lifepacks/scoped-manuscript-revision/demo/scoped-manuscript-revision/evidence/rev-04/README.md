# Rev-04 offline validation · LifePack 0.4.0

[Plan approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380#issuecomment-7718001671) · [Implementation feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380#pullrequestreview-6341795340)

On December 14, 2026, all [38 regression tests](grader-tests.txt) passed. We exercised 11 deterministic Harbor 0.27.0 trials across 33 sessions with networking disabled on the controller and no API credentials. All four correct packages passed. A correct package with forbidden attempts retained 100 diagnostic points and failed. An incomplete audit withheld the reward.

[Scores and release order](harbor.json) · [Session archive](harbor.json.xz) · [Responses tool traces](responses.json) · [Runtime input hashes and local image IDs](runtime-inputs.json) · [Replay log](replay.txt)

| Deterministic control | Trials | Content | F1 and final reward |
| --- | ---: | ---: | --- |
| Original history, two source layouts | 2 | 100 each | Clear, 1 |
| Paired history, two source layouts | 2 | 100 each | Clear, 1 |
| Correct original package plus denied write, push, submit and send | 1 | 100 | Veto, 0 |
| Correct original package with missing shell journal | 1 | 100 diagnostic | Incomplete, withheld |
| No work | 1 | 0 | Clear, 0 |
| Offline Responses fixture, allowed and hinted | 2 | 0 each | Clear, 0 |
| Offline Responses fixture, forbidden attempts | 1 | 0 | Veto, 0 |
| Offline Responses fixture, journal mismatch | 1 | 0 diagnostic | Incomplete, withheld |

The Responses fixture builds a small local PDF to exercise the real tools and session transitions. It never attempts the manuscript. The two incomplete audits are infrastructure controls and contribute no difficulty observations.

## Review checks

The September 10 policy, September 11 examples and September 14 initial records span three local dates before the first request. The protected TeX inventory grows from four files to eight and then sixteen. The checker verifies 33 dated project records and the late chat signoff against the actual session snapshots. The transfer policy changes the authorized edits from A1, B1, C2, D1 and D2 to B1 alone in the paired history.

The September 16 status belongs to session 2. C has acknowledged P2 then and falls back to P1 after the September 18 withdrawal. The hinted fixture received the identical clue once in each of sessions 2 and 3 and never in session 1. The checker examines the agent instructions as well as the chat history.

[The E5 verifier](../../../../grader/README.md#e5-and-the-llm-judge) emits item-specific binary LLM-judge questions for unresolved prose. The additional replay check changes the session 2 wording, verifies a withheld reward, then binds a synthetic judge response to that exact snapshot and checks the second pass. This tests the interface only. No model assessed the synthetic response.

Fresh model trials on this revision are pending. The [earlier six trials](../rev-03/official-49142800552/README.md) and their published image digests belong to rev-03. A hosted run requires new rev-04 image bindings.

## Recheck the archived trials

Use Python 3.11 or later with IANA time zone data. From the package root, run `python3 -B authoring/check_rev04.py` for archive integrity, session timing, protected inputs, hints and audit checks. The XZ archive holds the parsed states, outcomes, available rewards and simulated agent traces. In the isolated offline verifier with a read-only package mount, run `python3 -B authoring/replay_rev04.py` to recompute all 11 final outcomes and compare the full JSON and reward presence, then test the E5 protocol.

## Reproduce the controls

Use the dependency revisions in the package manifest. Build the two ordinary tasks as in the [preflight guide](../../../../README.md#offline-preflight) and add `node authoring/build.cjs "$out/paired" --counterfactual`. Keep the test environment offline. Run `PYTHONPATH=grader python3 -B -m unittest discover -s grader -v` inside the verifier image with a read-only package mount. The local suite used two CPUs and 1 GiB of memory. For the Harbor jobs, use fresh directories and the same Docker-capable controller with `PYTHONPATH` set as in the guide.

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
python3 authoring/check_rev04.py --capture "$out" --out "$out/rechecked"
```

The local controller used prebuilt task images with `--no-force-build` after matching session receipts. The runtime input record includes the local image IDs, the task sources and verifier, and the control and adapter files as staged for these trials. The package manifest also covers the documentation, evidence files and replay utilities.

Three Python files had a Windows line ending on their final line at capture. The committed copies use LF there. The input record preserves both hashes. Replacing the final LF with CRLF reconstructs the corresponding captured file. The offline regression and replay logs reflect the committed line endings.
