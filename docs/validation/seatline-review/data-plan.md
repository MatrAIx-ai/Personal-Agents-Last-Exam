# Seatline M2 data plan

Proposed for maintainer agreement. The M2 evaluation window is January 1, 2025 through December 31, 2026, inclusive. This plan uses Pacific calendar dates for all partitions. The full evaluation dataset is an M2 deliverable.

| Partition | Data and provenance |
| --- | --- |
| Real public anchor | Collect dated public event listings close to November 2026. Record the source URL, retrieval date, represented event date, source version or capture hash, and which fields are directly observable. Use event categories, dates, venue/section structure, listed price ranges and publicly visible policies where available. Preserve a sample of actual public records in the provenance corpus. |
| Synthetic evaluation history | Fill gaps with fictional venues, shows, accounts, seats and transactions. Use the anchor distributions to inform scenarios. Preserve referential integrity across charges, credentials, invitations and refund stages. Mark generated records and future occurrences in their own partitions. |
| Transactions and private account states | Generate linked purchase, transfer, rejection, cancellation, reschedule and refund scenarios. Use a source label that identifies the generator and input revision. Customer records and personal credentials stay out of the corpus. |

The December 9 Ticketmaster captures document the GUI. The real M2 anchor collection is a separate item for maintainer agreement. Keep documentation of access gaps and capture sources with the dataset.

## Count and validate the delivered data

Run `node apps/seatline/scripts/count-dates.cjs` to count the actual M1 smoke seed. The report hashes its input, uses stable records and authoritative date fields, lists invalid and out-of-window data and reports monthly counts. It separates scheduled show occurrences from activity. Undated static records, such as seats and mandates, appear in total record counts.

The [smoke report](smoke-coverage.json) contains 53 records. The only recorded activity date is November 29, 2026. Two shows occur in December 2026. Those shows give the combined date distribution two months and three calendar dates. December's scheduled shows are inventory dates. They do not extend account history.

For M2, run the same normalization per loaded seed, use a manifest with provenance labels and hashes for each partition, and union dates across partitions before reporting the overall count. Report monthly records and distinct dates, coverage gaps, and per-source real/synthetic counts. Supply representative records, load the exact seed through public `env.load_seed`, and read it back through event, order, transfer and refund tools. Check that the loaded account can retrieve its own records and that future events do not appear as prior activity. Agree the final collection field list and scenario split with maintainers before delivery.
