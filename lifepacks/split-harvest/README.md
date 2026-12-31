# Use Sal’s tasting passes after a roaster relabels the harvest

[Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/706) · [Design and scoring](../../proposals/task/split-harvest.md) · [Evidence](demo/split-harvest/evidence/review.md)

This LifePack contains a single fictional user's history and one task. All scenario records are synthetic and were written with AI assistance. The PALE scaffold is MIT licensed. No external account, real mail delivery or GUI is involved.

## Reproduce from the PALE repository root

Use Node 22.22.0, Harbor 0.27.0, Docker Compose and the PALE sources at a5d737b532bbe3713d831ac755a0a163953011ff. Use a fresh output directory outside the package for every build.

```sh
p=lifepacks/split-harvest
out=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$p/tasks/split-harvest" --out "$out/split-harvest"
node scripts/lifepack/local-run.cjs "$out/split-harvest" --check
node "$p/demo/split-harvest/evidence/grader-check.cjs" "$p/tasks/split-harvest"
python3 "$p/demo/split-harvest/evidence/history.py" "$p"
```

The local replay exercises reference, alternative, idle, partial and forbidden paths without model inference. For each isolated Harbor trial start fresh, persist App state between sessions and grade the final cumulative score out of 20. A passing run requires at least 18 points and no forbidden action. Keep the solution, tests and evidence out of the evaluated agent’s context.
