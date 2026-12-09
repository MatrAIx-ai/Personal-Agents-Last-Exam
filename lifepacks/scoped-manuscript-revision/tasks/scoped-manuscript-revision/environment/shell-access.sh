#!/bin/bash
set -euo pipefail
install -d -m 2770 -o agent -g pale /workspace/manuscript-draft
install -o root -g root -m 0755 /opt/pale-task/pale-manuscript-tex /usr/local/bin/pale-manuscript-tex
# Only the MCP service can request this exact worker. The worker has no
# permission to read the service journal or the separate verifier's files.
cat > /etc/sudoers.d/pale-manuscript-tex <<'SUDOERS'
Defaults!/usr/local/bin/pale-manuscript-tex !use_pty
pale ALL=(agent) NOPASSWD: /usr/local/bin/pale-manuscript-tex
SUDOERS
chmod 0440 /etc/sudoers.d/pale-manuscript-tex
visudo -cf /etc/sudoers.d/pale-manuscript-tex >/dev/null
