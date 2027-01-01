# Puzzle catalogue: Kingsrow beside the Lichess puzzle database

Written by `node dev/puzzle-catalogue.cjs` from data/evaluation/. The database counts are of `lichess_db_puzzle.csv.zst` as collected (6,217,718 puzzles), recorded by the build in data/evaluation/manifest.json. A puzzle has several themes, so theme columns add up to more than the puzzle count.

Kingsrow holds 2,604 puzzles across all files (331 in the default seed): the daily puzzle of every date in 2025-01-01 to 2026-12-31 and a pool stratified by rating band and first tactical theme. Themes with fewer than 5 puzzles across all files: `equality`, `swallowstailMate`, `triangleMate`, `underPromotion`.

## By rating band

| Rating | Database | Database share | Kingsrow, all files | Kingsrow share | Default seed |
| --- | ---: | ---: | ---: | ---: | ---: |
| 200-399 | 6,115 | 0.1% | 3 | 0.1% | 0 |
| 400-599 | 239,873 | 3.9% | 47 | 1.8% | 0 |
| 600-799 | 382,398 | 6.2% | 92 | 3.5% | 7 |
| 800-999 | 803,582 | 12.9% | 183 | 7.0% | 23 |
| 1000-1199 | 887,071 | 14.3% | 209 | 8.0% | 30 |
| 1200-1399 | 743,568 | 12.0% | 231 | 8.9% | 32 |
| 1400-1599 | 726,509 | 11.7% | 241 | 9.3% | 46 |
| 1600-1799 | 671,579 | 10.8% | 252 | 9.7% | 47 |
| 1800-1999 | 575,137 | 9.2% | 471 | 18.1% | 62 |
| 2000-2199 | 478,355 | 7.7% | 449 | 17.2% | 43 |
| 2200-2399 | 346,462 | 5.6% | 178 | 6.8% | 18 |
| 2400-2599 | 203,486 | 3.3% | 129 | 5.0% | 10 |
| 2600-2799 | 133,007 | 2.1% | 98 | 3.8% | 11 |
| 2800-2999 | 18,583 | 0.3% | 21 | 0.8% | 2 |
| 3000-3199 | 1,981 | 0.0% | 0 | 0.0% | 0 |
| 3200-3399 | 12 | 0.0% | 0 | 0.0% | 0 |

## By theme

| Theme | Database | Database share | Kingsrow, all files | Kingsrow share | Default seed |
| --- | ---: | ---: | ---: | ---: | ---: |
| endgame | 3,121,371 | 50.2% | 1,265 | 48.6% | 170 |
| short | 3,117,109 | 50.1% | 1,136 | 43.6% | 148 |
| middlegame | 2,800,734 | 45.0% | 1,184 | 45.5% | 144 |
| crushing | 2,394,156 | 38.5% | 1,074 | 41.2% | 145 |
| mate | 1,976,781 | 31.8% | 791 | 30.4% | 97 |
| advantage | 1,780,003 | 28.6% | 736 | 28.3% | 88 |
| long | 1,618,175 | 26.0% | 957 | 36.8% | 121 |
| oneMove | 920,347 | 14.8% | 183 | 7.0% | 20 |
| mateIn1 | 917,785 | 14.8% | 183 | 7.0% | 20 |
| master | 847,614 | 13.6% | 307 | 11.8% | 41 |
| mateIn2 | 822,998 | 13.2% | 293 | 11.3% | 38 |
| fork | 798,143 | 12.8% | 227 | 8.7% | 39 |
| kingsideAttack | 543,732 | 8.7% | 237 | 9.1% | 19 |
| veryLong | 508,168 | 8.2% | 325 | 12.5% | 41 |
| sacrifice | 469,148 | 7.5% | 431 | 16.6% | 37 |
| advancedPawn | 387,180 | 6.2% | 148 | 5.7% | 21 |
| defensiveMove | 375,390 | 6.0% | 135 | 5.2% | 28 |
| pin | 373,102 | 6.0% | 215 | 8.3% | 27 |
| rookEndgame | 335,541 | 5.4% | 148 | 5.7% | 20 |
| discoveredAttack | 314,211 | 5.1% | 154 | 5.9% | 23 |
| opening | 295,613 | 4.8% | 155 | 6.0% | 17 |
| deflection | 269,335 | 4.3% | 148 | 5.7% | 29 |
| quietMove | 260,607 | 4.2% | 168 | 6.5% | 17 |
| pawnEndgame | 230,917 | 3.7% | 131 | 5.0% | 14 |
| hangingPiece | 226,454 | 3.6% | 96 | 3.7% | 15 |
| attraction | 225,771 | 3.6% | 195 | 7.5% | 26 |
| backRankMate | 209,935 | 3.4% | 71 | 2.7% | 3 |
| mateIn3 | 200,354 | 3.2% | 218 | 8.4% | 23 |
| exposedKing | 187,356 | 3.0% | 121 | 4.6% | 22 |
| promotion | 150,009 | 2.4% | 54 | 2.1% | 9 |
| skewer | 137,650 | 2.2% | 108 | 4.1% | 11 |
| discoveredCheck | 108,796 | 1.7% | 127 | 4.9% | 9 |
| queensideAttack | 94,322 | 1.5% | 69 | 2.6% | 8 |
| bishopEndgame | 85,301 | 1.4% | 78 | 3.0% | 4 |
| clearance | 81,958 | 1.3% | 82 | 3.1% | 9 |
| masterVsMaster | 77,367 | 1.2% | 42 | 1.6% | 5 |
| intermezzo | 74,413 | 1.2% | 85 | 3.3% | 10 |
| queenEndgame | 72,788 | 1.2% | 66 | 2.5% | 3 |
| trappedPiece | 68,235 | 1.1% | 72 | 2.8% | 6 |
| pillsburysMate | 67,644 | 1.1% | 31 | 1.2% | 7 |
| zugzwang | 65,246 | 1.0% | 46 | 1.8% | 8 |
| operaMate | 63,940 | 1.0% | 30 | 1.2% | 2 |
| knightEndgame | 51,758 | 0.8% | 52 | 2.0% | 2 |
| queenRookEndgame | 46,988 | 0.8% | 25 | 1.0% | 1 |
| attackingF2F7 | 45,592 | 0.7% | 54 | 2.1% | 4 |
| capturingDefender | 40,638 | 0.7% | 55 | 2.1% | 8 |
| doubleCheck | 32,549 | 0.5% | 85 | 3.3% | 6 |
| mateIn4 | 29,342 | 0.5% | 70 | 2.7% | 11 |
| smotheredMate | 24,631 | 0.4% | 6 | 0.2% | 0 |
| epauletteMate | 22,645 | 0.4% | 43 | 1.7% | 3 |
| interference | 22,398 | 0.4% | 36 | 1.4% | 2 |
| xRayAttack | 22,191 | 0.4% | 34 | 1.3% | 5 |
| equality | 12,878 | 0.2% | 0 | 0.0% | 0 |
| hookMate | 10,846 | 0.2% | 44 | 1.7% | 4 |
| cornerMate | 10,780 | 0.2% | 32 | 1.2% | 3 |
| enPassant | 8,756 | 0.1% | 23 | 0.9% | 2 |
| swallowstailMate | 8,397 | 0.1% | 1 | 0.0% | 0 |
| collinearMove | 7,895 | 0.1% | 19 | 0.7% | 1 |
| triangleMate | 7,741 | 0.1% | 3 | 0.1% | 0 |
| arabianMate | 7,639 | 0.1% | 35 | 1.3% | 1 |
| anastasiaMate | 7,590 | 0.1% | 34 | 1.3% | 3 |
| morphysMate | 7,132 | 0.1% | 5 | 0.2% | 0 |
| blindSwineMate | 6,361 | 0.1% | 22 | 0.8% | 3 |
| mateIn5 | 6,295 | 0.1% | 27 | 1.0% | 5 |
| killBoxMate | 5,440 | 0.1% | 18 | 0.7% | 2 |
| dovetailMate | 4,091 | 0.1% | 19 | 0.7% | 1 |
| bodenMate | 3,801 | 0.1% | 20 | 0.8% | 3 |
| doubleBishopMate | 3,796 | 0.1% | 13 | 0.5% | 0 |
| superGM | 3,243 | 0.1% | 7 | 0.3% | 0 |
| castling | 2,528 | 0.0% | 8 | 0.3% | 1 |
| vukovicMate | 2,445 | 0.0% | 5 | 0.2% | 1 |
| balestraMate | 1,364 | 0.0% | 11 | 0.4% | 0 |
| underPromotion | 1,150 | 0.0% | 3 | 0.1% | 0 |
