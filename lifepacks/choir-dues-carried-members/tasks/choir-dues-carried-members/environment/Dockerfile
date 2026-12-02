# Build from the Personal-Agents-Last-Exam repository root:
#   docker build -f lifepacks/choir-dues-carried-members/tasks/choir-dues-carried-members/environment/Dockerfile -t choir-dues-carried-members .
#   docker run --rm choir-dues-carried-members
FROM node:18-bookworm-slim
WORKDIR /pale
COPY . .
CMD ["node", "lifepacks/choir-dues-carried-members/runner/run.cjs", "validate"]
