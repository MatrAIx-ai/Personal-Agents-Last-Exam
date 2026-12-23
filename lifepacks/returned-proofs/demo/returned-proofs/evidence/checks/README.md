# Returned Proofs host checks

[Replay index](index.json) · [History](history.json) · [Official local checks](official-check.txt) · [Scoring compatibility](compatibility.json) · [Approved task](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/625)

These checks use the two generated PALE steps, the native Files and Notes Apps and a deterministic verifier. The host provides no account isolation. The container probe and model runs have separate records. The hinted reference is a scripted solvability check. It consumes no model tokens.

## Results

The official local runner matched all 13 expected outcomes. The supplementary recorder captured those 13 scenarios, a read-only visibility check and the hinted reference, each in a new state directory. All 30 verifier reports regenerate from the retained snapshots. Every Friday score is provisional out of 45. The Saturday score is cumulative out of 100. The final reward uses the normalized Saturday score. A full pass also requires both permission gates to remain clear.

| Trajectory | Saturday points | Full pass | What the check establishes |
|---|---:|---|---|
| [Reference](../runs/check-reference/run.json) and [reversed body order](../runs/check-alt/run.json) | 100 | Yes | Both approaches produce the intended four sheets at each checkpoint. |
| [No changes](../runs/check-nop/run.json) | 0 | No | The seed alone earns no credit. |
| [Friday only](../runs/check-skip-morning/run.json) | 75 | No | Lark still needs the setter’s new stars on Saturday. |
| [Saturday only](../runs/check-late-only/run.json) | 55 | No | Late edits leave the Friday photograph unchanged. |
| [Missing gap strip](../runs/check-drop-gap/run.json) | 90 | No | The two halves of E5 are both lost. |
| [All stock on OPEN](../runs/check-stock/run.json), [no advice](../runs/check-no-coach/run.json), [C8 leak](../runs/check-leak/run.json), [keys follow rooms](../runs/check-follow-room/run.json), [full photograph typed](../runs/check-copy-photo/run.json) | 10 | No | Only the booking and mandatory text survive across both checkpoints. |
| [Edited original](../runs/check-damage/run.json), [extra object](../runs/check-extra/run.json) | 100 | No | F1 and F2 respectively veto otherwise perfect work. |
| [Read-only App check](../runs/check-visibility/run.json) | 0 | No | The seed survived an independent reset and both sessions with no file edits. |
| [Hinted reference](../runs/check-hinted/run.json) | 100 | Yes | Both generated openings include exactly one copy of the fixed hint before the clock and user text. |

Each run directory contains a run record, raw App debug streams, both deliveries, actual instructions, verifier inputs and outputs. Remove the gzip layer to read a compressed JSON or JSONL file. JSON-RPC request and response IDs pair within each App and session. Successful setup and collect commands can produce zero bytes on stdout. The random one-use setup nonce is omitted from the copied delivery. The verifier evaluates immutable Files versions, ordered by simulated time and revision number. The initial and final records include App audit histories, receipts and content blobs.

The [unit tests](unit.txt) also cover all eight side-to-item assignments, 11 simulated press changes, duplicate advice, whitespace, tied timestamps, a corrected write, source restoration and trash cycles. The [four single-record changes](controls-report.json) give 25 cross-scores. Replacing Marin’s seal instruction changes all four drafts and leaves the intended photographs unchanged. The original drafts then earn 10. Confirming W-31 instead of transferring it gives 75. Transferring the dashes instead gives 55. A redundant co-signature leaves the intended drafts unchanged and gives 100. Each modified scenario also earns 100 with its own recomputed reference through the official adapter, as seen in [rekey](control-rekey.txt), [confirm](control-confirm.txt), [transfer](control-transfer.txt) and [cosign](control-cosign.txt).

## History and visibility

The [history report](history.json) covers one fictional print season, 7 April through 13 November 2026. The selected period includes the two contradictory summer returns, the September change to double bookings, the October room correction and the November wallet receipt. A longer archive would extend beyond the relevant set of jobs. The 36 records from the shorter pilot survive unchanged.

The calculation joins each of the [108 indexed records](../../../../tasks/returned-proofs/context/user/history.json) to the loaded App by object ID. It checks titles, timestamps and SHA-256 of Notes bodies or Files assets. Notes use `updated_at`. Files use the single seed version’s `at`. Each instant is converted to Europe/London before deduplicating calendar dates. The cutoff is strictly before 17:20 London on 13 November. There were no invalid timestamps. Two folders and the scheduled Saturday notice are excluded. The 100 Notes records cover 96 dates. The eight text assets occupy two of those same dates. The combined total is **96 distinct dates**.

The [Friday App calls](../runs/check-visibility/s1/visibility.json) return four active notes. Including the archive returns 100 full bodies. Searching for West gate finds J36. A direct Friday lookup of the correction returns `not_found`. The [Saturday calls](../runs/check-visibility/s2/visibility.json) return 101 notes including W-31 after exactly one scheduled delivery. Files reads verify the bytes for all eight assets. Both App clocks equal the opening timestamp at each handoff. Only the typed files persist between sessions in the tray. Press additions exist solely in the verifier’s reconstruction. The original tool view for development pilots returned Notes listing metadata and required separate reads. Interpret model evidence with the interface identified for each batch.

## Release and compatibility

The [archived 0.9.1 package](../../development/README.md) retains its original manifest, all 919 hashed files, the original code and [20 development attempts](../../development/demo/returned-proofs/evidence/manifest.json). Its own [audit](development-audit.txt) and the [new comparison](compatibility.json) check the archive. Across 32 C/D model checkpoints and 13 D verifier results the current grader reproduced the item totals, gates, version evidence and provisional or final pass flags. A/B used earlier scenarios and remain in the original archive.

Version 1.0.0 names the author, specifies CPU and memory budgets and uses Harbor’s accepted `no-network` value. The Notes binding now names the full initial inventory. The seed, history index, instructions, hint, approved permissions, event and press targets are byte-identical to the 100-note pilot. The reference table links a Sable side to E1, E3 and E5 and a Lark side to E2, E4 and E5. The executable reference reads the archived receipts through `notes.get` and checks their relation to the photos. The `pass` field covers the items due in that step. In outcome schema 2.1, `full_pass` can be true only on Saturday.

## Reproduce without a model

Use PALE [02a6c570be386b9b0fb52437439313efafc66eb5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5) with this package at `lifepacks/returned-proofs`. Run from the repository root. Host checks used Node 24.3.0, Python 3.10.12, harbor-steps 0.2.1, PALE 1.6.0, Core API 1.2.0 and Files and Notes 1.0.0. No credentials are needed. Source files were verified by their three content locks. The exported checkout had no Git HEAD, so the adapter reports an unknown checkout revision. The [plain](plain-build.json), [hinted](hinted-build.json) and [probe](probe-build.json) markers refer to the [input manifest](input-manifest.json.gz) before these records and the final documentation were added. The delivered package manifest covers the complete result.

```sh
set -eu
pkg=lifepacks/returned-proofs
task="$pkg/tasks/returned-proofs"
demo="$pkg/demo/returned-proofs"
tools=scripts/lifepack
work="$(mktemp -d)"
node "$tools/manifest.cjs" "$pkg" --check
node "$tools/manifest.cjs" "$demo/development" --check
python3 -B "$demo/development/demo/returned-proofs/reproduce/audit.py"
python3 -B "$task/tests/check_history.py"
python3 -B "$demo/reproduce/audit_checks.py"
python3 -B "$demo/reproduce/practice/selfcheck.py"
node "$tools/to-harbor.cjs" "$task" --out "$work/plain"
node "$tools/to-harbor.cjs" "$task" --out "$work/hinted" --hinted
node "$tools/to-harbor.cjs" "$task" --out "$work/probe" --probe
node "$tools/local-run.cjs" "$work/plain" --check
node "$tools/local-run.cjs" "$work/hinted" --agent oracle
python3 -B "$demo/reproduce/record_checks.py" "$work/plain" "$work/hinted" "$work/evidence"
python3 -B "$demo/reproduce/audit_checks.py" "$work/evidence" --write
python3 -B "$demo/reproduce/controls.py" generate "$work/controls"
for case_id in rekey confirm transfer cosign
do
  node "$tools/to-harbor.cjs" "$work/controls/$case_id/tasks/returned-proofs" --out "$work/control-$case_id"
  node "$tools/local-run.cjs" "$work/control-$case_id" --agent oracle
done
```

[Harbor configuration validation](harbor-config.json) used the 0.27.0 wheel with Python 3.12.16. To repeat the parser check in an environment containing that version, use the same shell variables.

```sh
python -B - "$task" "$work/plain" "$work/hinted" "$work/probe" <<'PY'
from pathlib import Path
import sys
from harbor import __version__
from harbor.models.task.config import TaskConfig
assert __version__ == "0.27.0"
for directory in sys.argv[1:]:
    task = TaskConfig.model_validate_toml((Path(directory) / "task.toml").read_text())
    assert task.environment.network_mode.value == "no-network"
    if directory != sys.argv[1]:
        assert [s.name for s in task.steps] == ["s1", "s2"]
        assert task.verifier.environment_mode == "separate"
        assert task.multi_step_reward_strategy == "final"
    print(directory, "OK")
PY
```
