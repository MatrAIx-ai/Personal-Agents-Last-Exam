# ShelfMark Public Library — GUI Layout Evidence

Generated with the repository's `gui-layout-compare` workflow (`facts_version: 9`, viewport `1336×800`) against **Boston Public Library (BPL)** (`bpl.bibliocommons.com` and `bpl.libcal.com`).

## Reference & Candidate Pairs

| Page | Candidate Route | Original BPL Business Page | Score | Status |
| --- | --- | --- | ---: | :---: |
| `catalog` | `#/catalog` | `https://bpl.bibliocommons.com/v2/search?query=science&searchType=smart` | `0.86` | `>= 0.50` (`pass`) |
| `rooms` | `#/rooms` | `https://bpl.libcal.com/spaces` | `0.77` | `>= 0.50` (`pass`) |
| `borrowing` | `#/borrowing` | `https://bpl.bibliocommons.com/v2/checkedout` (Checked Out) and `https://bpl.bibliocommons.com/v2/holds` (Holds) — **cannot be captured** (`HTTP 302` redirect to `https://bpl.bibliocommons.com/user/login?destination=%2Fv2%2Fcheckedout` and `...%2Fv2%2Fholds`, requiring a private BPL library card barcode/username and PIN). Omitted from `reference.json` / `candidate.json` per `docs/gui-standard.md` §3 rather than substituting an informational/help page. | `N/A` | Justified `N/A` |
| `fines` | `#/fines` | `https://bpl.bibliocommons.com/v2/fines` (Fees / Fines) — **cannot be captured** (`HTTP 302` redirect to `https://bpl.bibliocommons.com/user/login?destination=%2Fv2%2Ffines`, requiring a private BPL library card barcode/username and PIN). Omitted from `reference.json` / `candidate.json` per `docs/gui-standard.md` §3 rather than substituting an FAQ page. | `N/A` | Justified `N/A` |
| **Average (scored)** | **2 public pages** | **Boston Public Library (unified platform)** | **`0.81`** | **`pass` (>= 0.50)** |

## Real Records & Real Photographs

- **19 books (`ttl-901`–`ttl-918`, `ttl-924`)**: Complete English bibliographic records collected from Open Library (`openlibrary.org`) and publisher catalog descriptions, including real titles, authors, ISBN-13s, subjects, authentic book descriptions (zero template descriptions), and distinct English-edition photographic book covers (`assets/covers/ttl-901.jpg`–`ttl-924.jpg`).
- **2 museum passes (`ttl-919` Museum of Science Pass, `ttl-920` Museum of Fine Arts Pass) & 3 Library of Things kits (`ttl-921` Kill A Watt Home Energy Monitor Kit, `ttl-922` Portable USB-C Document Scanner, `ttl-923` Birding Binoculars Field Kit)**: Authentic non-book lending records paired with real Wikimedia Commons photographs (`assets/covers/ttl-919.jpg`–`ttl-923.jpg`).
- All previous synthetic placeholder cover/map PNGs have been removed; only `asset-missing-map` remains declared missing to exercise the `ASSET_MISSING` fallback test.

## Artifacts

- [report/index.html](report/index.html) — interactive side-by-side HTML comparison report with paired screenshots (`report/shots/`).
- [layout-compare.txt](layout-compare.txt) — exact `layout_compare.py` output (`catalog: 0.86`, `rooms: 0.77`, `average 0.81 over 2 page(s), pass mark 0.50 -> pass`, zero cross-page similarity warnings).
- [reference.json](reference.json) & [candidate.json](candidate.json) — raw `facts_version: 9` measurements.
