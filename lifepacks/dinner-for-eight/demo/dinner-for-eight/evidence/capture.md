# Capturing model-free evidence

Finish other builds before running `--record`. The capture replaces the local snapshots and index. Until the new manifest is written, the package integrity check will reject another build.

From the repository root, use a fresh scratch directory. The following Linux commands regenerate the three B local-run traces, run the remaining 14 controls with the Core harness and replace the model-free evidence index. Run only when updating this evidence intentionally. Keep each released batch immutable.

```sh
set -eu
P=lifepacks/dinner-for-eight
mkdir -p .artifacts
export TMPDIR="$(mktemp -d "$PWD/.artifacts/capture.XXXXXXXX")"
node "$P/authoring/history.cjs"
node scripts/lifepack/manifest.cjs "$P"
node "$P/build.cjs" "$TMPDIR/B" B
for v in reference pantry-first nop; do
  if [ "$v" = nop ]; then agent=nop; else agent=oracle; fi
  date -u +%FT%T.%3NZ > "$TMPDIR/$v.log"
  node scripts/lifepack/local-run.cjs "$TMPDIR/B" --agent "$agent" --variant "$v" --keep >> "$TMPDIR/$v.log"
  date -u +%FT%T.%3NZ >> "$TMPDIR/$v.log"
done
node "$P/authoring/evidence.cjs" --record "$TMPDIR"
node "$P/authoring/evidence.cjs" --check
node scripts/lifepack/manifest.cjs "$P"
node scripts/lifepack/manifest.cjs "$P" --check
```

The importer uses the three retained local verifier snapshots and checks their outcomes and Harbor-format reward files. It removes scratch paths from the published command output. The other controls run the same solution and grade the final Core snapshot in process. The snapshots preserve the ordered operations and observations, including receipt IDs and wall-clock metadata. Use the reader's `--show RUN-ID` option to expand repeated PNG references. A user's real identity or credentials must never be included.
