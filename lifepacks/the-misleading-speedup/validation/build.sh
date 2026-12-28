set -euo pipefail
umask 022
here=$(cd "$(dirname "$0")" && pwd)
repo=$(realpath "$1")
work=$(realpath "$2")
pack=$repo/lifepacks/the-misleading-speedup
task=$pack/tasks/the-misleading-speedup
cd "$work"
node "$repo/scripts/lifepack/manifest.cjs" "$pack" --check
for kind in plain hinted;do
 flags=()
 if [[ "$kind" == hinted ]]; then flags+=(--hinted);fi
 node "$repo/scripts/lifepack/to-harbor.cjs" "$task" --out "$work/$kind" "${flags[@]}"
 cp "$here/judge.json" "$kind/tests/judge.json"
 chmod -R a+rX "$kind"
 img=localhost/pale600:v46-$SLURM_JOB_ID-$(printf %s "$work" | sha256sum | cut -c1-12)-$kind
 sed -i "/^\[environment\]/a docker_image = \"$img\"" "$kind/task.toml"
 podman build --quiet -t "$img" "$kind/environment" > "$kind.image"
done
bash "$here/bind.sh" "$work" "$task/tests/semantic.cjs"
diff -qr plain/tests hinted/tests
node "$pack/authoring/discovery.cjs" "$work/plain" "$work/hinted" > discovery.json
find plain hinted -type f -print0 | sort -z | xargs -0 sha256sum > build.sha256
(cd "$here" && sha256sum *.sh *.py *.cjs *.json requirements.txt) > settings.sha256
echo READY
