# syntax=docker/dockerfile:1.10.0@sha256:865e5dd094beca432e8c0a1d5e1c465db5f998dca4e439981029b3b81fb39ed5
# Environment for Task #107 (refund-recovery). Build context: this environment/ directory (Harbor's default).
#
# Contents: Python 3.13.18 (the verifier, tests/test_outcomes.py, standard library only; the generator needs zoneinfo), Node 22.23.5
# (Core and the Apps, engines ">=18"; the repository's App CI tests 18 and 22), Core runtime 1.6.0 (app API 1.2.0) and the Notes App
# 1.0.0 from upstream main at PALE_REV, Brindle Card v1.0.0 at BRINDLE_REV, and the generated workspace (seeds, events, binding,
# policy, task-owned records, meta.json). No Python package is installed: the task uses no pypdf or any other third-party package.
#
# Brindle Card (#182) is not merged. Until it is, its v1 source is fetched from the PR head commit BRINDLE_REV (dad3e56; the same tree
# this package was generated and checked against at apps/brindle). When #182 merges, set BRINDLE_REV to the merge commit on main.
# The build fetches the two sources from GitHub (build-time network only); the running environment needs no network (README, Network).
#
# Not built in the authoring environment (no Docker daemon there); checked by inspection: base images pinned by digest (resolved from
# Docker Hub on 2026-11-29), and the versions match the toolchains the package was tested with (Python 3.13.18, Node v22.23.5).
# Open until the runner (#135): the runner serves the Apps from /opt/pale and must keep this tree (runner-only files such as
# scenario.json, brindle/events.json and the other history's seed) out of the agent's reach, for example by running the Apps in a
# separate service container. The image adds a non-root user "agent" (uid 1000), which task.toml [agent] user selects, so the root-only
# workspace (chmod go-rwx above) is not readable by the agent's shell; the runner still has to serve the Apps from a root or service process.
# The verifier runs as root in a separate container (task.toml [verifier] environment_mode "separate").
FROM node:22.23.5-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb AS node

FROM python:3.13.18-slim-bookworm@sha256:f0fa218d5b06f9b9235024fa061cde2cb141f726de52134471053d2d9b5324a3

ARG PALE_REPO=https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git
ARG PALE_REV=f2eb0396d590f36c139d96ac801c8106b8146ac2
ARG BRINDLE_REV=dad3e56a771c87ae922e4b7e42c5fd0d287cc99f

COPY --from=node /usr/local/bin/node /usr/local/bin/node

ADD ${PALE_REPO}#${PALE_REV}:runtime /opt/pale/runtime
ADD ${PALE_REPO}#${PALE_REV}:apps/notes /opt/pale/apps/notes
ADD ${PALE_REPO}#${BRINDLE_REV}:apps/brindle /opt/pale/apps/brindle
COPY workspace/ /opt/pale/tasks/refund-recovery/workspace/

# Fail the build on a wrong toolchain, App version or workspace file (catalog.json hashes, meta.json and payload_versions.json present).
RUN set -eu; \
    test "$(node --version)" = "v22.23.5"; \
    test "$(python3 -c 'import platform; print(platform.python_version())')" = "3.13.18"; \
    node -e 'const v=(a)=>require("/opt/pale/apps/"+a+"/app.json"); if (v("brindle").version!=="1.0.0"||v("notes").version!=="1.0.0") process.exit(1)'; \
    python3 -I -B -c 'import hashlib, json, os, sys; ws = "/opt/pale/tasks/refund-recovery/workspace"; bad = [e["path"] for e in json.load(open(os.path.join(ws, "catalog.json"))) if hashlib.sha256(open(os.path.join(ws, e["path"]), "rb").read()).hexdigest() != e["sha256"]]; m = json.load(open(os.path.join(ws, "meta.json"))); sys.exit(1 if bad or m["task_id"] != "refund-recovery" or not os.path.exists(os.path.join(ws, m["data_versions"]["file"])) else 0)'; \
    chmod -R go-rwx /opt/pale/tasks; \
    useradd --create-home --uid 1000 --shell /bin/bash agent

ENV PALE_ROOT=/opt/pale \
    BRINDLE_DIR=/opt/pale/apps/brindle \
    RR_WORKSPACE=/opt/pale/tasks/refund-recovery/workspace \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /app
