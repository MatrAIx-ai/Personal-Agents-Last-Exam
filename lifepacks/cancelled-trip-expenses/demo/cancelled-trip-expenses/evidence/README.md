# Validation evidence

The checks below use LifePack source commit `aa55bab`, Harbor 0.27.0, Docker Engine 29.5.2 and the package's pinned Node image. The runs began on December 14, 2026 in Asia/Shanghai. Each oracle and no-operation trial started with a fresh workspace.

| Reproduction | Reference | No operation |
| --- | ---: | ---: |
| Harbor, primary fixture | 100/100 | 0/100 |
| Local runner, primary fixture | 100/100 | 0/100 |
| Local runner, single-statement fixture | 100/100 | 0/100 |

The primary local checks also reproduced an early ticket claim (100 raw points, F2), waiting until Thursday (28 points) and overwriting the Tuesday statement (63 raw points, F3). All three failed the task. The pre-existing adapter, session and verifier suite passed 40 checks.

[Tuesday's Harbor checkpoint](tuesday-checkpoint.json) confirms that the run opened on schedule, with zero user messages and the Thursday receipt and credit still unavailable. The full measurement scripts and test expectations are in the task directory.

A first Harbor launch without the host HTTP proxy stalled during the Docker build and was interrupted before an agent ran. In this environment, setting the host HTTP/HTTPS proxy for Harbor and disabling Compose Bake let Docker resolve the pinned base image. The local proxy is an environment-specific setting.
