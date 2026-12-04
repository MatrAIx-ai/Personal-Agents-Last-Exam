# Public WhatsApp reference measurements

Measured on 3 December 2026 with `layout_facts.py` (settle 4000 ms, Chrome headless, no sign-in) and scored against the committed Kinthread pages with `layout_compare.py`. Each cell is `score (structures both pages have)`. A dash means unscored: the public page shows no content column, card grid or list, so the tool gives it no score. The review bar is at least 8 of the 13 structures per pair and an average of at least 0.5.

These pages are not the pages Kinthread pairs with. The skill says a help article about a step is not that step's page, so none of these cells is an accepted pair. They are recorded so a reviewer can see how far public pages are from the bar.

## 1440 x 900

| Public page | chats | group | info | vault | note | settings |
|---|---|---|---|---|---|---|
| web.whatsapp.com (scan to log in) | - (0) | - (0) | - (0) | - (0) | - (0) | - (0) |
| whatsapp.com home | 0.20 (3) | 0.18 (2) | 0.19 (2) | 0.19 (2) | 0.19 (2) | 0.25 (5) |
| whatsapp.com/download | 0.55 (5) | 0.51 (4) | 0.45 (4) | 0.45 (4) | 0.45 (4) | 0.35 (4) |
| whatsapp.com/channels | - (3) | - (2) | - (2) | - (2) | - (2) | - (2) |
| whatsapp.com/communities | 0.38 (5) | 0.35 (4) | 0.33 (4) | 0.33 (4) | 0.33 (4) | 0.58 (7) |
| faq.whatsapp.com (Help Center home) | 0.20 (3) | 0.13 (2) | 0.14 (3) | 0.14 (3) | 0.14 (3) | 0.26 (5) |
| Help: create and invite into a group | 0.13 (2) | 0.15 (2) | 0.17 (3) | 0.17 (3) | 0.17 (3) | 0.32 (5) |
| Help: add and remove group members | 0.12 (2) | 0.14 (2) | 0.16 (3) | 0.16 (3) | 0.16 (3) | 0.31 (5) |
| Help: link a device | 0.16 (2) | 0.19 (2) | 0.21 (3) | 0.21 (3) | 0.21 (3) | 0.12 (2) |
| Help: unlink a device | 0.16 (2) | 0.19 (2) | 0.21 (3) | 0.21 (3) | 0.21 (3) | 0.12 (2) |

## 1280 x 800

| Public page | chats | group | info | vault | note | settings |
|---|---|---|---|---|---|---|
| web.whatsapp.com (scan to log in) | - (0) | - (0) | - (0) | - (0) | - (0) | - (0) |
| whatsapp.com home | 0.21 (3) | 0.19 (2) | 0.21 (2) | 0.21 (2) | 0.21 (2) | 0.33 (5) |
| whatsapp.com/download | 0.68 (5) | 0.61 (4) | 0.55 (4) | 0.55 (4) | 0.55 (4) | 0.38 (4) |
| whatsapp.com/channels | - (3) | - (2) | - (2) | - (2) | - (2) | - (2) |
| whatsapp.com/communities | 0.43 (5) | 0.40 (4) | 0.37 (4) | 0.37 (4) | 0.37 (4) | 0.57 (7) |
| faq.whatsapp.com (Help Center home) | 0.18 (3) | 0.10 (2) | 0.10 (3) | 0.10 (3) | 0.10 (3) | 0.24 (5) |
| Help: create and invite into a group | 0.18 (2) | 0.19 (2) | 0.21 (3) | 0.21 (3) | 0.21 (3) | 0.46 (5) |
| Help: add and remove group members | 0.11 (2) | 0.10 (2) | 0.11 (3) | 0.11 (3) | 0.11 (3) | 0.35 (5) |
| Help: link a device | 0.14 (2) | 0.14 (2) | 0.15 (3) | 0.15 (3) | 0.15 (3) | 0.10 (2) |
| Help: unlink a device | 0.14 (2) | 0.14 (2) | 0.15 (3) | 0.15 (3) | 0.15 (3) | 0.10 (2) |

The largest number of structures any public page shares with a Kinthread page is 7 (whatsapp.com/communities against Settings), under the bar of 8. Kinthread's own pages expose 5 to 7 of the 13 structures, so the shared count cannot reach 8 against any page measured here.

The scores above 0.5 (whatsapp.com/download at 0.55 and 0.68 against chats, communities at 0.58 against Settings) come from marketing pages that share a two-column body and a top bar with Kinthread. They show nothing about whether Kinthread reproduces a chat list or a Settings screen, so they are not used as references.

## URLs

- web.whatsapp.com (scan to log in): https://web.whatsapp.com/
- whatsapp.com home: https://www.whatsapp.com/
- whatsapp.com/download: https://www.whatsapp.com/download
- whatsapp.com/channels: https://www.whatsapp.com/channels
- whatsapp.com/communities: https://www.whatsapp.com/communities/learning/
- faq.whatsapp.com (Help Center home): https://faq.whatsapp.com/
- Help: create and invite into a group: https://faq.whatsapp.com/3242937609289432/?cms_platform=web
- Help: add and remove group members: https://faq.whatsapp.com/841426356990637/?cms_platform=web
- Help: link a device: https://faq.whatsapp.com/1317564962315842/?cms_platform=web
- Help: unlink a device: https://faq.whatsapp.com/834124628020911/?locale=en_US&cms_platform=web

## Reproduce

```sh
S=skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_facts.py ref.json --width 1440 --height 900 --settle-ms 4000 NAME=URL ...
python3 $S/layout_compare.py ref.json candidate-1440x900/candidate.json
```

Rename each public page to the Kinthread page name it is scored against (chats, group, info, vault, note, settings) before comparing, since the tool pairs by name.
