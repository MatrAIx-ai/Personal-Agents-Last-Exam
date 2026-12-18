# Validation runs

`verify-node22.json` and `verify-node18.json` are the `app:verify` reports for App commit
`7a5b2ca5862b914ffbdf238230ae21c104b104c4` (43/43 checks each, package sha256 `c7cf49e2ac6f54ba…`). The package hash
covers `apps/morselog/`, so it changes once evidence files are added; the code it was computed over is identical.

How they and the CI-equivalent results in [`../README.md`](../README.md) were made, from a clean clone:

```sh
git clone <this repository> cand && cd cand && git checkout 7a5b2ca5862b914ffbdf238230ae21c104b104c4
BASE=2fab224d1a6fe66cf64ad4e5c1882ff47be5335a        # upstream/main, the branch's merge base

# public-runtime (22): selection, submissions, full suite
node runtime/ci/select-apps.cjs . $BASE              # {"full":false,"ids":["morselog"]}
node runtime/ci/verify-submissions.cjs . <out> $BASE # morselog: PASS
npm test                                             # 22/22 stages passed
npm run app:verify -- --app apps/morselog --output verify-node22.json

# public-runtime (18): the same in node:18-bookworm (v18.20.8). Git in the container needs
# `git config --global --add safe.directory /repo` because the mounted clone has another owner.
docker run --rm -v "$PWD:/repo" -w /repo node:18-bookworm bash -c \
  'git config --global --add safe.directory /repo && node runtime/ci/verify-submissions.cjs . /tmp/out $0 && npm test' $BASE

# base-runtime-compatibility: the base revision's validator against the candidate
git archive $BASE | (mkdir ../base && tar -x -C ../base)
node ../base/runtime/ci/verify-submissions.cjs . <out> $BASE   # morselog: PASS
```

GitHub's own runs of the three required checks on the PR head are the authoritative record.
