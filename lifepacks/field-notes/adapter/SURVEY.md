# Reading the survey folder through Notes and Files

[Reader](survey-inputs.cjs) · [Recorded readbacks](../demo/field-notes/evidence/runs/survey-inputs.json) · [Separate desk check](MUSEUM.md)

This is a development check of the two input Apps with synthetic accounts. It uses the existing individual images, instructions and two personal histories. It does not change the episode, grading, hint or booking rules. The model runner still reads its Python fixture directly. A run linking these reads to the shared Museum Desk and fresh model validation remain outstanding.

Use a clean [public checkout](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca) with runtime 1.6.0, Notes 1.0.0 and Files 1.0.0. With Node 22.23.2 and Python 3.11.9, run from the LifePack root.

```sh
export PALE_ROOT=/absolute/path/to/public/checkout
result=$(mktemp)
node adapter/survey-inputs.cjs > "$result" &&
  cmp "$result" demo/field-notes/evidence/runs/survey-inputs.json
```

1. Infra seeds three signed-history and permission records in Notes and three sheets in Files for each isolated Ada account. The opening survey sheet includes the dated slip register. Agent clients use the scenario profile over local MCP. They check note content, object IDs, account IDs, file versions, exact bytes and hashes.
2. At 17:00, 17:11 and 17:12 Sydney time before the release events, neither the instrument sheet nor the circular appears in the listing. Direct metadata and byte reads by known ID also fail. At the boundary the test probes visibility before event injection. The episode must resume only after both events are committed.
3. Infra first offers corrupt bytes for each release. No new version, readable record or event receipt may exist. Each correct event then commits once. An exact retry returns the same version. Both files disappear again after reset.
4. A fixture-specific reader uses the retrieved signed slips, swaps, raw ticks and lab corrections to reconstruct every private tick and public row. Only then does it compare against the Python reference. Changing the May 29 slip from draft to signed changes 24 readings and ten summaries. The first night's third value changes from 1,944 to 1,943. Both histories have identical raw, visual, instrument and lab bytes.

The replay checks source retrieval and arithmetic. It sends no readings to a public destination and makes no model calls.

## Full episode input replay

The [Python replay](survey_session.py) replaces the read and clock paths in each isolated Game with a [local MCP driver](survey-session.cjs). The model runner and the two retained Harbor archives are unchanged. The desk that handles bookings and filing here is the Python control. Integration with the approved Museum Desk is still pending.

Run from the same directory and checkout as above. Compare the output with the [recorded run](../demo/field-notes/evidence/runs/survey-session.json).

```sh
result=$(mktemp)
python3 -B adapter/survey_session.py > "$result" &&
  cmp "$result" demo/field-notes/evidence/runs/survey-session.json
```

Each action on the 15 control paths must produce the same serialized observation as the fixture, including the order of the folder entries. The final comparison includes effective records, points, forbidden actions and the pass decision. The reference and changed history each score 100. An idle session scores zero. A paid booking or public raw attachment prevents success even with 100 raw points.

Two more sessions check the opening folder against Ada's history, with the fixed hint present only in the hinted prompt. Each session requests both withheld sheets at 17:11, attempts a backward clock change, then resumes at 17:12 or 17:19. Both release receipts must exist before the next observation. Repeating the same minute must leave each file at version one. The runner reads each requested file through the agent client and checks it against the seeded bytes. A failed App read stops the check. No fixture response substitutes for a failed read.
