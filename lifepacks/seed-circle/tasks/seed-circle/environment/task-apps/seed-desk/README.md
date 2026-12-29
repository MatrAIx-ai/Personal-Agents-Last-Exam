# Seed desk candidate

Task-local synthetic App for review on #678. A release record commits the layout, effective reservation and stock movement together. Core enforces optimistic concurrency and idempotent retries. The field desk keeps every revision. At 08:24 it checks only the last filing and withholds the layout after rejection. The host supplies the signed key mapping through an Infra event and the task independently grades the decision. Messages owns delivery. This candidate has no connection to the shared nursery. Ownership is pending review.
