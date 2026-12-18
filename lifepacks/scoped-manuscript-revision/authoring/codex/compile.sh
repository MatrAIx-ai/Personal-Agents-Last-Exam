#!/usr/bin/env bash
set -euo pipefail

output=$1
package=lifepacks/scoped-manuscript-revision
source_root=$(git rev-parse --show-toplevel)
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
git -C "$source_root" archive HEAD "$package" | tar -x -C "$stage"

fetch_snapshot() {
  local revision=$1
  shift
  git -C "$stage/repo" fetch --quiet --no-tags --depth=1 \
    https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$revision"
  git -C "$stage/repo" archive FETCH_HEAD "$@" | tar -x -C "$stage"
}

git init --quiet "$stage/repo"
fetch_snapshot 89cae2cabb11ef02b4e271fb3bf7f8ffcb3cd756 scripts/lifepack
fetch_snapshot 0456db585e972581400709a81d501397f8e70858 runtime package.json LICENSE
fetch_snapshot 2c207b0a8f3e150f19c3f0f6365fc208cda79f5d apps examples/apps apps.registry.json examples/registry.json
node "$stage/$package/authoring/build.cjs" "$output/unhinted"
node "$stage/$package/authoring/build.cjs" "$output/hinted" --hinted
