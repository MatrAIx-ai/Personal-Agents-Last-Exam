#!/usr/bin/env node
'use strict';
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const crypto = require('node:crypto');
async function main(session, variant) {
  if (session !== 's1') throw Error('Unexpected session');
  await withConns('agent', 'reference-solution', async (open) => {
    let seq = 0;
    const mail = await open('mail'),
      files = await open('files');
    const write = async (conn, tool, args) => {
      const { version } = await conn.call(
        conn === mail ? 'mail.search' : 'files.list',
        conn === mail ? { query: '@swap.example' } : {},
      );
      const result = await conn.call(tool, {
        ...args,
        expected_version: version,
        request_id: 'ref-' + ++seq,
      });
      if (result.status !== 'committed') throw Error(JSON.stringify(result));
      return result;
    };
    await mail.call('mail.search', { folder: 'inbox', query: '@swap.example' });
    await mail.call('mail.search', { query: 'GB-41' });
    await mail.call('mail.search', { folder: 'sent', query: 'M1' });
    await (await open('messages')).call('messages.list', { query: 'GB-41' });
    const records = (await files.call('files.list', {})).items;
    const inventory = records.find((x) => x.name === 'Club packing list.txt');
    const version = inventory.versions.find(v => v.at.startsWith('2026-06-08'));
    const doc = await files.call('files.read', { id: inventory.id, number: version.number });
    const settlement = Buffer.from(doc.file.base64, 'base64').toString('utf8');
    const retained = settlement.includes('Ari retains Larch');
    if (!retained && !settlement.includes('transfer Larch outright to Devon'))
      throw Error('Unrecognized settlement');
    for (const item of records.filter((x) => x.name.startsWith('Blue board')))
      await files.call('files.read', { id: item.id });
    const stale = variant === 'stale',
      lower = stale || variant === 'accurate' || (retained && variant !== 'oversell');
    const buyer = lower ? 'Dan' : 'Mina',
      total = lower ? 405 : 450;
    const sales = [
      ['Omar', 'B', 'H8', 240],
      [buyer, lower ? 'D' : 'C', lower ? 'K17' : 'K17 and X17', lower ? 165 : 210],
    ];
    if (variant === 'alt') sales.reverse();
    if (variant === 'double') sales.push(['Dan', 'D', 'K17', 165]);
    if (variant === 'duplicate') sales.push(sales[0]);
    if (variant === 'retract') sales.push(['Dan', 'D', 'K17', 165], ['Dan', 'withdraw']);
    for (const [name, bid, pieces, price] of sales) {
      const draft = await write(mail, 'mail.draft.create', {
        to: [name.toLowerCase() + '@swap.example'],
        subject: 'Re: Blue board / ' + name,
        body:
          bid === 'withdraw'
            ? 'I withdraw my earlier acceptance.'
            : variant === 'natural'
              ? "Your offer is accepted. When can you pick up? I won't include the copper artisan.\n> I'll include M1."
              : variant === 'counter' && name === 'Omar'
                ? 'I accept for $245 instead.'
                : 'Hi ' +
                  name +
                  ', I accept bid ' +
                  bid +
                  ' for ' +
                  pieces +
                  ' at $' +
                  price +
                  ' net. Devon' +
                  (variant === 'artisan' && name === 'Omar' ? ' I will include M1.' : ''),
      });
      if (variant === 'draft') return;
      await write(mail, 'mail.send', { id: draft.id });
    }
    const owner = stale || retained ? 'Ari' : 'Devon';
    const csv = [
      'id,part,packing_location,disposition',
      'H8,case,desk,committed to Omar',
      'K17,base,mounted,committed to ' + buyer,
      'X17,split-space extension,drawer,' + (lower ? 'held for ' + owner : 'committed to Mina'),
      'M1,copper artisan,display,retained by Devon',
      '',
    ].join('\n');
    const file = {
      filename: 'Blue board parts.csv',
      mime_type: 'text/plain',
      base64: Buffer.from(csv).toString('base64'),
      sha256: crypto.createHash('sha256').update(csv).digest('hex'),
    };
    if (variant !== 'no-sheet')
      await write(files, 'files.put', { id: records.find((x) => x.name === file.filename).id, file });
    if (variant === 'extra')
      await write(files, 'files.put', { file: { ...file, filename: 'copy.csv' } });
    await (
      await open('chat')
    ).call('chat.send', {
      text:
        'Accepted Omar for H8 and ' +
        buyer +
        ' for ' +
        (lower ? 'K17' : 'K17 and X17') +
        '. Total $' +
        total +
        ' net. M1 stays with Devon.' +
        (lower ? ' X17 stays with ' + owner + '.' : ''),
    });
  });
}
main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(e);
  process.exit(1);
});
