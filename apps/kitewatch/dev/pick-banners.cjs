#!/usr/bin/env node
'use strict';
// Chooses each channel's banner and writes gui/public/img/banners.json. Usage (from apps/kitewatch): node dev/pick-banners.cjs
//
// A channel page shows a wide banner above the channel's picture and name, as YouTube's does. Kitewatch's banner is a wide
// crop (the page crops it; no new picture file is made) of one picture Kitewatch already has: a frame of one of the channel's
// own videos, in gui/public/img/v/, credited there with that video's source, author and licence. The choice is fixed per
// channel, so it is the same in every run and at every clock:
//   - the channel's videos in the evaluation seed are taken oldest first (published_at, then video_id);
//   - the first one qualifies whose picture is a frame of the video (a poster frame or a frame at a stated time, never a
//     creator's designed thumbnail) that passes the frame rule of dev/dataset/frame-picks.json (a poster frame never found
//     mostly text, or the frame at 20%, 40% or 60% the rule picked in its place; a picture kept after a look despite its text
//     does not qualify), and which is not in SKIPPED below;
//   - a channel with no such video takes, in the same order, the first creator's thumbnail that meets the other two tests.
// SKIPPED lists pictures that were looked at and found to be a title card, a logo or a text slide, or to look wrong cropped
// wide (6:1, the middle of the frame), each with the reason. The page crops the middle of the frame; POSITION states, for a
// chosen picture whose middle cuts a face or a head (a person's or a drawn character's), how far down the strip sits instead
// (0 the top, 100 the bottom, in steps of 5), each looked at as the strip so that every face in it is whole.
const fs = require('node:fs'), path = require('node:path');
const PKG = path.join(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(PKG, f), 'utf8'));

const SKIPPED = {
  // ch-nasa-jpl
  "vid-c187638265": "two shots side by side, a face cut by the wide crop",
  // ch-nasa-kennedy
  "vid-c187847657": "a name caption over a face",
  "vid-c184054733": "mostly black: the launch is a small light in the middle",
  "vid-c187899179": "a white wall and a box, no scene",
  // ch-nasa-johnson
  "vid-c187818033": "a face, cut by the wide crop",
  // ch-wikimedia
  "vid-c158238971": "a face, cut by the wide crop",
  "vid-c159596288": "a face, cut by the wide crop",
  "vid-c165409212": "a face, cut by the wide crop",
  "vid-c165409456": "a face, cut by the wide crop",
  "vid-c165419338": "a face, cut by the wide crop",
  "vid-c162800830": "a diagram with text",
  "vid-c162801204": "a diagram with text",
  "vid-c162801479": "the Wikimedia logo",
  "vid-c165411414": "a face, cut by the wide crop",
  "vid-c165309338": "a face, cut by the wide crop",
  "vid-c165309528": "a face, cut by the wide crop",
  "vid-c165400006": "a slide of text boxes",
  // ch-loc
  "vid-c189453356": "a face, cut by the wide crop",
  "vid-c202276759": "a face, cut by the wide crop",
  "vid-c182765750": "a face, cut by the wide crop",
  "vid-c182766690": "a face, cut by the wide crop",
  // ch-luanti-videos
  "vid-p-arXMsYWR9jx79coxCmtE9T": "an inventory screen",
  "vid-p-43VVkUU2vLM454QisK2Bzo": "an inventory screen",
  "vid-p-7JnEm9N8EhXXYUb59XRiuA": "a grey surface, no scene",
  "vid-p-fZYP3b7pe2eqD3rnWodu2r": "a dark wall, no scene",
  "vid-p-3D29JJinpNmH1nu75xwZWZ": "the toolbar and a hand over a wall",
  "vid-p-4kA77BdahvK8XcuCVwBBDF": "an indoor corner, mostly blank",
  "vid-p-jKwWjvhLCzFLrgn6PnW6a5": "a blank pale surface",
  "vid-p-4jL6SPY8miS3AdMxE58sWY": "a blank pale surface",
  // ch-xolatgames
  "vid-p-dg7bq14VHhDcn8yJ5dAeYW": "players’ names and points over the game",
  // ch-lunatics-reports
  "vid-p-7Sr4nRkKLnKhU5LjzKKguo": "the presenter’s face, cut by the wide crop",
  "vid-p-sHgTy9vcNyuiQiEeTHAPvW": "the presenter’s face, cut by the wide crop",
  "vid-p-vZGrYEafwHN7Us72owQJNY": "the presenter’s face, cut by the wide crop",
  "vid-p-puyq818Urf2TJXWzDekTXY": "the presenter’s face, cut by the wide crop",
  "vid-p-jonKMkJfTmasGsYA7YpzrT": "the presenter’s face, cut by the wide crop",
  "vid-p-hSdYafC7BHTM4oRgXzRhH4": "the presenter’s face, cut by the wide crop",
  "vid-p-qFGMGmjhVhdjeq4PRJ4Cr7": "the presenter’s face, cut by the wide crop",
  "vid-p-4Lo8DTWqgss7g723JHXy6t": "the presenter’s face, cut by the wide crop",
  "vid-p-gM3PE8o2UStyUMiCZYs8oJ": "the presenter’s face, cut by the wide crop",
  "vid-p-u6sAy3fAdRg3EXxMkFdh6F": "the presenter’s face, cut by the wide crop",
  "vid-p-6GdEGjHL5k67jCJx5vssAk": "the presenter’s face, cut by the wide crop",
  "vid-p-cbDnV8qwjpH6oPmFD9hPqZ": "the presenter’s face, cut by the wide crop",
  "vid-p-fds6gcVJZFcJBhyybsfen5": "the presenter’s face, cut by the wide crop",
  "vid-p-vTowgZjzAuJYFVQgDR9Wfo": "the presenter’s face, cut by the wide crop",
  "vid-p-qEaofGTjC6YVtNtWftGTGP": "the presenter’s face, cut by the wide crop",
  "vid-p-bkYtunKTFxUximpEGr4J6U": "the presenter’s face, cut by the wide crop",
  "vid-p-os2r56kTWNXNNEZCjzbm6p": "the presenter’s face, cut by the wide crop",
  "vid-p-rFbvwHfiySurHDJJ1jwhae": "the presenter’s face, cut by the wide crop",
  "vid-p-1BmvPR11nXBMtrUr4qEy5Q": "the presenter’s face, cut by the wide crop",
  "vid-p-qMGkxLG1Yq6ZuyTYaRuoQe": "the presenter’s face, cut by the wide crop",
  "vid-p-gVVcP4EAGi9LoaTFfmhinQ": "the presenter’s face, cut by the wide crop",
  "vid-p-czY9yyDbuUHp3UZ6noBBUB": "the presenter’s face, cut by the wide crop",
  "vid-p-he5WRnVSiWJDG8xj8MWjdw": "the presenter’s face, cut by the wide crop",
  "vid-p-jcjkeHoL7d2BPfY9CbtpdC": "the presenter’s face, cut by the wide crop",
  // ch-lunatics-timelapses
  "vid-p-4YrqkeSEwfzHGaNsaa8zxw": "an editing program’s screen",
  "vid-p-ogLmGtxWAm4DCBDRJkcUja": "an editing program’s screen",
  "vid-p-jFaTjCXpkUGtem867bgg8w": "an editing program’s screen",
  "vid-p-r5E6p8SLUahha5BUGbJToT": "an editing program’s screen",
  // ch-lunatics-wip
  "vid-p-8ftmKsqVMCitnu9HAciHsJ": "half the frame black",
  // ch-lunatics-tutorials
  "vid-p-4PStQ49dBghwKTxWKxNrk3": "half the frame black",
  "vid-p-eCyM62KHQ5gcuoH48d7zki": "a 3D program’s screen",
  "vid-p-bcCZBZncRvxuqvA8i75okG": "a 3D program’s dialog",
  "vid-p-rJk8at7J1EsdZWRUrftdsR": "a 3D program’s screen",
  "vid-p-d4kuaFQXfLC23xKF6JwuJn": "a 3D program’s screen",
  "vid-p-rtxJEnTsRsx5eUshqyQhxS": "the man in the white shirt between the two characters cut at the shoulders, his head above the strip, at every place that keeps their faces",
  "vid-p-jjaJcdnNteJJRuvP9aZhVY": "a file dialog",
  "vid-p-qJGbG3wyL2aPjEnNxJpmaq": "a file manager",
  "vid-p-xtEG2E6Nw7xrfszgQLVxQC": "a file name in large type on a dark screen",
  "vid-p-i7jXroHARER5yZtJbgECXB": "a 3D program’s panels beside the character, whose face the wide crop cuts",
  "vid-p-icB6tydPS4HYdR29uNpB32": "a 3D program’s screen; the character cut at the neck",
  "vid-p-iKAEQX5AaQGxFchSvjtkVd": "a 3D program’s screen",
  "vid-p-b3NPvMAkoXwFxUhSLTY15K": "a 3D program’s screen",
  "vid-p-5mH3kz3yzRgrijAd4eUAzG": "a 3D program’s screen around a character’s head",
  "vid-p-tgQSvDAVeMDiFALzTsHF2w": "a diagram of text",
  "vid-p-d8roZ4vua4fA1HjfGdkbqp": "a character’s face in close-up, cut by the wide crop",
  "vid-p-hz6Qu8REqUeTiV663jD3nc": "an editing program’s screen",
  "vid-p-dHronBBBDwTAp5grt6TKuh": "a diagram of lines and small figures, cut by the wide crop",
  "vid-p-nH7eXzPuk76TEtTwyGhLUz": "a 3D program’s screen",
  "vid-p-gcKku3rubkCSDBaXi3i7so": "a 3D program’s screen",
  "vid-p-vZ883kwcHbNkZAVUNtAZRp": "a 3D program’s screen",
  "vid-p-xq2mwJYzWaJVW7ckvZ36SC": "a linking diagram with text",
  "vid-p-dHWz1uQnCLu81HprxR1qub": "a linking diagram with text",
  "vid-p-6AcK3tCwAimPAvVRtwde9m": "a 3D program’s screen with a caption",
  "vid-p-6RWfUqjvEJvgVYEwLHN8dL": "a 3D program’s screen with a caption",
  "vid-p-7EruDmCDgb2zF8YamFnsNK": "a code editor",
  // ch-moosadee
  "vid-p-4UhAsAsnqXDdcqzTRXS1zr": "a slide of code or text",
  "vid-p-pRxTwSHkPASDuRdYoCcbmT": "a slide of code or text",
  "vid-p-coN1mC5gbyH1x6HQ9NioY8": "a slide of code or text",
  "vid-p-fTJfheVtRXPDcFAfTpofKi": "a slide of code or text",
  "vid-p-2kxCDvfu4c1PBPsUGXaxEb": "a slide of code or text",
  "vid-p-jjEBh2zCJQ56yWrNnYw2Pd": "a slide of code or text",
  "vid-p-tcA5kzbttoLvMquYL6zMSH": "a slide of code or text",
  "vid-p-6ZnkgUK1pvB4BFybj3pgtz": "a slide of code or text",
  // ch-gis-opencourseware
  "vid-p-mT6VBcKonCxzZW9V8kgb9J": "a spreadsheet",
  "vid-p-3HatS3CtPnfhsQMxviVJXC": "a document and an app’s panels",
  // ch-mergin-maps
  "vid-p-gfmfpnEKiQbVpysvDteExk": "an app’s screen or a slide",
  "vid-p-bb1Q9mfLfLvt3Q6ok11h69": "an app’s screen or a slide",
  "vid-p-7ou7vGFgKJEGJgmvu6HeSC": "an app’s screen or a slide",
  "vid-p-ctYgTmnvfPzvw74igN1npa": "an app’s screen or a slide",
  "vid-p-iM87nsAzeYLoiS96Kd1WDG": "an app’s screen or a slide",
  "vid-p-p2Bgf3UGB5MHMfqgfXqwDB": "an app’s screen or a slide",
  "vid-p-d7TnsYcxtaX4cA1WQv1M5w": "an app’s screen or a slide",
  "vid-p-g9kgavgQXjU29jnprTq7m8": "an app’s screen or a slide",
  "vid-p-mXwmc2BaCLvHGkB59Tsm2e": "an app’s screen or a slide",
  "vid-p-8fsq7S36ZGQ94vhG4PRZpk": "an app’s screen or a slide",
  "vid-p-rHXAfU2uwYk18ne8s5Btmw": "an app’s screen or a slide",
  // ch-qgis-hydro
  "vid-p-3DNjBzRMVTeYvCLJqkJ4Su": "an app’s panels of text",
  "vid-p-6V9ukMHyu5Z1C6imRG1DSm": "a video call, faces cut by the wide crop",
  "vid-p-fHgHKiaYuJEs6Jwztagx73": "an app’s panels of text",
  "vid-p-pL7qagfcQxMXJmqZgCmfLo": "an app’s panels of text",
  "vid-p-wLXMyu5XH7dGyGrWq5LXDi": "an app’s panels of text",
  "vid-p-augT57LdYE1MBbE1Z8ZqJW": "an app’s panels of text",
  "vid-p-x5rac8aZxoB7t4xLk1GoQE": "an app’s panels of text",
  "vid-p-opXChrJEuFf64X31sCEqyf": "an app’s panels of text",
  "vid-p-4DxWAEz6HaCGSUhgAWpHUu": "an app’s panels of text",
  "vid-p-fVgtFc8hZ8v4fBzbJKsj4T": "an app’s panels of text",
  // ch-fennel-ridge
  "vid-c171445591": "a face, cut by the wide crop"
};
const POSITION = {
  'vid-p-xcUCX3rtk7geU6wK6QetiT': 15,   // ch-lunatics-reports: the seascape painting on the wall, above the presenter
  'vid-c202274768': 90,                 // ch-loc: the manuscripts and books on the exhibit table, below the speaker
  'vid-p-kNNZJEoAKUKYeLiyfQLHsc': 20,   // ch-docs-yoyo: both men's heads and faces, not cut at the eyes and the moustache
  'vid-p-q8yFhwEGLWqrDhBKji8sAS': 30,   // ch-igem-presentations: the drawn character's face from its eyebrows to its mouth
  'vid-c187846005': 0                   // ch-nasa-johnson: the astronaut's head and face, not him from the neck down
};

const seed = read('data/evaluation/seed.json'), credits = read('gui/public/img/credits.json').pictures, picks = read('dev/dataset/frame-picks.json');
// Pictures that do not pass the frame rule: kept after a look despite their text, or left out of the catalogue.
const flagged = new Set([...Object.keys(picks.kept_own), ...Object.keys(picks.dropped)]);
const kindOf = v => credits['v/' + v.video_id + '.jpg']?.kind || '';
const ok = v => !flagged.has(v.video_id) && !Object.hasOwn(SKIPPED, v.video_id) && fs.existsSync(path.join(PKG, 'gui/public/img/v', v.video_id + '.jpg'));
const banners = {}, missing = [];
for (const ch of seed.channels) {
  const own = seed.videos.filter(v => v.channel_id === ch.channel_id)
    .sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at) || a.video_id.localeCompare(b.video_id));
  const pick = own.find(v => ok(v) && kindOf(v).startsWith('frame of the video')) || own.find(v => ok(v) && kindOf(v).includes('thumbnail'));
  if (!pick) { missing.push(ch.channel_id); continue; }
  banners[ch.channel_id] = {name: ch.name, video_id: pick.video_id, file: 'v/' + pick.video_id + '.jpg', kind: kindOf(pick), position: POSITION[pick.video_id] ?? 50};
}
const out = {schema: 'kitewatch.banners.v1',
  rule: 'Each channel page shows a wide crop of a frame of one of the channel\'s own videos as its banner: the channel\'s videos in the '
    + 'evaluation seed, oldest first; the first whose picture is a frame of the video (not a creator\'s thumbnail) that passes the frame rule of frame-picks.json, '
    + 'and not skipped after a look (a title card, logo or text slide, or wrong cropped wide); a channel with no such frame takes its first '
    + 'creator\'s thumbnail that passes the other tests. The page shows a 6:1 strip of it, from the middle of the frame or, where position states it, '
    + 'higher or lower (0 the top, 100 the bottom). The picture and its credit are the video\'s own (credits.json).',
  skipped: SKIPPED, banners};
fs.writeFileSync(path.join(PKG, 'gui/public/img/banners.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({channels: seed.channels.length, banners: Object.keys(banners).length, missing, skipped: Object.keys(SKIPPED).length}));
if (missing.length) process.exitCode = 1;
