# Implementation evidence

Start with manifest.json for the frozen rollout configuration and run index. The accompanying run-evidence.tar.xz contains the scored rollouts, tool-call results and verifier outcomes, plus reference and do-nothing controls. Verify it with RUN-EVIDENCE.sha256 and extract it with `tar -xJf run-evidence.tar.xz`. The archive records known path redactions and SHA-256 mappings. Earlier development versions are indexed separately from the qualification batch.
