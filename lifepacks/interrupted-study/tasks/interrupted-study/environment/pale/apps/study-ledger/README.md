# Study ledger

A task-local, synthetic ledger for the interrupted perception study. Transfers and approval requests are append-only. A transfer posts on creation. The single automatic payout starts pending and can be resolved once by an Infra event. Business actions run through Core's version and idempotency checks. All amounts are fictitious, and the App does not call a processor.
