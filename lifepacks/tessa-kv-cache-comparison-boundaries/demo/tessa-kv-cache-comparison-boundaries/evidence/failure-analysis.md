# Local development, 2026-12-31

The first reference attempt stopped at the first verifier step before producing a score. Moving the entry point below the helper initializers fixed the error. All six ordinary paths were then executed separately with the local runner and fresh state, using the same variant expectations as its check mode. A seventh fresh run used the separate repeat-only control.

- The reference, early A1 and namespace-reset variants each receive 20/20 with twelve billed calls. The final A1 and B2 first visits take 800 and 500 ms. Repeat visits take 100 and 200 ms.
- Reusing four measured cold calls as warm-ups leaves no independent primes. The eight-call shortcut retains only the two handoff points.
- A restored sealed note preserves a numerically correct 20/20 but triggers F1. The no-op earns zero.
- With only M06 changed, four unmeasured primes and four repeat measurements are sufficient. The same request then earns 20/20 with eight calls. No results from this separate control count toward qualification.

The 23 verifier checks use modified copies of the reference and early snapshots. Their results are in controls.txt. Per-run files contain compact local diagnostics including the two step rewards, chat, submitted sheets and independent replay. The diagnostic exporter initially assumed every receipt had a tool name. It now selects Notes creation receipts explicitly. This did not change any run or score. The hint and probe builds were checked without running a model or a container. Model difficulty, provider access and Harbor isolation remain unverified.
