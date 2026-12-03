# Sources and licenses

Original StayReady code, schemas, fixtures and synthetic data use the repository's [MIT license](LICENSE). The App-only schema validator is adapted from the public PALE SDK/runtime validator under the same license. No private application backend or data is included.

| Reused component | Pinned version | License / delivery |
| --- | --- | --- |
| PALE public Node runtime and Web Host | 1.6.0, upstream commit `4d815e7` | Repository MIT; reused as public runtime, not embedded in the App |
| Core API | 1.2.0 | Public platform contract |
| App contribution contract | 0.4.0 | Public platform contract |
| Contacts and Notes | 1.0.0 each | Repository MIT; optional real demonstration participants |
| Node.js | Tested 18.20.8 / 22.23.5 | Node.js distribution licenses; not redistributed here |
| Playwright | 1.56.1 | Apache-2.0; explicit browser-test dependency (pinned in the repository root lockfile; externally supplied for package-only tests) |
| Chromium | 141.0.7390.37 / Playwright build 1194 | Upstream Chromium notices; downloaded by Playwright, not redistributed here |

The official public-page screenshots in [reference evidence](evidence/reference/README.md) remain their publishers' material. They are dated review evidence, not hotel branding or runtime assets and not relicensed as original MIT artwork. The source manifest records URLs, actual captures, SHA-256 and limitations. The synthetic GUI reuses the public Host and shared components. Original generated hotel/service pictures and their prompts are documented in [the media manifest](gui/public/media/README.md); they illustrate fictional places and do not depict verified real hotel facilities. The [layout evidence](evidence/layout/README.md) separately records actual public original-product pages and their publishers.

All guest identities, source facts, messages, requests and commitments in executable examples and test reports are synthetic. Public reference observations are kept separate from synthetic hotel records; they do not substantiate real guest activity or future service availability.
