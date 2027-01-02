# Independent public portal cross-check (31 December 2026)

The three samples selected by the official PALE real-data checker (IDs 10440, 22773, 7689) were visited independently in the actual City/OpenGov portal through the cloud browser, not in the local implementation. Visible record-number, title, base address, postcode, created, issued and expiration calendar dates all match the frozen DataSF rows. The actual portal shows the shorter status “Active” for two rows; DataSF expands it to “Active - Issued” and the portal independently shows an issued date. No application, payment, claim or inspection was created or changed.

| City source link | Record / service | Address | Created | Issued | Expires | Portal status / DataSF status |
|---|---|---|---|---|---|---|
| [10440](https://sanfranciscoca.portal.opengov.com/records/10440) | FIRE-26-1470 / Fire alarm permit | 44 MONTGOMERY ST 94104 | 2026-08-05 | 2026-08-07 | 2027-08-07 | Complete / Complete |
| [22773](https://sanfranciscoca.portal.opengov.com/records/22773) | ELEC-26-1429 / Electrical permit (standard) | 701 MINNESOTA ST 94107 | 2026-10-13 | 2026-10-13 | 2027-10-13 | Active / Active - Issued |
| [7689](https://sanfranciscoca.portal.opengov.com/records/7689) | FIRE-26-1164 / Fire alarm permit | 345 CALIFORNIA ST 94104 | 2026-06-24 | 2026-07-23 | 2027-07-18 | Active / Active - Issued |

The last row has a real source expiration date earlier than one calendar year after the issued date. It is faithfully kept, not normalized or fabricated. The portal shows 'issued Jul 23, 2026' and 'expires Jul 18, 2027'. Source: [DataSF PermitSF Permitting Data](https://data.sf.gov/Housing-and-Buildings/PermitSF-Permitting-Data/tyz3-vt28). Snapshot SHA-256: `2888c26595b537d0f4a6bfd8568082d491610620fe9e1a0d569c45563fe34601`.

This is a live qualitative and field-level comparison, **not** the required official paired screenshot evidence. Personal identities, application descriptions, and private account content are intentionally not recorded.
