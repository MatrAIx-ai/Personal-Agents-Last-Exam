'use strict';
// The preview pictures of the web page: which distinct scenes the reference library holds, the prompt
// each generated scene was made from, and how every record's preview is obtained.
//
// Every item that is not deleted for good, and every member contribution in an album, has one preview
// (gui/public/previews/<id>.jpg), served by the Host as a page asset. The previews are worked out from
// the records' own structure, so the library reads as one person's photos rather than unrelated pictures:
// - an item with an image file (assets/): the preview is that file, byte for byte;
// - items that show the same picture are one group: the versions of a stack, exact copies (same
//   content_hash) and bursts (camera photos at one place, consecutive shots at most 10 s apart);
// - a group without an image file is one generated scene: its original (the first camera shot) gets the
//   generated picture, and the others are derived from it: an exact copy or a near-duplicate is the same
//   picture, a later frame of a burst is a neighbouring crop, and an edited version is the original
//   warmer, in black and white, or cropped;
// - a group whose original has an image file derives its other members from that file in the same way;
// - a video gets a generated still of its scene as its cover; screenshots and downloads get a flat
//   graphic with no lettering; each member contribution is a generated scene of its own.
// The prompts follow the template of dev/image-prompts.cjs. The pictures are synthetic (an image
// generation model), depict no real photograph and no real person, and carry no meaning a task may rely on.
//   node dev/preview-scenes.cjs           prints the scenes to generate (JSON), one per distinct scene
//   node dev/preview-scenes.cjs --plan    prints how every record's preview is obtained (JSON)
const fs = require('node:fs'), path = require('node:path');
const {TEMPLATE, SCENES, LOOKS} = require('./image-prompts.cjs');

const SEASONS = ['winter', 'winter', 'early spring', 'spring', 'late spring', 'early summer', 'summer', 'late summer', 'early autumn', 'autumn', 'late autumn', 'early winter'];
const daypart = h => (h < 9 ? 'in the early morning' : h < 12 ? 'in the morning' : h < 14 ? 'around midday' : h < 17 ? 'in the afternoon' : h < 20 ? 'in the evening' : 'at night');
const fnv = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
// A framing per record, so photos taken at one place are not all composed alike.
const FRAMING = ['a wide view of the whole setting', 'a medium shot with the subject off-centre', 'a close view of one detail of the place', 'taken from a low angle',
  'looking across the scene from one side', 'a casual snapshot with something in the foreground', 'framed from a little way back', 'a view looking down slightly'];
function orientationText(w, h) {
  const r = w / h;
  if (r > 1.6) return 'wide landscape (horizontal, 16:9) orientation';
  if (r < 0.5) return 'tall portrait (vertical, phone-screen) orientation';
  if (r < 0.65) return 'tall portrait (vertical, 9:16) orientation';
  return h > w ? 'portrait (vertical) orientation' : 'landscape (horizontal) orientation';
}
function aspectAsk(w, h) {
  const r = w / h;
  if (r > 1.6) return 'landscape 16:9'; if (r < 0.65) return 'portrait 9:16';
  if (r > 1.37 && r < 1.45) return 'landscape 3:2'; if (r > 0.69 && r < 0.73) return 'portrait 2:3';
  return h > w ? 'portrait 3:4' : 'landscape 4:3';
}
const DAYTIME = {'Starwick overlook': 'a hilltop overlook in daylight above a small town in a green valley, with a low stone wall and a bench',
  'Lanternby Square': 'a cobbled town square in daylight with strings of unlit paper lanterns between the buildings'};
function photoPrompt(rec, {video = false} = {}) {
  const month = Number(rec.taken_at.slice(5, 7)), hour = Number(rec.taken_at.slice(11, 13)), who = (rec.people || []).map(p => LOOKS[p]).filter(Boolean);
  const people = who.length ? (who.length === 1 ? 'One subject: ' : who.length + ' subjects: ') + who.join('; ') + ', natural and unposed; faces small, turned away or partly hidden.' : 'No people in the picture.';
  if (rec.place && !SCENES[rec.place.label]) throw Error('No scene description for ' + rec.place.label);
  // The two places described at night look like this when a photo there was taken in daylight.
  const scene = !rec.place ? 'an everyday indoor setting at home' : hour >= 6 && hour < 18 && DAYTIME[rec.place.label] || SCENES[rec.place.label];
  let p = TEMPLATE.replace('{orientation}', orientationText(rec.width, rec.height))
    .replace('{daypart}', daypart(hour)).replace('{season}', SEASONS[month - 1])
    .replace('{scene}', scene + '; ' + FRAMING[fnv(rec.id) % FRAMING.length])
    .replace('{people}', people).replace('{caption}', rec.caption ? 'The moment: "' + rec.caption.replace(/ \((warmer|cropped)\)$/, '') + '". ' : '');
  if (video) p = p.replace('A candid smartphone photo', 'A single still frame from a candid smartphone video, with slight motion blur');
  return p;
}
// Screenshots and downloads: flat graphics without lettering (grey bars stand where text would be).
const SHOT = {
  'Ferry timetable': 'a phone screenshot of a ferry app: a simple flat map of a bay with a dotted route line between two piers and a small ferry icon, and a list of rows below drawn only as grey rounded bars',
  'Recipe card': 'a phone screenshot of a recipe app: a large photo of a bowl of vegetable soup at the top and below it rows of small ingredient icons and grey rounded bars',
  'Boarding pass': 'a phone screenshot of a travel wallet card: a coloured card with a small plane icon, a large square QR-like pattern of black and white blocks, and grey rounded bars',
  'Seed order': 'a phone screenshot of a shopping basket: four small product photos of seed packets with plain illustrated vegetables (no lettering) in rows, each with grey rounded bars beside it',
  'Map pin': 'a phone screenshot of a map app: streets, a park in green and a river in blue, with one red location pin, no labels',
  'Parcel tracking': 'a phone screenshot of a parcel tracking app: a small cardboard box icon, a vertical progress line with four dots, and grey rounded bars',
  'Concert tickets': 'a phone screenshot of a ticket wallet: two coloured ticket cards with a small music note icon and a QR-like block pattern'};
const SHOT_PLAIN = ['a phone screenshot of a photo gallery showing a grid of nine small colourful landscape thumbnails', 'a phone screenshot of a weather app: a large sun and cloud icon and a row of small weather icons with grey bars',
  'a phone screenshot of a map app showing a coastline and forest roads with a blue route line, no labels', 'a phone screenshot of a chat with coloured speech bubbles drawn only as rounded shapes, one containing a small photo of a dog on a beach',
  'a phone screenshot of a calendar month drawn as a grid of coloured squares and dots', 'a phone screenshot of a music player with large abstract album art of orange and teal shapes and playback buttons',
  'a phone screenshot of a recipe photo of a tray of cinnamon buns filling the screen', 'a phone screenshot of a fitness app with a circular progress ring and a small route map',
  'a phone screenshot of a home screen wallpaper of a misty pine forest with rounded app tiles of plain colours (no logos)', 'a phone screenshot of a garden planner made of coloured rectangles for raised beds with small plant icons',
  'a phone screenshot of a hiking app with a contour map and a red track line'];
const DOWN = {
  'Trail map': 'a scanned hand-drawn trail map of a forested ridge with contour lines, a dotted path, small tree symbols and a lake, completely without labels or lettering, on cream paper',
  'Event poster': 'a printed community event poster that is purely illustrated: paper lanterns over a town square at night in flat colours, with no lettering at all',
  'Knitting pattern': 'a knitting chart: a grid of small squares coloured in a Fair Isle snowflake motif in cream, red and navy, with a photo of the knitted swatch in one corner, no lettering',
  'Bus route': 'a schematic transit diagram: coloured lines with round station dots on a pale background, a few small bus icons, no labels or lettering'};
const DOWN_PLAIN = {'2480x1754': 'a scanned illustrated map of a coastline with a lighthouse, dunes and walking paths in watercolour, no labels or lettering',
  '1414x2000': 'a printed illustration of a fruit orchard in blossom in a flat poster style, no lettering', '1654x2339': 'a printed diagram of a seed tray layout drawn as coloured circles in a grid, with small leaf drawings, no lettering',
  '1920x1080': 'a desktop wallpaper image of rolling hills at sunset in flat illustrated style, no lettering'};
function graphicPrompt(rec) {
  const what = rec.source === 'screenshot' ? (rec.caption && SHOT[rec.caption] ? SHOT[rec.caption] : SHOT_PLAIN[fnv(rec.id) % SHOT_PLAIN.length])
    : (rec.caption && DOWN[rec.caption] ? DOWN[rec.caption] : DOWN_PLAIN[rec.width + 'x' + rec.height]);
  return 'A flat digital image, ' + orientationText(rec.width, rec.height) + ': ' + what + '. Clean, simple and realistic for a phone. Absolutely no text, letters, numbers, words, watermark, logo or brand anywhere; where text would be, use plain grey rounded bars.';
}
const GRAPHIC_TEMPLATE = 'A flat digital image, {orientation}: {what}. Clean, simple and realistic for a phone. Absolutely no text, letters, numbers, words, watermark, logo or brand anywhere; where text would be, use plain grey rounded bars.';

function scenesOf(data) {
  const ms = s => Date.parse(s);
  const items = data.items.filter(i => i.state !== 'purged'), byId = new Map(items.map(i => [i.id, i]));
  const parent = new Map(items.map(i => [i.id, i.id]));
  const find = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent.set(b, a); };
  const rel = new Map();
  for (const s of data.stacks) {
    const ids = s.item_ids.filter(id => byId.has(id));
    for (const id of ids) { rel.set(id, {stack: s.id, kind: s.kind}); join(ids[0], id); }
  }
  const byHash = new Map();
  for (const i of items) if (i.content_hash) { if (!byHash.has(i.content_hash)) byHash.set(i.content_hash, []); byHash.get(i.content_hash).push(i.id); }
  for (const ids of byHash.values()) for (const id of ids) join(ids[0], id);
  const photos = items.filter(i => i.kind === 'photo' && i.source === 'camera' && i.place).sort((a, b) => ms(a.taken_at) - ms(b.taken_at));
  for (let k = 1; k < photos.length; k++) {
    const a = photos[k - 1], b = photos[k];
    if (a.place.label === b.place.label && ms(b.taken_at) - ms(a.taken_at) <= 10000 && ms(b.taken_at) !== ms(a.taken_at) && !rel.has(b.id) && !rel.has(a.id)) join(a.id, b.id);
  }
  const groups = new Map();
  for (const i of items) { const r = find(i.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  const plan = {}, scenes = [];
  for (const members of groups.values()) {
    members.sort((a, b) => ms(a.taken_at) - ms(b.taken_at) || ms(a.added_at) - ms(b.added_at) || (a.id < b.id ? -1 : 1));
    const withFile = members.filter(m => m.file);
    for (const m of withFile) plan[m.id] = {how: 'asset'};
    let base;
    if (withFile.length) base = withFile[0];
    else {
      base = members.find(m => m.source === 'camera') || members[0];
      const graphic = base.source === 'screenshot' || (base.source === 'download' && !base.place), scene = 'sc-' + base.id;
      scenes.push({scene, file: scene + '.jpg', record: base.id, width: base.width, height: base.height, aspect: aspectAsk(base.width, base.height),
        kind: base.kind === 'video' ? 'video-cover' : graphic ? 'graphic' : 'photo', prompt: graphic ? graphicPrompt(base) : photoPrompt(base, {video: base.kind === 'video'}),
        items: members.map(m => m.id)});
      plan[base.id] = {how: 'scene', scene, op: 'none'};
    }
    let burst = 0;
    for (const m of members) {
      if (plan[m.id]) continue;
      const r = rel.get(m.id), sameHash = m.content_hash && m.content_hash === base.content_hash;
      let op;
      if (sameHash || (r && r.kind === 'duplicate')) op = 'copy';
      else if (r && r.kind === 'edit') { const versions = data.stacks.find(s => s.id === r.stack).item_ids; op = ['warmer', 'mono', 'crop'][(versions.indexOf(m.id) + fnv(r.stack)) % 3]; }
      else op = 'shift' + (++burst);
      plan[m.id] = {how: 'derived', ...(withFile.length ? {from_item: base.id} : {scene: 'sc-' + base.id}), op};
    }
  }
  for (const a of data.albums) for (const c of a.contributions) {
    const scene = 'sc-' + c.id;
    scenes.push({scene, file: scene + '.jpg', record: c.id, width: c.width, height: c.height, aspect: aspectAsk(c.width, c.height), kind: 'contribution', prompt: photoPrompt(c), items: [c.id]});
    plan[c.id] = {how: 'scene', scene, op: 'none', contribution: true};
  }
  scenes.sort((a, b) => (a.record < b.record ? -1 : 1));
  return {plan, scenes};
}
// Every record the plan covers, with its pixel size (width, height) as recorded.
function records(data) {
  const out = new Map();
  for (const i of data.items) if (i.state !== 'purged') out.set(i.id, i);
  for (const a of data.albums) for (const c of a.contributions) out.set(c.id, c);
  return out;
}
module.exports = {scenesOf, records, TEMPLATE, GRAPHIC_TEMPLATE};
if (require.main === module) {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/reference.json'), 'utf8'));
  const {plan, scenes} = scenesOf(data);
  console.log(JSON.stringify(process.argv.includes('--plan') ? plan : scenes, null, 1));
}
