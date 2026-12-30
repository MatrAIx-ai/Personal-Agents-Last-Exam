# Recorded model client

The four scripted jobs use the Harbor CLI. The model sessions use the same PALE adapter builds via [pilot.py](pilot.py) and [codex_pale.py](codex_pale.py) on the host. The bridge starts an ephemeral CLI thread in an empty working directory and maps dots in PALE tool names to double underscores. It checks the signed-in account type, model and available tools. PALE MCP and the grading process run in different network-disabled containers. Agent-visible data and tools are recorded per run.

## Recover the exact task sources offline

From the repository root, choose a new directory. The restore command copies the frozen files, rebuilds the one-word control, and checks all original non-build hashes. It opens no session.

```sh
demo=lifepacks/room-b/demo/room-b-handoffs
export R="$(mktemp -d)/room-b"
export H="$R"
python3 -B "$demo/restore.py" "$R"
node scripts/lifepack/manifest.cjs "$R/v35/primary" --check
node scripts/lifepack/manifest.cjs "$R/v35/control" --check
```

The [screen lock](../locks/screen.json) pins the original sources. The pre-run manifests and README files in [inputs](../inputs) predate this evidence package. Release documentation and replay helpers were added after validation. The earlier [client pins](baseline.json) are the fields consumed by [batch.py](batch.py) from the previous screen lock. The build and batch scripts expect the directory layout produced by the restore command. The original fixture-generation scripts make.py and v35.py are preserved for provenance. The restore utility reinstates the single trailing blank line of v35.py and verifies the original digest. Restoring the frozen data skips generation entirely.

## Optional live reproduction

This section describes new model sessions and requires an authorized ChatGPT subscription, Docker and the locked Codex CLI 0.179.0 binary. It is separate from all delivery checks. A different CLI binary may have a different hash. New nonces, paths, image IDs and model outputs can differ. The build runs scripted controls on both histories before any model invocation.

```sh
bash "$R/build.sh" 35
```

To reproduce one fresh session, use `python3 -B "$R/v35/pilot.py" primary` after the build. The other cells are `control`, `primary-hinted` and `control-hinted`. Each writes to a new directory under `$R/v35/runs`. Use a separate restored directory for the original staged procedure. Its commands in order were `python3 -B "$R/batch.py" 35 screen`, then the same command with `hint` and finally `validate`. The original pilot gates stop on an unhinted success or failed hinted pilot. The final plan fixes twelve sessions before execution. Keep every attempt, including errors.

For the archived runs, [check.py](../../check.py) verifies the lock hashes, timestamps, actual prompts, served model, budget, observations, tool calls, swaps and grades without a login. [semantics.py](semantics.py) independently derives the approved samples and compares recorded transitions to both tables.
