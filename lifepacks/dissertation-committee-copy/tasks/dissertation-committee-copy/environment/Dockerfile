# Not used by the validation runs. This task runs on the package's own runner (runner/run.cjs), which loads
# workspace/ into the public runtime on the host and starts the agent in an isolated Apptainer container per session
# (runner/claude-code.cjs): image docker://nvidia/cuda:12.2.0-base-ubuntu22.04, Ubuntu 22.04.3, pinned by its local
# SIF digest in README.md. The shared Harbor adapter does not yet support scheduled check-ins or conditional world
# events; when it does, this file will hold the adapter's image, like examples/lifepacks/offer-start-date.
#
# The agent container needs only a POSIX shell; Node.js and the Claude Code CLI are bound in read-only.
FROM nvidia/cuda:12.2.0-base-ubuntu22.04
WORKDIR /workspace
