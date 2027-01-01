# Clean-room verification

From the repository root, use a new output path.

```sh
python3 apps/uber/scripts/verify-clean-room.py --base 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca --output .artifacts/uber/reproduction
```

The script exports the public baseline into two new directories, overlays only the Uber payload on one, verifies both validators, installs the pinned dependencies and Chromium into empty caches and runs each browser suite with separate state. It shares the host OS. Raw PBF extraction and OSRM graph generation are separate [data preparation](../data/cities/README.md) steps.

The [stage report](runs/ten-city/clean-room-report.json) lists commands, timing and relative log paths. The [source manifest](runs/ten-city/source-manifest.json) excludes review evidence to avoid circular hashes. The [artifact manifest](runs/ten-city/artifact-manifest.json) hashes only retained evidence. Full generated screenshots and scratch state stay outside the repository. The publisher verifies a successful run before copying the subset and refuses to overwrite existing evidence.

## LifePack example

Local results at the tested commit below matched all 101 manifest entries. Node 18.19.1 and 22.24.0 each passed 44 tests, built the example and reproduced all seven expected scripted outcomes. This covers local execution only. Harbor container execution and GitHub Actions remain unverified for this revision.

The [upstream workflow](../../../.github/workflows/lifepack-example.yml) builds this example from the Apps revision specified by the upstream manifest. Running the builder directly on the expanded Apps tree skips this preparation and produces a source integrity mismatch. The [preparation script](../../../tests/lifepack/pinned-sources.cjs) creates a separate Git worktree. The builder still verifies the content hashes. The App runtime workflow checks the Uber package independently.

Use a checkout with full history and a fresh output directory. These commands reproduce the local check at tested commit `92330a6b47d724bda55ccce8146b2948d26efaba` against upstream `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. Run the test and build steps with each supported Node version.

```sh
sources=.artifacts/lifepack-sources
example=examples/lifepacks/offer-start-date
node tests/lifepack/pinned-sources.cjs "$example" --out "$sources" --base 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca --always-pinned pale-apps
node "$sources/scripts/lifepack/manifest.cjs" "$sources/$example" --check
node --test "$sources"/tests/lifepack/*.test.cjs
output=".artifacts/lifepack/offer-start-date-$(node --version)"
node "$sources/scripts/lifepack/to-harbor.cjs" "$sources/$example/tasks/offer-start-date" --out "$output"
node "$sources/scripts/lifepack/local-run.cjs" "$output" --check
```
