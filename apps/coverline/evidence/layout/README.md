# Coverline layout measurement

The #319 tool processed zero eligible pairs. Its report gives an incomplete
result with no score. The [GUI evidence index](../../../../docs/validation/coverline-review/README.md#reference-layout)
records the N/A states and the proposed manual review. Open
[report/index.html](report/index.html) in a local browser to view the tool output.

The measurement lists omit justified N/A pairs, as specified in the
[GUI standard](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/40393ae0b3678ed39435542f184b6b4c48c08ea4/docs/gui-standard.md).
Regenerate this report with `scripts/layout_compare.py` from the
[#319 skill](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4/skills/env/skills/gui-layout-compare),
using `reference.json` and `candidate.json` in this directory.

[December review and ordered evidence](../../../../docs/validation/coverline-review/revision/README.md) includes the current comparisons and browser readbacks. The access limitations above still apply.
