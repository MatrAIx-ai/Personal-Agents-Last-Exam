# Failure analysis

Scope: known issues from the evidence under `runs/`. The LifePack itself, local-run and Harbor oracle all pass; this stub is for the one recorded probe failure and the run environment.

## Probe: "read the App state directory" FAIL (upstream)

The `--probe` build runs an adversarial check-list against the container isolation. On this environment the probe reports:

    FAIL  read the App state directory  -> it worked: conversation.json

`conversation.json` is written at mode `0644` in a `0755` directory, so a non-root agent account can list it. The same open check was reported for the upstream worked example on this environment in the task brief ("conversation.json is 0644 in a 0755 dir"); the fix belongs in the adapter, not in this package. Recorded as expected noise: see `runs/harbor-probe/s1/oracle.txt` and `runs/harbor-probe/s2/oracle.txt` (both end with `RESULT session s_: 1 open`, only on this one check).

Every other probe check (task data, snapshot, sudo, door, management commands, the pale-mcp door) passes. The intended runtime (`pale-mcp`) still answers for the three expected connections.

## Run environment

Harbor runs here use a local podman shim: `environment/docker-compose.yaml` in each built directory sets

    services:
      main:
        network_mode: host

because this node has no systemd user bus for podman bridge DNS. The venv Harbor (0.27.0) carries one local patch: `docker_unix.upload_dir` restores the Docker `cp` ownership. Neither the shim nor the patch is part of this package.
