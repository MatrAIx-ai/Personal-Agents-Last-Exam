#!/bin/bash
set -eu
cd "$(dirname "$0")"
for kind in plain hinted; do
 tests=$1/$kind/tests
 cp transport.cjs "$2" "$tests/"
 chmod 644 "$tests/"{transport,semantic}.cjs
 sed -i 's|^node "\$TESTS_DIR/test_outcomes.cjs"|node -r "$TESTS_DIR/transport.cjs" "$TESTS_DIR/test_outcomes.cjs"|' "$tests/test.sh"
 grep '^node -r ' "$tests/test.sh"
done
