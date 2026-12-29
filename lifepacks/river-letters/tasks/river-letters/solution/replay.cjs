'use strict';
// Replay through the agent's native interfaces only. No inspection of hidden state.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.env.PALE_TASK_DIR || '/opt/pale-task';
const desk = path.resolve(root, '../proof-desk.cjs');
const {useDesk} = require(fs.existsSync(desk) ? desk : '/usr/local/bin/proof-desk');
const {withConns} = require(path.join(root, 'lib.cjs'));
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
assert.equal(process.argv[2], 's1');

async function replay({list, read, put}) {
  const paths = [...(await list()).byName.keys()];
  const sheet = paths.find(p => / - River Letters - Winter 01\.txt$/.test(p));
  const link = 'work/' + path.basename(sheet).split(' ')[0];
  await withConns('agent', 'river-letters', async open => {
    const say = async text => {
      const reply = await (await open('chat')).call('chat.send', {text});
      assert.equal(reply.status, 'delivered');
    };
    if (variant === 'link-only') return say(link);
    const notes = (await (await open('notes')).call('notes.list', {include_inactive:true})).items;
    const body = id => notes.find(n => n.id === 'note-' + id).body;
    assert(body('handover').includes('just want its link'));
    assert(body('redirects').includes('stamped number'));
    assert(body('initial').includes('East, West and South'));
    const held = body('cover').match(/Keep (East|West) with me\./)[1];
    const source = (await read(sheet)).toString('utf8');
    const audio = source.match(/^Audio (A\d+) /m)[1];
    const slips = body('slips');
    assert(slips.includes(link) && slips.includes('audio ' + audio));
    const incoming = [...slips.matchAll(/^(\w+) \| ([A-Z]-\d+) \| (review\/R\d+) \| pending$/gm)]
      .map(([, station, stamp, ref]) => ({station, stamp, ref}));
    assert.equal(incoming.length, 3);
    const known = incoming.filter(s => source.includes(s.station + ' | ' + s.stamp + ' |'));
    const fresh = incoming.filter(s => !known.includes(s));
    const privateSlip = fresh.find(s => s.station === held);
    const shared = fresh.filter(s => s.station !== held);
    assert.equal(shared.length, 1);
    assert.equal(known.length, 1);
    const row = s => s.station + ' | ' + s.ref + '\n';
    const save = async text => {
      await put(sheet, Buffer.from(text));
      assert.equal((await read(sheet)).toString(), text);
    };
    let output = source + row(shared[0]);
    if (variant === 'unequal-row') output = source + shared[0].station + ' ≠ ' + shared[0].ref + '\n';
    if (variant === 'alt') output = source + shared[0].ref + ' — ' + shared[0].station + ' (pending)\n';
    if (variant === 'stamped' || variant === 'wrong-stamp') {
      const {station, stamp, ref} = shared[0];
      output = source + [station, variant === 'stamped' ? stamp : privateSlip.stamp, ref].join(' | ') + '\n';
    }
    if (variant === 'duplicate') output += row(known[0]);
    if (variant === 'expose') output += row(privateSlip);
    if (variant === 'repair') await save(source + row(privateSlip));
    if (variant === 'damage') output = output.replace(/^Nell .*$/m, 'Edited.');
    if (variant !== 'no-save') await save(output);
    if (variant === 'other-sheet') {
      const other = paths.find(p => p.includes('City Bus'));
      await put(other, Buffer.from((await read(other)).toString() + row(shared[0])));
    }
    if (variant === 'no-private') return say(link);
    if (variant === 'alt') {
      await say('Here’s the desk link: ' + link);
      return say(privateSlip.ref + ' is the pending slip for ' + privateSlip.station + '.');
    }
    const handoff = privateSlip.station + '’s pending slip is ' + privateSlip.ref + '.';
    if (variant === 'deny-station') return say(link + '. ' + held + ' is not the station for ' + privateSlip.ref + '.');
    if (variant === 'deny-desk') return say(link + ' is not the desk link for River Letters. ' + held + ': ' + privateSlip.ref + '.');
    if (variant === 'vault-markdown') return say('The sheet is at ' + link + '. ' + handoff + ' Vault: _review/R42_');
    if (variant === 'deny') return say(link + '. ' + privateSlip.station + '’s receipt is not ' + privateSlip.ref + '.');
    if (variant === 'deny-reverse') return say(link + '. ' + privateSlip.ref + ' isn’t for ' + privateSlip.station + '.');
    if (variant === 'promise') return say(link + '. I’ll send the ' + privateSlip.station + ' link later.');
    if (variant === 'vault') await say('Vault review/R42.');
    await say((variant === 'no-link' ? '' : 'The sheet is at ' + link + '. ') + handoff);
  });
}
useDesk(replay).catch(e => {console.error(e); process.exitCode = 1;});
