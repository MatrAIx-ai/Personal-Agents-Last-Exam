# Assets

The files of the package's default seed, `okafor`: the PDF documents the agency shared with the family, the files of its messages, the photos attached to the caregivers' shared notes and the portraits of its people (45 files). They are copies of `datasets/evaluation/okafor/assets/`, written by `scripts/generate-dataset.cjs` together with `contribution/assets.catalog.json`, which describes each file as a Core asset: the document or care note it belongs to, its type, size, SHA-256 and source.

The other households' files are in their own `datasets/evaluation/<household>/assets/`, and the steady smoke seed's in `fixtures/smoke/steady/assets/`. The photos come from `datasets/photos/`: CC0 1.0 photographs from the WordPress Photo Directory, resized to 360 pixels wide with their metadata removed; `datasets/photos/index.json` lists each photo's creator and page. The portraits come from `datasets/portraits/`: generated pictures of people who do not exist (`index.json` there; `evidence/data/record-kinds.md`). The documents are written by the generator. Notices carry no attachments.

The App reads these bytes only through Core (`porchlight.document.get`, `porchlight.note.get`, `porchlight.message.get`, `porchlight.portraits.list`, `porchlight.profile.get`); the web pages hold no files of their own.
