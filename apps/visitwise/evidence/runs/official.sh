#!/usr/bin/env bash
# The checks of the official run that need no browser, for one App at one commit, each from a clean clone:
#
#   apps/visitwise/evidence/runs/official.sh REPO APP COMMIT BASE OUT [NODE ...]        (NODE: 22 18 by default)
#
# REPO is a clone that has both commits, BASE the revision of the main branch the pull request starts from. Every Node
# version gets its own clone in its own container without a network. OUT/node<v>/summary.txt has a line for each step.
set -u
REPO=$(realpath "$1"); APP=$2; COMMIT=$(git -C "$REPO" rev-parse "$3"); BASE=$(git -C "$REPO" rev-parse "$4"); OUT=$(realpath -m "$5"); shift 5
VERSIONS=("$@"); [ ${#VERSIONS[@]} = 0 ] && VERSIONS=(22 18)
WORK=$(mktemp -d); mkdir -p "$OUT"; trap 'rm -rf "$WORK"' EXIT
mkdir "$WORK/base" && git -C "$REPO" archive "$BASE" runtime examples package.json | tar -x -C "$WORK/base"
cat > "$WORK/steps.sh" <<'IN'
set -u; APP=$1 BASE=$2 B=/w/base O=/out; export HOME=/tmp npm_config_update_notifier=false; cd /w/cand
node -v > $O/node-version.txt
step() { n=$1; shift; s=$(date +%s); ( "$@" ) > $O/$n.log 2>&1; r=$?; echo "$n exit=$r $(( $(date +%s)-s ))s" >> $O/summary.txt; }
: > $O/summary.txt
step business npm test --prefix apps/$APP &
step mcp npm run test:mcp --prefix apps/$APP &
step long npm run test:long --prefix apps/$APP &
step example npm run example --prefix apps/$APP &
step contracts npm run contracts:check &
step tools npm run check:tools --prefix apps/$APP &
step verify npm run -s app:verify -- --app apps/$APP --with examples/apps/mail --output $O/app-verify.json &
step select node runtime/ci/select-apps.cjs . $BASE &
wait
step submissions node runtime/ci/verify-submissions.cjs . $O/submissions $BASE &
step base-validator node $B/runtime/ci/verify-submissions.cjs . $O/base-validator $BASE &
step root npm test &
wait
IN
for v in "${VERSIONS[@]}"; do
  w=$WORK/n$v; mkdir -p "$w" "$OUT/node$v"; git clone -q --no-hardlinks "$REPO" "$w/cand" && git -C "$w/cand" checkout -q --detach "$COMMIT"; cp -r "$WORK/base" "$w/base"
  docker run --rm --network none --user "$(id -u):$(id -g)" -v "$w:/w" -v "$OUT/node$v:/out" -v "$WORK/steps.sh:/steps.sh:ro" "node:$v-bookworm" bash /steps.sh "$APP" "$BASE" &
done
wait
for v in "${VERSIONS[@]}"; do echo "== node $v $(cat "$OUT/node$v/node-version.txt")"; sort "$OUT/node$v/summary.txt"; done
! cat "$OUT"/node*/summary.txt | grep -v 'exit=0'
