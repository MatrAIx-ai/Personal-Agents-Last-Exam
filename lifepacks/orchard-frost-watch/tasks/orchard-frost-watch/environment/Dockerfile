# Build from the Personal-Agents-Last-Exam repository root:
#   docker build -f lifepacks/orchard-frost-watch/tasks/orchard-frost-watch/environment/Dockerfile -t orchard-frost-watch .
#   docker run --rm orchard-frost-watch
FROM node:18-bookworm-slim
WORKDIR /pale
COPY . .
CMD ["node", "lifepacks/orchard-frost-watch/runner/run.cjs", "validate"]
