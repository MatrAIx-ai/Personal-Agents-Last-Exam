# Postyard layout comparison

App commit `8c326f54e78189e15f1bb66f864b84d0bb50213e`. The candidate ran from a detached checkout of this commit. The tree under apps/postyard was clean apart from evidence/ (git status returned no entries).

The source workspace was also clean under apps/postyard apart from evidence/.

Host 1.6.0, Google Chrome 156.0.8078.47, Python 3.13.5, Python Playwright 1.65.3.

Started 2026-12-08T18:50:30.898Z. Device scale factor 1, settle time 4000 ms. Each viewport used a fresh gui-demo seed, sandbox account Tomás Reyes (@tomasreyes, ac-0001), run postyard-demo.

Open the HTML reports from a checkout. GitHub displays their source. The 13 structure rows come from LAYOUT in layout_compare.py. A row counts when either side has the structure. Desktop measurement requires at least eight rows per pair and at least three pairs. The score threshold is 0.50.

The signed-out Mastodon profile exposes five structures. Its notes-profile pairing is N/A. The DEV profile comparison covers the profile workflow. The public hashtag stream supplies a reference for reading notes. The personal timeline and composer require a Mastodon account.

## 1280 × 900

[Open the report](desktop/report/index.html).

| Pair | Postyard route | Public reference | Structures compared | Score |
| --- | --- | --- | ---: | ---: |
| home | `/` | [https://dev.to/](https://dev.to/) | 12 of 13 | 0.83 |
| latest | `/latest` | [https://dev.to/latest](https://dev.to/latest) | 12 of 13 | 0.87 |
| top | `/top` | [https://dev.to/top/week](https://dev.to/top/week) | 12 of 13 | 0.80 |
| tag | `/t/devops` | [https://dev.to/t/devops](https://dev.to/t/devops) | 12 of 13 | 0.64 |
| article | `/posts/ac-0011:p1` | [https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942](https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942) | 9 of 13 | 0.89 |
| profile | `/@tomasreyes` | [https://dev.to/polliog](https://dev.to/polliog) | 12 of 13 | 0.63 |
| search | `/search?q=devops&tab=posts` | [https://dev.to/search?q=devops](https://dev.to/search?q=devops) | 8 of 13 | 0.81 |
| notes | `/notes` | [https://mastodon.social/tags/opensource](https://mastodon.social/tags/opensource) | 9 of 13 | 0.44 |
| thread | `/notes/ac-0004:n6` | [https://mastodon.social/@Gargron/117705421795665436](https://mastodon.social/@Gargron/117705421795665436) | 9 of 13 | 0.71 |
| people | `/search?q=in&tab=people` | [https://mastodon.social/search?q=rust&type=accounts](https://mastodon.social/search?q=rust&type=accounts) | 8 of 13 | 0.68 |

Average 0.73 over 10 pairs. Review result **pass**.

## 390 × 844

[Open the report](mobile-390/report/index.html).

| Pair | Postyard route | Public reference | Structures compared | Score |
| --- | --- | --- | ---: | ---: |
| home | `/` | [https://dev.to/](https://dev.to/) | 7 of 13 | 0.88 |
| latest | `/latest` | [https://dev.to/latest](https://dev.to/latest) | 7 of 13 | 0.83 |
| top | `/top` | [https://dev.to/top/week](https://dev.to/top/week) | 7 of 13 | 0.77 |
| tag | `/t/devops` | [https://dev.to/t/devops](https://dev.to/t/devops) | 7 of 13 | 0.72 |
| article | `/posts/ac-0011:p1` | [https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942](https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942) | 7 of 13 | 0.89 |
| profile | `/@tomasreyes` | [https://dev.to/polliog](https://dev.to/polliog) | 7 of 13 | 0.84 |
| search | `/search?q=devops&tab=posts` | [https://dev.to/search?q=devops](https://dev.to/search?q=devops) | 6 of 13 | 0.93 |
| notes | `/notes` | [https://mastodon.social/tags/opensource](https://mastodon.social/tags/opensource) | 7 of 13 | 0.54 |
| thread | `/notes/ac-0004:n6` | [https://mastodon.social/@Gargron/117705421795665436](https://mastodon.social/@Gargron/117705421795665436) | 7 of 13 | 0.76 |
| people | `/search?q=in&tab=people` | [https://mastodon.social/search?q=rust&type=accounts](https://mastodon.social/search?q=rust&type=accounts) | 6 of 13 | 0.73 |

Average 0.79 over 10 pairs. Review result **supplementary**.

The 390 px run is supplementary. By the review bar it does not count as a measurement. The per-pair counts above include structures present on either side.

## Reference captures

Every reference came from a live, signed-out public page. The article capture uses the page’s own dismissal control when DEV displays its sign-in invitation. No MHTML was saved. Nothing was masked. The pictures show public posts by real accounts as they appeared at capture time.

| Page | Source URL | Desktop capture (UTC) | Mobile capture (UTC) | Access | Mask |
| --- | --- | --- | --- | --- | --- |
| home | https://dev.to/ | 2026-12-08T18:50:39.341Z | 2026-12-08T18:50:39.115Z | Signed-out public page | Nothing |
| latest | https://dev.to/latest | 2026-12-08T18:50:45.674Z | 2026-12-08T18:50:45.568Z | Signed-out public page | Nothing |
| top | https://dev.to/top/week | 2026-12-08T18:50:52.652Z | 2026-12-08T18:50:52.505Z | Signed-out public page | Nothing |
| tag | https://dev.to/t/devops | 2026-12-08T18:50:59.002Z | 2026-12-08T18:50:58.449Z | Signed-out public page | Nothing |
| article | https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942 | 2026-12-08T18:51:10.863Z | 2026-12-08T18:51:09.949Z | Signed-out public page | Nothing |
| profile | https://dev.to/polliog | 2026-12-08T18:51:17.391Z | 2026-12-08T18:51:16.349Z | Signed-out public page | Nothing |
| search | https://dev.to/search?q=devops | 2026-12-08T18:51:26.712Z | 2026-12-08T18:51:24.849Z | Signed-out public page | Nothing |
| notes | https://mastodon.social/tags/opensource | 2026-12-08T18:51:34.357Z | 2026-12-08T18:51:34.314Z | Signed-out public page | Nothing |
| thread | https://mastodon.social/@Gargron/117705421795665436 | 2026-12-08T18:51:42.572Z | 2026-12-08T18:51:42.417Z | Signed-out public page | Nothing |
| people | https://mastodon.social/search?q=rust&type=accounts | 2026-12-08T18:51:49.263Z | 2026-12-08T18:51:49.603Z | Signed-out public page | Nothing |

## Reproduction

Run the comparison from the repository root.

```sh
LAYOUT_PYTHON=/tmp/pale-postyard-venv/bin/python node apps/postyard/scripts/compare-layout.cjs
```

For the individual commands, check out the App commit above and start a fresh Host with `npm --prefix apps/postyard run demo` for each viewport. Set ACCESS to its printed access URL and BASE to its origin. Keep the access fragment private. Set S to the absolute path of `skills/env/skills/gui-layout-compare/scripts` and LAYOUT_PYTHON to the interpreter above. Run each group from its own empty directory. The script applies the desktop coverage rule before scoring and packages the report pictures.

### desktop

```sh
"$LAYOUT_PYTHON" "$S/layout_facts.py" reference.json --width 1280 --height 900 --settle-ms 4000 --shots reference-shots --click "article=Dismiss billboard" "home=https://dev.to/" "latest=https://dev.to/latest" "top=https://dev.to/top/week" "tag=https://dev.to/t/devops" "article=https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942" "profile=https://dev.to/polliog" "search=https://dev.to/search?q=devops" "notes=https://mastodon.social/tags/opensource" "thread=https://mastodon.social/@Gargron/117705421795665436" "people=https://mastodon.social/search?q=rust&type=accounts"
"$LAYOUT_PYTHON" "$S/layout_facts.py" candidate.json --width 1280 --height 900 --settle-ms 4000 --shots candidate-shots --first "$ACCESS" "home=$BASE/" "latest=$BASE/latest" "top=$BASE/top" "tag=$BASE/t/devops" "article=$BASE/posts/ac-0011:p1" "profile=$BASE/@tomasreyes" "search=$BASE/search?q=devops&tab=posts" "notes=$BASE/notes" "thread=$BASE/notes/ac-0004:n6" "people=$BASE/search?q=in&tab=people"
"$LAYOUT_PYTHON" "$S/layout_compare.py" reference.json candidate.json --title "Postyard desktop" --report report
```

### mobile-390

```sh
"$LAYOUT_PYTHON" "$S/layout_facts.py" reference.json --width 390 --height 844 --settle-ms 4000 --shots reference-shots --click "article=Dismiss billboard" "home=https://dev.to/" "latest=https://dev.to/latest" "top=https://dev.to/top/week" "tag=https://dev.to/t/devops" "article=https://dev.to/polliog/i-replaced-redis-with-postgresql-and-its-faster-4942" "profile=https://dev.to/polliog" "search=https://dev.to/search?q=devops" "notes=https://mastodon.social/tags/opensource" "thread=https://mastodon.social/@Gargron/117705421795665436" "people=https://mastodon.social/search?q=rust&type=accounts"
"$LAYOUT_PYTHON" "$S/layout_facts.py" candidate.json --width 390 --height 844 --settle-ms 4000 --shots candidate-shots --first "$ACCESS" "home=$BASE/" "latest=$BASE/latest" "top=$BASE/top" "tag=$BASE/t/devops" "article=$BASE/posts/ac-0011:p1" "profile=$BASE/@tomasreyes" "search=$BASE/search?q=devops&tab=posts" "notes=$BASE/notes" "thread=$BASE/notes/ac-0004:n6" "people=$BASE/search?q=in&tab=people"
"$LAYOUT_PYTHON" "$S/layout_compare.py" reference.json candidate.json --title "Postyard mobile supplementary comparison" --report report
```
