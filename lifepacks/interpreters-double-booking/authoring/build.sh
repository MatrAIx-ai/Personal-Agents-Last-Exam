#!/usr/bin/env bash
# Run from a repository checkout with a new output path.
set -euo pipefail
umask 022
t=interpreters-double-booking
p="$PWD/lifepacks/$t"
r="$p/authoring/runtime"
mode=${2:-replay}
case "$mode" in replay|live) ;; *) exit 2;; esac
out=$(realpath -m "$1")
mkdir "$out"
cp -R "$r" "$out/client"
if [ "$mode" = replay ];then
 cp "$p/authoring/reference-reply.cjs" "$out/client/prepare_judge.cjs"
fi
for kind in plain hinted probe;do
 flags=()
 if [ "$kind" != plain ];then flags=("--$kind");fi
 node scripts/lifepack/to-harbor.cjs "$p/tasks/$t" --out "$out/$kind" "${flags[@]}"
 if [ "$kind" != probe ];then cp "$r/judge.json" "$out/$kind/tests/";fi
 image="localhost/pale599:$(date +%s)-$$-$kind"
 sed -i "/^\[environment\]/a docker_image = \"$image\"" "$out/$kind/task.toml"
 chmod -R a+rX "$out/$kind"
 podman build --quiet -t "$image" "$out/$kind/environment"
 podman image inspect "$image" --format '{{.Id}}' > "$out/$kind.id"
done
bash "$out/client/bind.sh" "$out" "$p/tasks/$t/tests/semantic.cjs"
diff -qr "$out/plain/tests" "$out/hinted/tests"
echo "$mode" > "$out/mode"
