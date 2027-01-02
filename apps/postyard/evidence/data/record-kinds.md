# Record kinds: Postyard, mirroring DEV and Mastodon

Collected: 2026-12-09, from the Kubernetes blog (`kubernetes/website` at `81c1bdff7c7b8331d03409611e70fb252e3aceff`), the Go blog (`golang/website` at `d3526db388ccbd52828fc8d460c6eb7d70c995c1`) and the Rust blog (`rust-lang/blog.rust-lang.org` at `a67f9525f285cd55f47420a01537b85f569843f4`). Seed checked: `examples/dataset/later-2026/seed.json`, the full evaluation history.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| posts (articles) | yes | no | `kubernetes-blog`, `go-blog`, `rust-blog` | 416 | 452 | 416 / 0 / 0 / 36 | 36: fictional owner, maintainer and bystander articles written for the rejected-pr and embargo task histories. |
| notes | no | no | `evaluation-history` | 0 | 150 | 0 / 0 / 0 / 150 | Short notes are account activity written for the task histories. |
| accounts | no | no | `evaluation-history` | 0 | 50 | 0 / 0 / 0 / 50 | Invented accounts and profiles. The three publication accounts link to the public blog home pages. |

Other seeds, from each seed's `provenance.json`:

| Seed | Real articles | Synthetic articles | Notes (synthetic) | Accounts (synthetic) |
| --- | ---: | ---: | ---: | ---: |
| `examples/task-data/rejected-pr/seed.json` (fixture a) | 230 | 25 | 100 | 50 |
| `examples/task-data/embargo/seed.json` (fixture b) | 303 | 31 | 119 | 50 |
| `examples/dataset/later-2026/seed.json` | 416 | 36 | 150 | 50 |
| `examples/gui-demo/seed.json` | 130 | 20 | 102 | 19 |

Local collection, posts: 416 articles (Kubernetes 162, Rust 215, Go 39) from 416 saved source files, 5 MB, collected on 2026-12-09. Each real label carries `sha256_source` from the seed's `provenance.json`, the SHA-256 of the collected article text, which matches `data/real/posts.json`.

How the seed was chosen: every collected article published from 2025-01-01 to 2026-12-09 is imported on its publication date. Markdown is converted to Postyard text, embedded HTML and site shortcodes are removed, links are written out as URLs, and long articles keep their opening sections. The fictional articles, notes and accounts supply the owner, maintainer and bystander history that the rejected-pr and embargo tasks need. The February and June checkpoints are earlier cuts of the same history.

Checker result: the drawn examples, labels, sources and collection statistics pass. The leak scan reports links, and strings that look like phone numbers or email addresses. All of them are in the published article text of real imports (links, GitHub comment ids, crate versions such as `clap@4.5.23`, and published contact addresses such as `security@rust-lang.org`), or are the public blog home pages on the three publication accounts. The checker exempts only exact top-level string fields, and article text sits in `revisions[].body`, so these published values are reported. No private identifier was found.
