# The staging tool exports exact source objects including the unmodified PaleAir App.
FROM node:24-bookworm@sha256:33cf7f057918860b043c307751ef621d74ac96f875b79b6724dcebf2dfd0db6d AS node
FROM python:3.11-bookworm@sha256:20ec607c68642c64c73269ce245aa0f060913f4129d15d9687850aa158e6269c
COPY --from=node /usr/local/bin/node /usr/local/bin/node
ENV PALE_RUNTIME=/pale/.upstream/runtime YUE_ADAPTER=/pale/adapter \
    PYTHONPATH=/pale/runner/src:/pale/user-sim/src:/pale/libs PYTHONDONTWRITEBYTECODE=1
COPY pale/ /pale/
WORKDIR /pale
COPY sydney-flight-trs/instruction.md sydney-flight-trs/task.toml /task/
COPY sydney-flight-trs/environment /task/environment
COPY sydney-flight-trs/context /task/context
RUN python3 -c 'import yaml, tzdata, pale_runner, pale_user' && node --version && \
    node -e 'process.chdir(process.env.PALE_RUNTIME); require(process.cwd()+"/runtime/core/registry.cjs").load("apps.registry.json")' && \
    test ! -e /task/solution && test ! -e /task/tests && \
    sh /pale/docker/harbor-task.sh /task && \
    chmod -R go-rwx /pale/adapter /pale/.upstream /pale/sources.json && \
    setpriv --reuid=pale-agent --regid=pale-agent --init-groups sh -ec \
    'test ! -r /task/context/timeline.yaml && test ! -r /task/environment/workspace/paleair/seed.json && test ! -r /pale/adapter/yue.py'
