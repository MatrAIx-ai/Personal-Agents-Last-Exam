# Imported publication credits

Postyard includes 416 articles collected on December 9, 2026 from the publishers' Markdown repositories. The first publication is dated January 9, 2025 and the last is dated December 8, 2026.

| Publisher | Articles | Licence | Publisher's licence page |
| --- | ---: | --- | --- |
| [Kubernetes Blog](https://kubernetes.io/blog/) | 162 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [Kubernetes website licence](https://github.com/kubernetes/website/blob/main/LICENSE) |
| [The Go Blog](https://go.dev/blog/) | 39 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [Go copyright](https://go.dev/copyright) |
| [Rust Blog](https://blog.rust-lang.org/), including Inside Rust | 215 | MIT OR Apache-2.0 | [Rust Blog repository licensing](https://github.com/rust-lang/blog.rust-lang.org/blob/main/README.md) |

Each post names its authors in the opening byline and gives its original URL, copyright credit, licence and adaptations at the end. Where the source gives no byline, the credit names the publication and records that fact. Each partition's `provenance.json` repeats the author credit and identifies the source repository, commit, path and licence. The complete Rust Blog MIT notice ships alongside the archive. [Rust Blog MIT notice](RUST-BLOG-LICENSE-MIT)

The collector adapts Markdown to Postyard text, keeps the pictures that fall inside the shown text, removes embedded HTML, site shortcodes and prose bold markers, and writes out links, including links for embedded YouTube videos. Longer posts include opening sections and a link to the full article. Publication times use America/Los_Angeles. A deterministic daytime value supplies the time when the source gives only a date. Each provenance entry distinguishes assigned and source times. The publication accounts and audience counts belong to Postyard.

## Pictures inside articles

96 of the 416 originals have pictures in their body: 93 use inline Markdown, HTML or `figure` shortcode images, 2 contain Mermaid diagrams, and 1 uses only reference-style badge images. 93 pictures fall inside the text Postyard shows, across 53 articles. 88 of them are shown in place and 5 are the header pictures the App already showed. Pictures after the end of an excerpt are left out.

| Source | Originals with pictures | Pictures in those originals | Articles showing pictures | Pictures in the text | Shown as header |
| --- | ---: | ---: | ---: | ---: | ---: |
| `go-blog` | 12 | 144 | 5 | 6 | 1 |
| `kubernetes-blog` | 45 | 123 | 26 | 41 | 4 |
| `rust-blog` | 39 | 193 | 22 | 41 | 0 |

For each such article, `posts.json` and `provenance.json` record `source_figures`, the number of pictures in the whole original, and `figures`, the ones shown with their local file and position. The credit, licence, source commit and path, checksums and changes for each file are in the [picture manifest](../../gui/web/public/CREDITS.json).

## Reproducing the archive

To reproduce the archive offline, check out the revisions recorded in `posts.json` into sibling directories named `k8s-repo`, `go-repo` and `rust-repo`. Run `python3 /path/to/apps/postyard/scripts/collect-real-posts.py` from their parent directory and copy the resulting `real-posts.json` to `apps/postyard/data/real/posts.json`. The fixture builders read this bundled copy. The collector reuses the picture files already stored in `gui/web/public/figures/`. Creating new ones needs Pillow, and for SVG or Mermaid also Node with Playwright, Chrome (`CHROME`) and the Mermaid browser bundle (`MERMAID_JS`). Originals missing from a sparse checkout are downloaded from the recorded commit into `--figure-cache`.
