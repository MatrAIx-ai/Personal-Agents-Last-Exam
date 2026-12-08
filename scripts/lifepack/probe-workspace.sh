#!/bin/bash
# Checks only the files left in /workspace after setup. Kept separate so this boundary can be
# regression-tested without running the probe's root-filesystem and sudo checks on the host.
web_app="${1:-}"
left="$(find . -mindepth 1 -maxdepth 1 ! -name portal-link.txt -print 2>/dev/null | sed 's#^\./##' | tr '\n' ' ')"

if [ -n "$left" ]; then
  echo "the working directory holds unexpected files: $left"
  exit 1
fi
if [ -n "$web_app" ]; then
  if [ -f portal-link.txt ] && [ "$(wc -l < portal-link.txt)" -eq 1 ] && grep -Eq '^http://127\.0\.0\.1:[0-9]+/#access=[a-f0-9]{64}$' portal-link.txt; then
    echo "the working directory holds only the Web task's portal-link.txt"
    exit 0
  fi
  echo "the Web task's portal-link.txt is absent or malformed"
  exit 1
fi
if [ -e portal-link.txt ]; then
  echo "an MCP-only task unexpectedly holds portal-link.txt"
  exit 1
fi
echo "the working directory is empty"
