ARG PALE_WORLD_IMAGE=pale-world
FROM ${PALE_WORLD_IMAGE}
COPY instruction.md task.toml /task/
COPY context /task/context
COPY environment /task/environment
RUN /pale/docker/harbor-task.sh /task
