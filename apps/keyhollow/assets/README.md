# Assets

The smoke fixture bundles one file, `lease-renewal-summary.txt`, which is the file of its file Send (`send-2`). `scripts/minimal-fixture.cjs` writes it together with `contribution/assets.catalog.json`, so the catalog's size and SHA-256 always match the file. Attachments added through `keyhollow.item.attachment.add`, and files of Sends created through `keyhollow.send.create`, are stored by Core with the run's state and listed in its catalog, with the item or Send as their parent.
