# Pilot failure analysis

The current LifePack is mechanically sound: seven local paths pass, fresh Harbor reference scores 20/20 and no-op 0/20. The eligible `gpt-6.2-astra` unhinted retry scored 0/20, showing potential difficulty. Feasibility is the blocker.

The approved fixed hint scored 9/20. A broader record-location hint still scored 9/20; naming Contacts, Tasks and Notes raised it to 12/20. In a separate prototype, Theo explicitly requested a separate new-exception request and internal decision note; the hinted model scored 14/20, sending the request but omitting the final status and note. None reached the required same-model 20/20.

The initial verifier incorrectly treated a request for renewal as a granted renewal; the corrected F1 distinguishes the two. Original outcomes, audited snapshots, infrastructure errors and exact temporary prompt changes are retained in the [run index](RESULTS.md) and [pilot history](experiments.md). A revised design needs plan review and a new frozen batch.
