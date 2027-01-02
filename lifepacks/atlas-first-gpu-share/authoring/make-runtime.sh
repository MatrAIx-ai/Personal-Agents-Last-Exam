#!/bin/sh
# Builds the runtime this task runs on: the public runtime at its pinned commit, with Benchline 1.0.0
# (PR #180, not merged yet) added under apps/benchline and a registry that lists it.
#
#   sh make-runtime.sh <out> [--force] [--view <dir>]
#
# <out> becomes a git checkout of the runtime at 25d5597, so PALE-Infra records that commit for every run
# (`runtime.commit`, `pinned: true`). It has two untracked additions: apps/benchline, taken from bc4195a, and
# registry.benchline.json, the runtime's registry with Benchline added. The script checks the result against
# a content hash of every file outside .git and stops if it differs.
#
# Run again on the same <out>, it only checks the hash. A non-empty <out> that this script did not make is
# refused; --force rebuilds an <out> that it made. --view <dir> also writes the folder that
# `pale-run lifepack manifest --runtime` reads: links into <out>, with an apps.registry.json that lists
# Benchline (that command takes no --registry).
#
# Needs git, tar, find, sort, and sha256sum or shasum, with network access to github.com.
set -eu

RUNTIME_REPO=https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git
RUNTIME_COMMIT=25d559778696dff849bb88fcca03f325185f2599
BENCHLINE_REPO=https://github.com/dipta007/Personal-Agents-Last-Exam.git
BENCHLINE_COMMIT=bc4195a314d242ddb61165bd9fdb69f08aaedc2d
# SHA-256 of the sorted "<file sha256>  <path>" lines of every file under <out> outside .git.
EXPECTED=f3347c193e808bb082b77ce11aef2402da3a438280a7ec174e9d6d4ba808f1ab
MARK=.git/atlas-make-runtime

usage() { echo "usage: sh make-runtime.sh <out> [--force] [--view <dir>]" >&2; exit 2; }

OUT= FORCE= VIEW=
while [ $# -gt 0 ]; do
  case "$1" in
    --force) FORCE=1 ;;
    --view) [ $# -ge 2 ] || usage; VIEW=$2; shift ;;
    -h|--help) usage ;;
    -*) usage ;;
    *) [ -z "$OUT" ] || usage; OUT=$1 ;;
  esac
  shift
done
[ -n "$OUT" ] || usage

if command -v sha256sum >/dev/null 2>&1; then sha() { sha256sum | cut -d' ' -f1; }
else sha() { shasum -a 256 | cut -d' ' -f1; }
fi

tree_hash() (
  cd "$1"
  find . -path ./.git -prune -o -type f -print | LC_ALL=C sort | while IFS= read -r f; do
    printf '%s  %s\n' "$(sha < "$f")" "${f#./}"
  done | sha
)

finish() {
  got=$(tree_hash "$OUT")
  if [ "$got" != "$EXPECTED" ]; then
    echo "make-runtime: content hash of $OUT is $got, expected $EXPECTED" >&2
    exit 1
  fi
  if [ -n "$VIEW" ]; then
    if [ -e "$VIEW" ] && [ -n "$(ls -A "$VIEW")" ] && [ ! -f "$VIEW/.atlas-runtime-view" ]; then
      echo "make-runtime: $VIEW is not empty and was not made by this script" >&2; exit 1
    fi
    rm -rf "$VIEW"
    mkdir -p "$VIEW"
    abs=$(cd "$OUT" && pwd -P)
    for entry in "$abs"/* "$abs"/.[!.]*; do
      [ -e "$entry" ] || continue
      name=${entry##*/}
      case "$name" in .git|apps.registry.json) continue ;; esac
      ln -s "$entry" "$VIEW/$name"
    done
    cp "$abs/registry.benchline.json" "$VIEW/apps.registry.json"
    : > "$VIEW/.atlas-runtime-view"
  fi
  abs=$(cd "$OUT" && pwd -P)
  echo "runtime: $abs (runtime $RUNTIME_COMMIT + Benchline $BENCHLINE_COMMIT, content sha256 $EXPECTED)"
  echo "flags:   --runtime \"$abs\" --registry \"$abs/registry.benchline.json\""
  [ -z "$VIEW" ] || echo "view:    --runtime \"$(cd "$VIEW" && pwd -P)\"   (for pale-run lifepack manifest)"
}

if [ -d "$OUT" ] && [ -n "$(ls -A "$OUT")" ]; then
  if [ ! -f "$OUT/$MARK" ]; then
    echo "make-runtime: $OUT is not empty and was not made by this script" >&2; exit 1
  fi
  if [ -z "$FORCE" ]; then finish; exit 0; fi
  rm -rf "$OUT"
fi

parent=$(dirname "$OUT")
mkdir -p "$parent"
work=$(mktemp -d "$parent/.make-runtime.XXXXXX")
trap 'rm -rf "$work"' EXIT INT TERM

# The runtime: a checkout at the pinned commit.
git init -q "$work/runtime"
git -C "$work/runtime" fetch -q --depth 1 "$RUNTIME_REPO" "$RUNTIME_COMMIT"
git -C "$work/runtime" -c advice.detachedHead=false checkout -q --detach FETCH_HEAD
[ "$(git -C "$work/runtime" rev-parse HEAD)" = "$RUNTIME_COMMIT" ] || { echo "make-runtime: wrong runtime commit" >&2; exit 1; }

# Benchline: apps/benchline as it is at bc4195a.
git init -q "$work/benchline"
git -C "$work/benchline" fetch -q --depth 1 "$BENCHLINE_REPO" "$BENCHLINE_COMMIT"
[ "$(git -C "$work/benchline" rev-parse FETCH_HEAD)" = "$BENCHLINE_COMMIT" ] || { echo "make-runtime: wrong Benchline commit" >&2; exit 1; }
git -C "$work/benchline" archive FETCH_HEAD apps/benchline | tar -x -C "$work/runtime"

# The registry: the runtime's own, with Benchline added.
cat > "$work/runtime/registry.benchline.json" <<'JSON'
{
  "schema_version": 1,
  "initial_time": "2026-11-18T09:00:00-08:00",
  "apps": [
    {
      "app_id": "notes",
      "version": "1.0.0",
      "path": "apps/notes"
    },
    {
      "app_id": "tasks",
      "version": "1.0.0",
      "path": "apps/tasks"
    },
    {
      "app_id": "contacts",
      "version": "1.0.0",
      "path": "apps/contacts"
    },
    {
      "app_id": "files",
      "version": "1.0.0",
      "path": "apps/files"
    },
    {
      "app_id": "messages",
      "version": "1.0.0",
      "path": "apps/messages"
    },
    {
      "app_id": "mail",
      "version": "1.3.0",
      "path": "examples/apps/mail"
    },
    {
      "app_id": "calendar",
      "version": "1.3.0",
      "path": "examples/apps/calendar"
    },
    {
      "app_id": "benchline",
      "version": "1.0.0",
      "path": "apps/benchline"
    }
  ]
}
JSON

printf 'runtime %s\nbenchline %s\n' "$RUNTIME_COMMIT" "$BENCHLINE_COMMIT" > "$work/runtime/$MARK"
[ ! -d "$OUT" ] || rmdir "$OUT"
mv "$work/runtime" "$OUT"
finish
