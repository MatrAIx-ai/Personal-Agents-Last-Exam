# Assets

18 synthetic document samples (6 pass PDFs, 6 lesson confirmations, 6 rental
receipts, under 1 MiB total, within the 64-asset cap), described in
`contribution/assets.catalog.json` with SHA-256 integrity and parent object
IDs. Documents are business fields on records (`document_asset_id`,
`confirmation_asset_id`, `receipt_asset_id`); they are not sent on
`channel.email` (`asset_ids` maxItems 0). The 60 GUI pictures are static files
under `gui/public/img/`, outside this catalog.
