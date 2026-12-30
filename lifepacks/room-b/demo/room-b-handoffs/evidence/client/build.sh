#!/bin/bash
set -euo pipefail
q="$R/v$1"
s=scripts/lifepack
[[ -d "$q" ]] || python3 -B "$R/make.py" "$1"
cp "$R/build.sh" "$q/build.sh"
node "$s/manifest.cjs" "$q/primary"
if [[ ! -d "$q/control" ]];then python3 "$q/primary/demo/room-b-handoffs/control.py" "$q/ctrl-temp"
mv "$q/ctrl-temp" "$q/control"
fi
check() {
 local a=$1 j m dest flag n
 node "$s/manifest.cjs" "$q/$a" --check
 for j in '' '-hinted'; do
   dest="$q/builds/$a$j"
   flag=""
   if [[ "$j" != "" ]];then flag=--hinted;fi
   node "$s/to-harbor.cjs" "$q/$a/tasks/room-b-handoffs" --out "$dest" $flag > "$q/logs/$a$j-build.txt"
   docker build --iidfile "$dest/image.id" "$dest/environment" > "$q/logs/$a$j-image.log" 2>&1 || { tail -10 "$q/logs/$a$j-image.log";return 1; }
 done
 for m in reference opposite;do
   node "$s/local-run.cjs" "$q/builds/$a" --agent oracle --variant "$m" > "$q/logs/$a-$m.log" 2>&1 || { tail -16 "$q/logs/$a-$m.log";return 1; }
   tail -1 "$q/logs/$a-$m.log"
 done
 node "$s/local-run.cjs" "$q/builds/$a-hinted" --agent oracle --variant audio-first > "$q/logs/$a-hint.log" 2>&1 || { tail -16 "$q/logs/$a-hint.log";return 1; }
 tail -1 "$q/logs/$a-hint.log"
}
check primary & p=$!
check control & c=$!
rc=0
wait "$p" || rc=1
wait "$c" || rc=1
exit "$rc"
