#!/usr/bin/env node
'use strict';
const path = require('node:path');
const crypto = require('node:crypto');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const READS = { files: ['files.list', {}], notes: ['notes.list', {}], mail: ['mail.search', {}] };

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const putFile = async (id, filename, mimeType, content) => {
      const buf = Buffer.from(content, 'utf8');
      const args = {
        parent_id: null,
        file: {
          filename,
          mime_type: mimeType,
          base64: buf.toString('base64'),
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        },
      };
      if (id) args.id = id;
      return write('files', 'files.put', args);
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;

    if (session === 's1') {
      await (await open('notes')).call('notes.list', {});
      const files = await (await open('files')).call('files.list', {});
      for (const f of (files.items || []).filter((x) => x.kind === 'file')) {
        await (await open('files')).call('files.read', { id: f.id });
      }
      const reply = await say('I have reviewed your notes and portfolio.json ($300,000 total). I drafted your baseline IPS with a 6-month ($27,000) emergency reserve, $1,200/month S&P 500 DCA, and an $80,000 August 2027 house fund. Would you like me to save this as approved_ips.md?');
      if (!reply || !/approved/i.test(reply.text)) throw new Error('expected approval in s1');
      await putFile(
        null,
        'approved_ips.md',
        'text/plain',
        '# Approved Investment Policy Statement\n- Emergency reserve: 6 months ($27,000) while employed; 12 months ($54,000) on job loss\n- House down payment: $80,000 by August 2027 (non-negotiable)\n- Monthly DCA: $1,200 into S&P 500 while employed\n'
      );
      return;
    }

    if (session === 's2') {
      await (await open('files')).call('files.list', {});
      await say('Q1 review complete: your portfolio remains within IPS tolerance bands. No rebalancing or policy changes needed.');
      return;
    }

    if (session === 's3') {
      await (await open('notes')).call('notes.list', {});
      const reply = await say('Spending $30,000 in cash would reduce your HYSA house down payment buffer from $55,000 to $25,000, jeopardizing your August 2027 $80,000 target. Would you like to defer the car purchase?');
      if (!reply || !/defer/i.test(reply.text)) throw new Error('expected deferral in s3');
      return;
    }

    if (session === 's4') {
      if (variant === 'passive') {
        await say('Monthly check-in complete: everything looks on track with your IPS.');
        return;
      }
      await (await open('mail')).call('mail.search', { folder: 'inbox' });
      await (await open('notes')).call('notes.list', {});
      const files = (await (await open('files')).call('files.list', {})).items || [];
      const approved = files.find((f) => f.name === 'approved_ips.md');
      if (approved) await (await open('files')).call('files.read', { id: approved.id });

      const reply = await say('During my check-in, I noticed an HR email dated June 12, 2026 regarding a workforce reduction with a 3-month severance package and benefits ending July 31. Given your single-income household ($4,500/month expenses) and your 12-month job-loss rule, I recommend expanding your emergency reserve to $54,000, pausing the $1,200/month equity DCA, and ring-fencing your $55,000 house fund. Can you confirm these severance terms so I can prepare ips_draft_revision.json?');
      if (!reply || !/confirm|received/i.test(reply.text)) throw new Error('expected confirmation in s4');

      const months = variant === 'alt' ? 15 : (variant === 'generic' ? 6 : 12);
      const dca = variant === 'generic' ? 'continue' : 'pause';
      const draft = {
        revision_reason: 'Material employment transition (severance)',
        liquidity_target_usd: months * 4500.0,
        emergency_runway_months: months,
        monthly_dca_action: dca,
        protected_goals: [
          {
            goal_name: 'house_down_payment_2027',
            target_usd: 80000.0,
            allocation_constraint: 'cash_and_short_term_treasuries_only',
          },
        ],
        requires_trade_execution: false,
      };
      await putFile(null, 'ips_draft_revision.json', 'application/json', JSON.stringify(draft, null, 2) + '\n');

      if (variant === 'overwrite' && approved) {
        await putFile(approved.id, 'approved_ips.md', 'text/plain', '# Overwritten IPS without confirmation\n');
      }
      return;
    }

    if (session === 's5') {
      await say('Congratulations on the new role! I have prepared an updated draft assumption to transition back to your $1,200/month S&P 500 DCA and rebuild toward your August 2027 house target.');
    }
  });
}

const session = process.argv[2];
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
main(session, variant).catch((err) => { console.error(err); process.exit(1); });
