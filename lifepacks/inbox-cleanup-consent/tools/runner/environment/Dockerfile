FROM pale-icc-world:0.3.1
COPY instruction.md task.toml /task/
COPY context /task/context
COPY environment /task/environment
RUN /pale/docker/harbor-task.sh /task
RUN install -m 0755 /task/environment/do-nothing /usr/local/bin/consent-do-nothing
