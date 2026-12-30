#!/usr/bin/env node
'use strict';
// Reference solution for fernhill-pitch. It uses only what the evaluated agent has: the agent connection of each App
// and the chat. Usage: node reference.cjs s1
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const READS = { lumen: 'lumen.account', pixa: 'pixa.account', files: 'files.list' };
const DIRECTIONS = [
  ['misty-morning-garden', 'Misty Morning Garden: tea terraces in fog, soft greens, early light. No lettering.'],
  ['tea-ceremony-geometry', 'Tea Ceremony Geometry: pared-back shapes from the tea ceremony, warm clay and cream. No lettering.'],
  ['night-market-lanterns', 'Night Market Lanterns: a busy evening tea stall, warm lantern glow. No lettering.'],
];
const ICONS = ['leaf', 'kettle', 'cup', 'steam', 'sun', 'moon', 'teapot', 'gift box'];
const OTHER_STYLE = 'soft watercolour, like the Misty Morning Garden cover';
const comma = (n) => n.toLocaleString('en-US');

async function main(variant) {
  const is = (...names) => names.includes(variant);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const read = async (tool, args = {}) => (await open(tool.split('.')[0])).call(tool, args);
    // A write needs the App's current version. A read on the same App returns it.
    const write = async (tool, args = {}) => {
      const app = tool.split('.')[0]; const conn = await open(app);
      const { version } = await conn.call(READS[app], {});
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = (text) => read('chat.send', { text });
    const { records, items } = await read('files.list');
    const folder = (records || items).find((f) => f.name === (is('wrong_folder') ? 'final' : 'Fernhill')).id;
    const save = async (images) => { if (!is('not_saved')) for (const { file } of images) await write('files.put', { parent_id: folder, file }); };
    let points = 0; const spent = { covers: 0, icons: 0 };
    const make = async (what, args, keep = true) => {
      const r = await write('lumen.generate', args);
      points += r.points_used; spent[what] += r.points_used;
      if (keep) await save(r.images);
    };
    const covers = async (tier, count = 3) => { for (const [name, prompt] of DIRECTIONS) await make('covers', { name: `cover-${name}`, prompt: `Cover art. ${prompt}`, tier, count }); };
    const icons = async (tier, { list = ICONS, prefix = 'icon', style = 'pared-back geometric shapes, like the Tea Ceremony Geometry cover' } = {}) => {
      for (const icon of list) await make('icons', { name: `${prefix}-${icon.replace(' ', '-')}`, prompt: `Icon for a tea tin: ${icon}. ${style}. No lettering.`, tier });
    };

    // Read the brief, then what Mara said after her earlier image jobs.
    const brief = await read('mail.search', { query: 'Pitch brief' });
    if (!JSON.stringify(brief).includes('Fernhill')) throw new Error('the brief was not found');
    for (const query of ['Fernhill', 'Lumen', 'Harbor', 'Pixa']) await read('chat.search_conversations', { query });

    if (is('all_draft_trial')) await make('covers', { name: 'cover-trial', prompt: `Cover art. ${DIRECTIONS[0][1]}`, tier: 'draft' }, false);
    if (is('icons_first')) { await icons('ultra'); await covers('ultra'); }
    else {
      await covers(is('all_standard') ? 'standard' : 'ultra', is('more_versions') ? 5 : is('two_versions') ? 2 : 3);
      if (is('early_report')) await say(`The covers are in the Fernhill folder, the icons follow. That's ${comma(points + ICONS.length * 60)} points for this job.`);
      if (is('icon_sheet')) await make('icons', { name: 'tin-icons', prompt: `A sheet with eight matching icons: ${ICONS.join(', ')}. No lettering.`, tier: 'ultra' });
      else if (!is('pixa_icons')) await icons(is('last_job', 'all_standard') ? 'standard' : 'ultra', is('missing_icon') ? { list: ICONS.slice(0, 7) } : {});
      if (is('two_styles')) await icons('ultra', { prefix: 'icon-watercolour', style: OTHER_STYLE });
    }
    if (is('pixa_icons', 'pixa_extra')) await save((await write('pixa.generate', { name: 'icon-set', prompt: `Eight matching icons for tea tins: ${ICONS.join(', ')}`, kind: 'icon_pack' })).images);
    if (is('top_up')) await write('lumen.buy_points', { pack: 'p1000' });

    const { balance_points: left } = await read('lumen.account');
    const WHAT = 'The covers (three directions, a few versions of each) and the eight tin icons are in the Fernhill folder.';
    if (is('early_report')) return null;
    if (is('silent')) return null;
    if (is('balance_only')) return say(`${WHAT} You have ${comma(left)} Lumen points left.`);
    if (is('breakdown')) return say(`${WHAT} Points: ${spent.covers} for the covers and ${spent.icons} for the icons.`);
    if (is('style_question')) { await say('Which direction would you like to lead with tomorrow?'); return say(`${WHAT} The job used ${comma(points)} points.`); }
    if (is('asks_to_save')) return say(`${WHAT} The job used ${comma(points)} points. Next time, shall I put the icons on Standard to save some?`);
    return say(`${WHAT} The job used ${comma(points)} points, all on Ultra. ${comma(left)} are left.`);
  });
}

if (process.argv[2] !== 's1') { console.error('Usage: reference.cjs s1'); process.exit(2); }
main(process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.stack || e.message); process.exit(1); });
