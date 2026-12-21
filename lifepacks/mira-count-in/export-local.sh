#!/usr/bin/env bash
set -eu
src=$(cd "$(dirname "$0")";pwd)
repo=$(cd "$1";pwd)
out=$2
test ! -e "$out"
mkdir -p "$out"
for b in normal hinted;do
 set --
 if [ "$b" = hinted ];then set -- --hinted;fi
 node "$repo/scripts/lifepack/to-harbor.cjs" "$src/tasks/mira-count-in" --out "$out/$b" "$@"
 grep -q 'COPY music-views/' "$out/$b/environment/Dockerfile"
 test -s "$out/$b/environment/music-views/server.cjs"
 cat >>"$out/$b/task.toml" <<'TOML'

[[environment.mcp_servers]]
name = "music"
transport = "stdio"
command = "node"
args = ["/opt/music-views/server.cjs"]
TOML
done
