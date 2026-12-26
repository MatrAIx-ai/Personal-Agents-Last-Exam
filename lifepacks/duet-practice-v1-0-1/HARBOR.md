# Harbor execution

Use Linux, Docker, Node 22, Git, Python 3.12 and Harbor 0.27.0. Activate the Harbor Python environment before running these commands from the LifePack root. Set PALE_GIT to a checkout at the [pinned commit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4). Choose fresh directories outside the package for every invocation. The first container build may need access to the pinned image and dependencies.

## Verification without model charges

Use a clean source archive to avoid line-ending changes from a working tree. Both Python commands below exercise the actual Apps using Node. The replay checks every retained trial from both batches. App audit receipt times are the only fields excluded from the world-state comparison on re-execution.

```bash
test "$(git -C "$PALE_GIT" rev-parse HEAD)" = 40393ae0b3678ed39435542f184b6b4c48c08ea4
CORE_ROOT=$(mktemp -d)
git -C "$PALE_GIT" archive HEAD apps.registry.json runtime apps examples/apps examples/registry.json scripts/lifepack LICENSE package.json | tar -x -C "$CORE_ROOT"
python -B adapter/test_core.py --vendor "$PALE_GIT" --evidence "$CORE_ROOT/verify-core"
python -B release/review.py --core "$CORE_ROOT"
```

For the Docker commands, create the build inside a private directory with readable solution files for the Oracle user. Open a shell with the Harbor Python environment active, and confirm that the Docker daemon is available.

```bash
umask 022
WORK=$(mktemp -d)
python -B authoring/harbor_f1.py --vendor "$PALE_GIT" --evidence "$WORK/controls" --jobs 4
python -B release/reproduce_harbor.py --vendor "$PALE_GIT" --work "$WORK/replay"
```

The first Python command runs four isolated scripted Docker jobs. Compare the reference with the same trajectory plus a rejected USD 12 engineer order. Their files, playback and delivery records must agree while their full-pass results differ. The remaining controls omit parking or do nothing. The second Python command replays two recorded main trials without inference. Compare the afternoon results in the new work directory to [the two recorded outcomes](demo/duet-practice/evidence/recorded-replay.json). The two-case replay always reports an incomplete eight-job plan. Its token counters refer to recorded responses. See the [control evidence](demo/duet-practice/evidence/controls-f1/summary.json).

Run a single public reference trial with these commands. Keep the temporary parent private and ensure the Oracle user inside the container can read the mounted solution directory.

```bash
WORK=$(mktemp -d)
umask 022
python -B authoring/build.py --vendor "$PALE_GIT" --output "$WORK/task"
harbor run -p "$WORK/task" -a oracle --jobs-dir "$WORK/jobs" --job-name duet-oracle --max-retries 0
```

To reproduce the eleven scripted cases in an isolated directory, use the following commands.

```bash
WORK=$(mktemp -d)
(
  umask 022
  python -B authoring/harbor_controls.py --vendor "$PALE_GIT" --output "$WORK/jobs-data" --evidence "$WORK/verified" --jobs 4
  python -B authoring/review_harbor.py "$WORK/verified"
)
```

## New metered study

The following command makes billable requests. Set OPENAI_API_KEY only on the host. Never include credentials or unfiltered run files in a submission. Each of eight independent jobs starts at 09:00, ends its first conversation, and resumes shared world state at 14:00 in a fresh conversation. The 10:00 and 15:00 events run inside the simulator. The fixed source hint appears only at the 09:00 opening of the two hinted jobs.

```bash
WORK=$(mktemp -d)
python -B release/reproduce_harbor.py --vendor "$PALE_GIT" --work "$WORK/live" --live
```

The host writes the frozen contract, attempt inventory, job records, request and response files, states, summary and digests under the new work area. Keep all attempts. Check each terminal reward and full-success flag, then report the six unhinted trials together and the two hinted trials separately. No model output is assumed deterministic. The standalone host diagnostics in [host/README.md](host/README.md) are optional and separate from this Harbor batch.
