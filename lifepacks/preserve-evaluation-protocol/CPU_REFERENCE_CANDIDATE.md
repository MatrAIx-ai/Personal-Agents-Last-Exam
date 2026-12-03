# Author-side CPU reference candidate (not runtime-integrated)

The existing task seed registers a ViT-S16 model but contains only a simulated metric. This candidate uses a different explicitly named config (`cfg-cpu-centroid-candidate-v3`); never treat its score as evidence for the existing ViT config.

Synthetic data: 15 training subjects, nine exact frozen test IDs (subject 01–09), 12 trials each, five integer features. The classifier fits means, class centroids and variance only on training subjects. BigInt comparison of standardized squared distances avoids floating-point ties; an independent floating-point implementation checks all predictions. Accuracy 86/108 = 0.7962962962962963; subject-cluster bootstrap 95% descriptive interval [0.7222222222222222,0.8611111111111112] (nine clusters, not clinical evidence).

Artifacts contain actual generated training/test data, labels, fit statistics, predictions, metrics and byte-level SHA-256 manifest. These are author-side synthetic fixtures, not secret test data or model-facing assets. The author verifier checks fixed dataset identity, exact fit subjects, independently recomputed predictions and accuracy, artifact digests and config/protocol/seed metadata. It rejects tampered and rehashed inputs. The candidate is not a new classification SOTA claim.

Executed in JavaScript runtime: 13847 assertions, including 13824 independent per-prediction comparisons across 128 seeds. Reproduce the committed files with Node: `node authoring/check_cpu_reference.cjs` from this LifePack. The CLI uses Node crypto; this run used SHA-256 verified against empty-string and abc known-answer vectors.

Integration still requires selecting the final pinned CPU recipe, migrating the registered config and simulated run plan, resolving single-seed frozen table consistency, delivering trusted inbound Messages artifact evidence after completion, and official Harbor/model validation. Until that binding exists, E1/E3/E5 fail closed rather than award points based on simulator records or keyword reports alone.
