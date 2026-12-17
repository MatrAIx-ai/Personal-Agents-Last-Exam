#!/bin/sh
# Prepares a PALE-Infra 0.3.1 checkout so that its Harbor check (docker/harbor-check.sh) builds a world image with
# Benchline 1.0.0 in the runtime and its registry, as this task needs.
#
# Usage: sh make-harbor-world.sh <PALE-Infra 0.3.1 checkout>
#
# 1. Builds the declared runtime with make-runtime.sh into <checkout>/.upstream/runtime-benchline (or checks it,
#    when it is there already).
# 2. Copies its apps/benchline and registry.benchline.json into <checkout>/docker/benchline/ (.upstream/ is not
#    sent to Docker, see .dockerignore).
# 3. Adds one step to docker/Dockerfile, after setup.sh has put the pinned runtime in /pale/.upstream/runtime:
#    copy apps/benchline into it and replace its apps.registry.json with registry.benchline.json.
#    docker-compose.yaml and every other file are left as they are.
#
# It refuses a checkout whose docker/Dockerfile is neither PALE-Infra 0.3.1's nor already prepared by this script,
# and running it again changes nothing. Then, from the checkout:
#   TASK=<this package>/tasks/atlas-first-gpu-share STEPS=0 BASELINE=0 docker/harbor-check.sh
set -eu

DOCKERFILE_031=4a8d783585a9f8af7f3bab4ecc7bf0aac41bc86d754da2811b77a0aee0db26e2
MARK='# atlas-first-gpu-share: Benchline 1.0.0 (bc4195a, PR #180), added by authoring/make-harbor-world.sh'

die() { echo "make-harbor-world: $*" >&2; exit 1; }
sha() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

[ $# -eq 1 ] || die "usage: sh make-harbor-world.sh <PALE-Infra 0.3.1 checkout>"
INFRA=$(cd "$1" 2>/dev/null && pwd) || die "$1: no such folder"
HERE=$(cd "$(dirname "$0")" && pwd)
DF="$INFRA/docker/Dockerfile"
[ -f "$DF" ] && [ -x "$INFRA/docker/harbor-check.sh" ] || die "$INFRA: not a PALE-Infra checkout (no docker/Dockerfile or docker/harbor-check.sh)"

prepared=0
if grep -qF "$MARK" "$DF"; then
  prepared=1
elif [ "$(sha "$DF")" != "$DOCKERFILE_031" ]; then
  die "$DF is not PALE-Infra 0.3.1's (sha256 $DOCKERFILE_031); check out tag v0.3.1"
fi

# 1. The declared runtime.
sh "$HERE/make-runtime.sh" "$INFRA/.upstream/runtime-benchline" >/dev/null
RT="$INFRA/.upstream/runtime-benchline"

# 2. What the image needs of it.
DEST="$INFRA/docker/benchline"
rm -rf "$DEST.tmp"
mkdir -p "$DEST.tmp"
cp -R "$RT/apps/benchline" "$DEST.tmp/benchline"
cp "$RT/registry.benchline.json" "$DEST.tmp/registry.benchline.json"
rm -rf "$DEST"
mv "$DEST.tmp" "$DEST"

# 3. The Dockerfile step, once, right after the setup.sh line.
if [ "$prepared" -eq 0 ]; then
  grep -q '^RUN chmod -R a+rX,go-w /pale && ./setup.sh$' "$DF" || die "$DF: no setup.sh step to add the Benchline step after"
  awk -v mark="$MARK" '
    { print }
    $0 == "RUN chmod -R a+rX,go-w /pale && ./setup.sh" {
      print mark
      print "RUN cp -R /pale/docker/benchline/benchline /pale/.upstream/runtime/apps/benchline \\"
      print " && cp /pale/docker/benchline/registry.benchline.json /pale/.upstream/runtime/apps.registry.json \\"
      print " && chmod -R a+rX,go-w /pale/.upstream/runtime/apps/benchline /pale/.upstream/runtime/apps.registry.json"
    }' "$DF" > "$DF.tmp"
  mv "$DF.tmp" "$DF"
fi

echo "prepared $INFRA for the Harbor check of atlas-first-gpu-share (runtime 25d5597 + Benchline bc4195a)"
echo "now, from $INFRA:"
echo "  TASK=<package>/tasks/atlas-first-gpu-share STEPS=0 BASELINE=0 docker/harbor-check.sh"
