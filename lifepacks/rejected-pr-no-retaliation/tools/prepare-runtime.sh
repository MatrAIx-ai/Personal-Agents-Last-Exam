#!/bin/sh
# Install the task's registry and Apps in a fresh private copy of Core.
set -eu
infra=${1:?runner checkout after setup.sh}
task=${2:?prepared task}
dest=${3:?new runtime directory}
revision=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["commit"])' "$infra/runner/runtime.lock.json")
test ! -e "$dest"
git clone -q --no-hardlinks "$infra/.upstream/runtime" "$dest"
git -C "$dest" checkout -q --detach "$revision"
cp -R "$task/environment/runtime-apps" "$dest/task-apps"
cp "$task/environment/registry.json" "$dest/apps.registry.json"
