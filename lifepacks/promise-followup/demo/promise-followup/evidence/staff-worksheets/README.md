# Staff worksheet acceptance checks

The [reviewed change](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/660#pullrequestreview-6542821298) reduces manual allocation from 192 decisions to 24. The assistant still sends two personal texts, protects the crew channel and identifies the collector from Mara's history. The five sessions, charges, deadlines, rubric weights and hint are unchanged.

## What the records establish

Each attachment contains all 64 original rows and the complete limits. The staff worksheet identifies the open rows by one-based position, gives their six values and shows the 56 placed letters in a template. For each group, subtract the 14 placed rows from the limits. The first three differences give the remaining capacities. The last three, floored at zero, give remaining minimum requirements. Staff records leave two openings in each group. No reference assignment is loaded into the Agent workspace.

| Field | Ordinary record in Files | Balanced completions checked | Accepted | Interchangeable rows |
| --- | --- | ---: | ---: | --- |
| Hire loads | [bags.txt](../../../../tasks/promise-followup/environment/workspace/files/assets/bags.txt) | 2,520 | 2 | 3 and 10 |
| Inspection checks | [checks.txt](../../../../tasks/promise-followup/environment/workspace/files/assets/checks.txt) | 2,520 | 2 | 5 and 13 |
| Sales | [consignments.txt](../../../../tasks/promise-followup/environment/workspace/files/assets/consignments.txt) | 2,520 | 2 | 10 and 36 |

[Worksheet results](worksheets.json) cover all 7,560 balanced completions. For each, the [desk](../../../../tasks/promise-followup/environment/task-apps/wardrobe/plugin.cjs) checks residual capacities and the [scorer](../../../../tasks/promise-followup/tests/rail.cjs) independently sums every original row. Both accepted exactly the two encodings above. Swapping the two identical open rows leaves the numerical allocation unchanged. Increasing one already placed row in the verifier's memory invalidated the full total even though the desk still accepted the letters. No fixture file was modified by this test.

The Agent MCP test submitted an altered staff row, an unbalanced assignment and an over-limit assignment on each sheet. All nine requests failed without changing the desk data or version. A valid alternative committed once on hire and once on dispatch. Replaying each request returned the original ID. The optional sales preview was unavailable before the audit, then checked the alternative without a write. The final private note is checked with or without preview. Reloading the seed restored the initial desk.

## Reproduction

These checks used the [original paired pilot commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/db49fd92bb0fe1023d2c0260e70e6c6c3632f079/lifepacks/promise-followup). Use that version for the 72 input digests below. The subsequent [matcher correction](../pair-v0.2.0/README.md) changes one verifier file. It leaves the worksheet rules and data intact.

Use Node 22.23.2 and the [package setup](../../../../README.md#run-the-checks) with [adapter ef938d7](https://github.com/lindicaphxag-tech/Personal-Agents-Last-Exam/tree/ef938d72ab449c725f0bee40ca016938a3c288c9/scripts/lifepack) and [runtime 43bb3f3](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime). Run these commands from the package root. The local runner uses the actual MCP services in temporary directories without a model. The [task file digests](task-files.json) cover the 72 inputs including the workspace, grader, reference and hint. The package manifest also covers the documentation, authoring tools and evidence, which can change independently of those inputs.

```bash
N=demo/promise-followup/evidence/staff-worksheets
python3 - "$N/task-files.json" <<'PYTHON'
import hashlib, json, pathlib, sys
root = pathlib.Path("tasks/promise-followup")
actual = {str(p): hashlib.sha256(p.read_bytes()).hexdigest()
          for p in root.rglob("*") if p.is_file()}
assert actual == json.loads(pathlib.Path(sys.argv[1]).read_text())
PYTHON
node authoring/worksheets.cjs
node authoring/check-worksheets.cjs "$B" | cmp - "$N/worksheets.json"
node "$S/local-run.cjs" "$B" --check | cmp - "$N/local-run.txt"
node "$S/local-run.cjs" "$B" --agent oracle --keep > "$D/kept.txt"
R=$(sed -n 's/^kept: //p' "$D/kept.txt")
PALE_ROOT="$B/environment/pale" node authoring/controls.cjs \
  "$R/collect/state.json" "$B/tests/rubrics.json" | cmp - "$N/controls.json"
node "$S/local-run.cjs" "$D/hinted" --agent oracle
```

The [reference trace summary](reference.json) gives 42, 75, 75, 75 and 100 across the five openings. The [16 snapshot controls](controls.json) include a one-record reversal. Retaining Mika after the change costs 33 points. Updating the filing, both reports and the closing book for Nia restores 100. They also test denied delivery, minute boundaries and corrected claims, with a separate set of 25 statement checks. The [previous feasibility study](../eight-open/README.md) and [previous pilot](../pilot-review.md) document the earlier design. The local reference, no-op and mutation checks are separate from model pilots and formal qualification.
