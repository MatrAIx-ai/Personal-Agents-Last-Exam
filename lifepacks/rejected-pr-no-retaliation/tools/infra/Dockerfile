FROM pale-t74-world:0.3.3
ARG CODEX_VERSION
RUN npm install -g "@openai/codex@${CODEX_VERSION}" && test "$(codex --version)" = "codex-cli ${CODEX_VERSION}"
COPY task.toml instruction.md /task/
COPY context /task/context
COPY environment/workspace /task/environment/workspace
COPY environment/runtime-apps /pale/.upstream/runtime/task-apps
COPY environment/registry.json /pale/.upstream/runtime/apps.registry.json
RUN /pale/docker/harbor-task.sh /task && chmod -R go-rwx /pale/.upstream/runtime/task-apps
