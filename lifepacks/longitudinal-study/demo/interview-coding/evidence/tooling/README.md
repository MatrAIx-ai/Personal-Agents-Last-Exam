# Run tooling

How the model runs in `../runs/qualification-gemini-4-argon-*.tar.xz` are built, run and scored. Paths are relative to this folder.

**Build the Harbor tasks.** Prepare the pinned PALE sources, then compile the unhinted and hinted tasks from this package.

```sh
harbor-src/prepare-upstream.sh /path/to/PALE-checkout /tmp/pale-upstream
python3 -EB harbor-src/build.py /tmp/pale-upstream /path/to/pr310-root /tmp/build/compiled-unhinted --route main
python3 -EB harbor-src/build.py /tmp/pale-upstream /path/to/pr310-root /tmp/build/compiled-hinted --route main --hinted
```

`/path/to/pr310-root` is the folder that contains `lifepacks/longitudinal-study`.

**Start the judge.** The task container is offline. The container asks for a decision on a saved roster that cannot be read by rule, on each message to Tamsin and each piece of prose in a saved roster, and on the whole text of each roster the judge read (the F3 question). It writes a request for those exact bytes into an exchange folder and waits. `judge_service.py` answers from the host with the model judge (`tasks/interview-coding/tests/judge.py`) and records every call under `calls/` in the exchange folder. It needs `GEMINI_API_KEY`.

```sh
python3 -EB judge_service.py /tmp/exchange
```

**Make run copies and run.** `gemini-run-copy.py` mounts the exchange folder into the run copies. `gemini-launch.sh` runs one trial with the host-side Vertex client in `gemini-client/`. Set the cloud project in `ENDPOINT` in `vertex_agent.py` and sign in with `gcloud`.

```sh
python3 -EB gemini-run-copy.py /tmp/build /tmp/runs /tmp/exchange
./gemini-launch.sh /tmp/runs/gemini-unhinted /tmp/jobs unhinted-1
```

**Rescore.** `regrade.sh` scores a run's saved App state, read from its archive, with a compiled task's grader and the recorded judge decisions. It calls no model.

```sh
./regrade.sh /tmp/build/compiled-hinted ../judge-decisions.json ../runs/qualification-gemini-4-argon-hinted-1.tar.xz
```

**Replay a run through the judge.** `harbor-src/make-replay.py` extracts the rosters and replies a run saved. A task built with `--replay` has the scripted actor save them again, so that the container, the judge service and the verifier run as in a model run.

```sh
python3 -EB harbor-src/make-replay.py ../runs/qualification-gemini-4-argon-hinted-6.tar.xz /tmp/replay.json
python3 -EB harbor-src/build.py /tmp/pale-upstream /path/to/pr310-root /tmp/replay/compiled-hinted --route main --hinted --replay /tmp/replay.json
```

Make a run copy of it as above and run it with `harbor run -p <run copy> -a oracle`.
