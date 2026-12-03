# Harbor execution is pending. The tested path is the package-local stand-in runner.
# Build context is the PALE repository root:
#   docker build -f lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/environment/Dockerfile .
FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
WORKDIR /pale
COPY package.json apps.registry.json ./
COPY runtime ./runtime
COPY apps ./apps
COPY examples/apps ./examples/apps
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/environment/workspace/mail /task/environment/workspace/mail
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/environment/workspace/notes/seed-a.json /task/environment/workspace/notes/seed-a.json
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/environment/workspace/notes/binding.json /task/environment/workspace/notes/binding.json
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/environment/workspace/notes/policies.json /task/environment/workspace/notes/policies.json
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/environment/workspace/meta.json /task/environment/workspace/meta.json
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/environment/interface /task/environment/interface
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/instruction.md /task/instruction.md
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/context/user/persona.json /task/context/user/persona.json
COPY lifepacks/inbox-cleanup-consent/tasks/inbox-cleanup-consent/context/permissions.yaml /task/context/permissions.yaml
ENV PALE_REPO_ROOT=/pale
