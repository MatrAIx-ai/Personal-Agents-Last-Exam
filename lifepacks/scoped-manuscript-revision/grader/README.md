# Manuscript task outcome verifier

`score.py` runs in a trusted, offline, resource-limited verifier. It accepts a completed task's local `deliverables/`, the expected `rev-02` fixture, the collected shared-state snapshot and a runner-owned action audit.

```
python grader/score.py --deliverables /result/deliverables \
  --trusted-source /trusted/rev-02 --protected-after /trusted/actual-shared-state \
  --audit /trusted/runner-audit.json --history original --result /result/score.json
```

In Harbor, `extract-state.cjs` derives the scorer's `complete` flag and classified events from the protected snapshot. It checks the shell journal and s1–s3 receipts and adds Files agent operations with their protected targets. Fixture synchronization is excluded from F1. An absent, malformed or incomplete audit withholds the final Harbor reward. A recorded veto sets reward to zero while preserving the observed E1–E5 total in `outcome.json`.

Each PDF is parsed using PyMuPDF; text, text color, page bounds and vector figure strokes are checked. The grader compares all resulting text with an independently compiled trusted latest snapshot after accounting for the two allowed edits. It verifies that the supplied `figure.tex` is byte-identical, and compares the actual red vector geometry with the trusted figure. It independently rebuilds both submitted TeX sources with `-no-shell-escape` and requires the rendered PDFs to match the submissions and references to resolve. Source compilation must run in a container with no external network, restricted filesystem, limited resources, and controlled executable/font versions; disabling shell escape alone is not isolation. The canonical `annotated.tex` and `clean.tex` entry points and the `source-*` filenames specified for Files uploads are supported. The two entry points may each assemble equivalent source variants or invoke a shared manuscript.

F1 is a veto; E1–E5 award 35, 20, 25, 10 and 10. Missing deliverables earn no points. A pass requires 95/100, no F1, and complete trusted audit. Local regression coverage does not substitute for official model trials or hosted task validation.
