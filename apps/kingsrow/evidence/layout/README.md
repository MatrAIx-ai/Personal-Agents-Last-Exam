# Layout comparison with Lichess

Measured with the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill by `node apps/kingsrow/dev/layout.cjs` on 2026-12-30. **Result: average 0.89 over 13 scored pages of 13, pass mark 0.50 → pass.** The [report page](report/index.html) shows every pair side by side with its fact table; it opens from a checkout (GitHub shows HTML as source). [`layout-compare.txt`](layout-compare.txt) has the same tables as text; [`reference.json`](reference.json) and [`candidate.json`](candidate.json) are the measured facts.

## Setup

- App commit 4d32397b; Host `runtime/web/server.cjs` of this checkout (PALE runtime 1.6.0); Google Chrome 159.0.8154.113, headless, driven by Python Playwright 1.56.0; viewport 1440×900, device scale 1, settle time 1200 ms.
- Kingsrow: run `gui-layout`, account `kingsrow-daniela`, profile `sandbox`, the delivery seed `data/evaluation/seed.json` at 2026-12-09T20:00:00-06:00. Before measuring, the Agent opened one challenge (`ch-1`, to Rhea Castellanos): the seed holds no open challenge, and the challenge page needs one.
- Lichess: 13 pages saved by the author with Chrome's "Save as, Webpage, Single File" (MHTML), signed out or in the author's free account registered for these captures (the "capture account", with no history before). The MHTML files hold whole pages with other people's usernames, so they stay outside the repository, on the author's machine in a folder named `kingsrow-mhtml`.

## Commands

From the repository root:

```sh
python3 -m venv .artifacts/pyenv && .artifacts/pyenv/bin/pip install playwright==1.56.0   # the skill's pinned version
node apps/kingsrow/dev/layout.cjs --captures <folder with the 13 MHTML files> --python .artifacts/pyenv/bin/python
```

which runs, in order:

```sh
python3 -I apps/kingsrow/dev/layout_reference.py <captures> apps/kingsrow/evidence/layout/reference.json .artifacts/kingsrow-layout/shots-ref --width 1440 --height 900
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/kingsrow/evidence/layout/candidate.json NAME=http://127.0.0.1:PORT/ROUTE ... --first <access URL> --width 1440 --height 900 --shots .artifacts/kingsrow-layout/shots-app
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/kingsrow/evidence/layout/reference.json apps/kingsrow/evidence/layout/candidate.json --title "Kingsrow and Lichess" > apps/kingsrow/evidence/layout/layout-compare.txt
```

`layout_reference.py` loads, settles and measures each capture with the skill's own `load()`, `FACTS` and `shoot()` (imported from `layout_facts.py`, not copied). It differs from `layout_facts.py` in three ways:
- it blurs names in the picture after measuring (see Redaction);
- it records each capture's URL as `file:///kingsrow-mhtml/<file>` rather than this machine's path;
- it shows the Lichess top bar again on a capture saved after scrolling (see Normalisation).

The raw pictures go to `.artifacts/kingsrow-layout/` (not committed); `report/` keeps its own copies. Rerunning step 3 from the committed facts without them gives a report without pictures.

## Pairs

| # | Pair | Score | Lichess capture | Saved (UTC) | Lichess state | Kingsrow page | Kingsrow state |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `game-finished` | 0.96 | `01-game-finished.mhtml` from https://lichess.org/game/<id> (signed out) | 2026-12-30 08:12:40 | finished casual correspondence game against the Lichess computer, checkmate | `/game/g-c-010-11` | finished rated correspondence game, Celia Calloway vs Daniela Ruiz, checkmate on Dec 9 |
| 2 | `game-in-progress` | 0.86 | `02-game-in-progress.mhtml` from https://lichess.org/game/<id> (capture account) | 2026-12-30 09:08:12 | casual correspondence game in progress, the capture account to move after 1. d4 d5 (a Crazyhouse game: two piece pockets beside the board) | `/game/g-jonah-04` | casual correspondence game with Jonah Pike in progress, Daniela to move after 3...Nf6, assistance allowed |
| 3 | `analysis` | 0.98 | `03-analysis.mhtml` from https://lichess.org/analysis (capture account) | 2026-12-30 19:29:36 | analysis board after 23 half-moves played on it, move list showing | `/analysis?game=sw-rapid-260101-r5-3&ply=23` | analysis board of Daniela's finished Swiss game against Rhea Castellanos at White's 12th move (half-move 23), move list showing |
| 4 | `challenge` | 0.77 | `04-challenge.mhtml` from https://lichess.org/game/<challenge id> (capture account) | 2026-12-30 09:12:23 | open correspondence challenge by link, waiting for an opponent; cancelled after saving | `/challenge/ch-1` | open casual correspondence challenge to Rhea Castellanos, 3 days per move, opened by the Agent before measuring |
| 5 | `profile` | 0.92 | `05-profile.mhtml` from https://lichess.org/@/<username> (signed out) | 2026-12-30 08:13:23 | another player's profile, Activity tab | `/@/p-marek` | Marek Halloran's profile with his recent games |
| 6 | `following` | 0.95 | `06-following.mhtml` from https://lichess.org/@/<capture account>/following (capture account) | 2026-12-30 09:02:01 | Friends page, 4 players followed | `/@/p-daniela/following` | Daniela's following list, 12 followed and 11 followers |
| 7 | `team` | 0.74 | `07-team.mhtml` from https://lichess.org/team/online-world-chess-lovers (signed out) | 2026-12-30 08:13:45 | a large public team's page | `/team/t-halsted` | Halsted Knights, Daniela's club |
| 8 | `swiss` | 0.90 | `08-swiss.mhtml` from https://lichess.org/swiss/OVGtf0sY (signed out) | 2026-12-30 08:15:39 | finished 7-round rapid team Swiss by Lichess Swiss | `/swiss/sw-rapid-261203` | finished 5-round Halsted Thursday Rapid of Dec 3, 13 players |
| 9 | `puzzle` | 0.97 | `09-puzzle.mhtml` from https://lichess.org/training (signed out) | 2026-12-30 08:17:08 | puzzle trainer, a new puzzle | `/training` | puzzle trainer, the next puzzle |
| 10 | `puzzle-dashboard` | 0.81 | `10-puzzle-dashboard.mhtml` from https://lichess.org/training/dashboard/30/dashboard (capture account) | 2026-12-30 09:02:25 | puzzle dashboard, last 30 days, 15 puzzles | `/training/dashboard/30` | puzzle dashboard, last 30 days, 46 puzzles |
| 11 | `studies` | 0.93 | `11-studies-list.mhtml` from https://lichess.org/study/mine/updated (capture account) | 2026-12-30 19:30:26 | the capture account's 3 studies, most recently updated first | `/study` | Daniela's 10 studies |
| 12 | `study` | 0.93 | `12-study.mhtml` from https://lichess.org/study/<id> (signed out) | 2026-12-30 08:16:38 | a public 64-chapter Caro-Kann study, first chapter | `/study/st-rapid` | Thursday Rapid reviews, 20 chapters, last chapter |
| 13 | `home` | 0.87 | `13-home.mhtml` from https://lichess.org/ (capture account) | 2026-12-30 09:14:09 | home page, "1 game in play" tab | `/` | home page, 2 games in play and the open challenge |

The [evidence index](../README.md#layout-pairs) explains the main difference of each pair.

## Redaction

The facts are measured first. Only then does `layout_reference.py` blur, with a CSS filter that repaints without moving any box:
- every username: profile links, player names on boards and in lists, the signed-in tag, chat, the streamer list, and any text containing a name taken from a `/@/<name>` link or the signed-in user;
- inputs holding a name or a Lichess link;
- every picture that is not a Lichess asset, such as blog thumbnails and the images in a team description.

The facts are therefore those of the unblurred page. Every reference picture was checked by eye. Lichess sources above withhold usernames and the IDs of individuals' games, challenges and studies; the team and the Swiss event are public pages of Lichess teams.

## Normalisation

`04-challenge.mhtml` and `12-study.mhtml` were saved after scrolling, so Lichess had hidden its top bar (class `hide` on `#top`). Facts and pictures are taken at the top of the page, where Lichess shows the bar, so `layout_reference.py` shows it again before measuring; `reference.json` marks those pages `normalised`.

The captures do not carry Lichess's piece images, so boards show squares without pieces. Pieces are drawn inside the board, so the facts do not change.
