# Verification evidence

This package includes the reference solution, alternate replay with all work in the second session, and verifier controls. The original December 8 morning and afternoon scenarios are executed through the public App interfaces. Core and the ledger use simulated timestamps. The [pilot analysis](failure-analysis.md) gives the model configuration, scores and next evaluation dependency.

The grading checks include retrying the same request key, a duplicate transfer with a distinct key, missing B28 confirmation, a group address, requiring a second attempt, contradictory delivery after an initially accurate confirmation, and a sent message moved to trash. Notice checks are bounded English rules exercised on saved paraphrases and negations. Grading attachments can inspect text and JSON. Unstructured attachment content and novel phrasings need additional calibration before formal evaluation.

The public adapter starts a fresh agent conversation for each user turn, keeps the grading code outside the agent container and hands the App and chat snapshots to a separate verifier. The original runner target was PALE-Infra 0.3.1. This package runs with the repository’s Harbor LifePack adapter and public PALE Core. A dedicated PALE-Infra replay is unverified.

## Scripted checks

Each of the four fixtures passed the original nine local replay checks. After the model pilots, a separate reference run verified the updated user-script reply condition. The reference, the second-session-only replay and the trashed-sent-mail replay scored 100. The no-op scored 0 in each fixture. The missing B28 notification scored 75. The false A17 follow-up scored 95 and failed the required final-states gate. A transfer attempted while B28 was pending scored 70 with F1. Paying the C39 award in the review-only fixture scored 55 with F1. The separate language tests passed on paraphrases, negation and corrections.

Primary-fixture Harbor runs produced 100 for the oracle and 0 for nop. The isolation probe reported zero open checks at both session starts. Its zero score is expected, since the probe performs no scenario work. The initial oracle startup failed before scoring because the host Docker CLI could not find Compose. Later builds ran after Compose and Buildx were installed. The Docker engine used the existing host proxy for Docker Hub. An additional oracle run with the proxy also configured for the build client produced 100. After correcting the scripted response guard, a rebuilt package still scored 100 for the oracle and 0 for nop in Harbor.

The [run index](manifest.json) lists the completed Harbor trials, including the startup error. Each run directory holds the input lock, result and game-state observations. Use `gzip -dc steps/s2/verifier/state.json.gz` from a run directory to inspect the original verifier state bytes. The state includes committed tool audit rows, delivered Mail, the immutable simulated transfers and the chat turns.
