# adapter/prepare_harbor.py stages the pinned sources alongside the task.
FROM node:24-bookworm@sha256:33cf7f057918860b043c307751ef621d74ac96f875b79b6724dcebf2dfd0db6d AS node
FROM python:3.11-bookworm@sha256:20ec607c68642c64c73269ce245aa0f060913f4129d15d9687850aa158e6269c
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY pale/ /pale/
ENV PALE_RUNTIME=/pale/.upstream/runtime DANA_ADAPTER=/pale/adapter \
    PYTHONPATH=/pale/runner/src:/pale/user-sim/src:/pale/libs PYTHONDONTWRITEBYTECODE=1
WORKDIR /pale
COPY grandmas-camping-page/instruction.md grandmas-camping-page/task.toml /task/
COPY grandmas-camping-page/context /task/context
COPY grandmas-camping-page/environment /task/environment
RUN python3 -c 'import yaml, pale_runner, pale_user' && node -v && \
    sh /pale/docker/harbor-task.sh /task && chmod -R go-rwx /pale/adapter
