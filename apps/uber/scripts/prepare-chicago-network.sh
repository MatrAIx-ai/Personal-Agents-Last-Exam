#!/bin/sh
set -eu
task_script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
task_repo_root=$(CDPATH= cd -- "$task_script_dir/../../.." && pwd)
task_raw="$task_repo_root/.artifacts/uber/chicago-pilot"
task_image='ghcr.io/project-osrm/osrm-backend@sha256:855614a38f464b0558a2ad6eaa7cb8c139f39887da9b38b485ce453c6e6e6124'
test -s "$task_raw/chicago.osm"
case "${1:-build}" in
  build)
    docker run --rm --user "$(id -u):$(id -g)" --network none \
      --mount "type=bind,source=$task_raw,target=/data" "$task_image" \
      osrm-extract -t 4 -p /opt/car.lua /data/chicago.osm > "$task_raw/osrm-extract.log" 2>&1
    docker run --rm --user "$(id -u):$(id -g)" --network none \
      --mount "type=bind,source=$task_raw,target=/data" "$task_image" \
      osrm-partition -t 4 /data/chicago.osrm > "$task_raw/osrm-partition.log" 2>&1
    docker run --rm --user "$(id -u):$(id -g)" --network none \
      --mount "type=bind,source=$task_raw,target=/data" "$task_image" \
      osrm-customize -t 4 /data/chicago.osrm > "$task_raw/osrm-customize.log" 2>&1
    ;;
  serve)
    docker run --rm -d --name pale-uber-chicago-routing --user "$(id -u):$(id -g)" \
      --read-only --cap-drop ALL --security-opt no-new-privileges \
      --publish 127.0.0.1:5057:5000 --mount "type=bind,source=$task_raw,target=/data,readonly" \
      "$task_image" osrm-routed --algorithm mld -t 4 --max-table-size 100 /data/chicago.osrm
    ;;
  *) printf '%s\n' 'Usage: sh prepare-chicago-network.sh build|serve' >&2; exit 2 ;;
esac
