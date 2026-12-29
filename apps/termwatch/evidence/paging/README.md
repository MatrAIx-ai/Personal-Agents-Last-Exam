# Current terms and paging

[Second review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8176543400) · [Code changes](https://github.com/infinityscroll/Personal-Agents-Last-Exam/compare/b85576521c18052601735b0cbb5b30d6cfcbd391...5e22e83019397082092062c08a09efe980a9b692) · [Test](../../tests/paging.cjs) · [Results](paging.json) · [Full run](../README.md)

## Current terms

| Paris at 390 × 844, before | Same view after the fix |
| --- | --- |
| ![Label and Untracked break in the middle](shots/390-paris-before.jpg) | ![The column now fits both words](shots/390-paris.jpg) |

The table used to let the browser break any word to fit the available width. At 390 px this split “Label” and “Untracked” in Paris. At 768 px “Untracked” still broke in Q84 and Q641. The columns now take their minimum widths from the words. When space runs out, the table has its own horizontal scrollbar and accepts keyboard focus.

The [test](../../tests/paging.cjs) measures the line boxes of Latin words in the rendered table, including the links. Each configuration checked 5,098 runs of two or more Latin letters across 55 views. None split across lines. The test also scrolled each table to its right edge and checked that the document fit the window. Line breaks in other scripts were outside the word check.

| Width | Views checked per configuration | Tables needing horizontal scrolling |
| --- | --- | --- |
| 390 px | All 24 places and [revision 2567952526](shots/390-diff.jpg) | 0 of 25 |
| 768 px | All 24 places, including [London](shots/768-london.jpg), and the same diff | 0 of 25 |
| 320 px, large text | Q90, Q84, Q3130, Q641 and the same diff | 5 of 5 |

## Two clicks without moving the pointer

In Recent changes, select the centre of Next on the first page and click twice at those coordinates. The [Chrome 159 measurements](clicks.json) record each second target, the elapsed time between click events and the resulting range. Each width used four delays of 150, 300, 750 and 3,000 ms.

| Width | Reviewed version `b855765` | Revised version `5e22e83` |
| --- | --- | --- |
| 390 px | 4/4 hit Previous and returned to rows 1–25 | 4/4 hit Next and reached [rows 51–75](shots/390-page3.jpg) |
| 1280 px | 4/4 hit Previous and returned to rows 1–25 | 4/4 hit Next and reached [rows 51–75](shots/1280-page3.jpg) |

Both controls keep their space ahead of the count. Each unavailable direction is disabled. The page also keeps the scroll offset and open filters on a page turn. Otherwise a short phone can put a different control under the pointer even when the links keep their horizontal positions.

The regression test compares the revision IDs after each click with the seed, clicks Previous twice the same way and checks both ends of the list. It also covers a 320 × 568 viewport, open date filters and keyboard activation across Recent changes, Places, revision history and both Watchlist views. All six configurations preserved the original data and revision number.

## Replay

From the repository root after [setup](../../README.md), run the following commands. The Chrome run uses an installed Google Chrome. Omit `SHOTS` for WebKit.

```sh
node apps/termwatch/tests/paging.cjs
BROWSER=firefox node apps/termwatch/tests/paging.cjs
BROWSER=webkit node apps/termwatch/tests/paging.cjs
BROWSER=chrome node apps/termwatch/tests/paging.cjs
```

[Results for 29 December 2026](paging.json) include Chrome, Chromium, Firefox and WebKit on macOS arm64 with Node 22, plus Chromium on macOS arm64 with Node 18 and offline Debian arm64 with Node 22. The before image comes from Chrome 159 and the revised images from Chromium 141. The [first review checks](../review/README.md) also ran again on this version.
