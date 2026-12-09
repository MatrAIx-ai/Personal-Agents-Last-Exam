# Run tooling

How the model runs in `../runs/qualification-gemini-4-argon-*.tar.xz` were built, run and rescored. Paths are relative to this folder.

**Build the Harbor tasks.** Prepare the pinned PALE sources, then compile the unhinted and hinted tasks from this package.

```sh
harbor-src/prepare-upstream.sh /path/to/PALE-checkout /tmp/pale-upstream
python3 -EB harbor-src/build.py /tmp/pale-upstream /path/to/pr310-root /tmp/build/compiled-unhinted --route main
python3 -EB harbor-src/build.py /tmp/pale-upstream /path/to/pr310-root /tmp/build/compiled-hinted --route main --hinted
```

`/path/to/pr310-root` is the folder that contains `lifepacks/longitudinal-study`.

**Make run copies and run.** `gemini-run-copy.py` adds the bounded roster-review wait (`live_interpret.py`) and the operator mounts. `gemini-launch.sh` runs one trial with the host-side Vertex client in `gemini-client/`; set the cloud project in `ENDPOINT` in `vertex_agent.py` and sign in with `gcloud`.

```sh
python3 -EB gemini-run-copy.py /tmp/build /tmp/runs /tmp/operator
./gemini-launch.sh /tmp/runs/gemini-unhinted /tmp/jobs unhinted-1
```

**Transcribe rosters.** When a saved roster cannot be read by the frozen interpreter, the run waits. `operator.py wait /tmp/operator` prints the roster; `tx.py /tmp/operator <sha-prefix> "<note>"` records a transcription bound to the roster's SHA-256 (the compact input format is described in `tx.py`).

**Rescore.** `regrade.sh` rescores a run's final state, read from its archive, with a compiled task's grader and the recorded transcriptions:

```sh
./regrade.sh /tmp/build/compiled-hinted ../transcriptions.json ../runs/qualification-gemini-4-argon-hinted-1.tar.xz
```
