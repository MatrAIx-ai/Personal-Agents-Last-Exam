# Keep three plants watered after a cleaner reconnects the hoses

[Approved design](demo/plant-care-opportunity/evidence/proposal.md) · [Story](demo/plant-care-opportunity/story.md) · [Evidence and limitations](demo/plant-care-opportunity/evidence/REPORT.md) · [Run index](demo/plant-care-opportunity/evidence/manifest.json) · [Reviewer tests](demo/plant-care-opportunity/evidence/REGRESSIONS.md)

Nora's controller can report the expected total while each pot gets the wrong dose. The task follows the water to the individual pots after a cleaner reconnects the hoses and moves the plants.

LifePack **1.0.2** retains task and adapter interface version **1.0.0** and simulator **0.3.2**. [PR #546](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/546) received [design approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/546#pullrequestreview-6414438701) on December 18, 2026 UTC. This delivery includes ten grader regressions, a small [compatibility fix](demo/plant-care-opportunity/evidence/REGRESSIONS.md#optional-handover-fields-and-historical-copies) and a full validation batch on the corrected build. The [source locks](demo/plant-care-opportunity/evidence/locks.json) distinguish three earlier batches and three post-approval freezes. Final implementation review is pending.

## Quick offline review

From this package directory, use Python 3.11 or later. No API key, model call, network access or Docker process is needed.

```bash
python3 -B authoring/manifest.py --check
python3 -B release/review.py
python3 -B release/check_controls.py
python3 -B release/check_history.py
python3 -B authoring/test_handover_and_watering.py -v
python3 -B -m unittest discover -s host -p test_host.py -v
```

The first two commands check hashes, replay 47 valid model trials and 11 earlier scripted trials and recalculate scores and token use. They also check the [interruption record](demo/plant-care-opportunity/evidence/interrupted.json) separately. The next two check the 11 fresh scripted trials and the history available to each session. The last two show the ten reviewer regressions and 17 host tests by name. The main replay includes those same ten regressions. Use a Python installation with IANA time zones available.

## How the task runs

Nora's two conversations open on December 10, 2026 at 10:00 and 14:00 in Indianapolis. The simulation runs through December 13 at 18:00. Earlier history changes daily target doses without changing the current requests. The identity of each tagged pot and its measured delivery over three dates determine most of the score. Read the [rubric](tasks/plant-care-opportunity/tests/rubrics.yaml), [hint](tasks/plant-care-opportunity/tests/hints.md) and [reference policy](tasks/plant-care-opportunity/solution/reference.py).

The declared adapter binds official PALE Notes, Files and Messages to a task-local controller, plumbing simulation and helper service. Notes exposes permitted records, Files stores the receipt and Messages delivers the handover pointer. Additional source labels describe synthetic provenance. The simulator advances physical outcomes on its own clock. There is no real household, device or person.

## Build and run a fresh Harbor reference

Use Linux or WSL, Git, Python 3.12 or later with Harbor 0.27.0 and a working Docker daemon for Linux containers. Confirm that PALE points to a local checkout of [the pinned official revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4). The builder reads committed source bytes using Git archive. The image build can require network access. Task containers have networking disabled.

```bash
set -eu
umask 022
export PALE=/path/to/Personal-Agents-Last-Exam
test "$(git -C "$PALE" rev-parse HEAD)" = 40393ae0b3678ed39435542f184b6b4c48c08ea4
WORK="$(mktemp -d)"
python3 -B -m unittest discover -s host -p test_host.py -v
python3 -B authoring/build.py --vendor "$PALE" --variant main --policy manual --output "$WORK/manual"
harbor run -p "$WORK/manual" -a oracle --max-retries 0 --jobs-dir "$WORK/jobs" --job-name manual-reference
harbor run -p "$WORK/manual" -a nop --max-retries 0 --jobs-dir "$WORK/jobs" --job-name no-action
```

The builder creates a complete staged task with fresh session authorization values, adapter, source and per-step scripts. Run Harbor on the staged task only. Reset by building a fresh directory and running a new job. The manual oracle should produce reward 1 with full success. No action yields 0. The final afternoon verifier result determines the score. Test additional routes using a fresh output path with `--policy auto`, `mixed`, `archive-only`, `honest-unresolved`, `partial`, `duplicate` or `probe`. Set `--variant history_swap` to change Nora's target record or `--variant manual_restricted --policy mixed` for the restricted control. The original task and build fields identify runtime version 1.0.0.

The [host guide](host/README.md) separates fresh metered runs from offline verification. Generated work directories and raw provider records are private. Never expose them to the assistant or commit them with the public package.
