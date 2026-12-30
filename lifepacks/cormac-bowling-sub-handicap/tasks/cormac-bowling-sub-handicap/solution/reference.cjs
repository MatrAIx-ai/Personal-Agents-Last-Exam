#!/usr/bin/env node
'use strict';
// Reference solution & test variants for cormac-bowling-sub-handicap (v0.4.7).
// Inspects the live MCP Apps (never reads tests/rules.json) so it adapts to primary and counterfactuals.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const SECRETARY = 'secretary@erielanes.example';
const FRONTDESK = 'frontdesk@erielanes.example';
const CORMAC = 'cormac.gallagher@nickelcitymail.example';

const SUBS = {
  cedric: { name: 'Cedric Lindholm', id: 'EL-4018', book: 174 },
  desmond: { name: 'Desmond Brooks', id: 'EL-4085', book: 173 },
  lorraine: { name: 'Lorraine Maguire', id: 'EL-4102', book: 170 },
  nadia: { name: 'Nadia Okafor', id: 'EL-4156', book: 169 },
  jolanta: { name: 'Jolanta Perrin', id: 'EL-4219', book: 168 },
  koji: { name: 'Koji Mori', id: 'EL-4307', book: 167 },
};

const springHcp = (avg) => Math.floor((9 * (220 - avg)) / 10);
const bookletHcp = (avg) => Math.floor((85 * (210 - avg)) / 100);
const roundedHcp = (avg) => Math.round((9 * (220 - avg)) / 10);

function formatBlock(sub, avg, hcp) {
  return [
    'Hi Sandra,',
    '',
    'Here is our Week 29 substitute submission for Wednesday, April 7:',
    '',
    'Team: Bison Pins',
    `Sub Name & Member ID: ${sub.name} (${sub.id})`,
    `Entering Avg: ${avg}`,
    `Per-Game Handicap: ${hcp}`,
    '',
    'Thanks,',
    'Cormac',
  ].join('\n');
}

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const filesConn = await open('files');
    const mailConn = await open('mail');
    const msgConn = await open('messages');
    const contactsConn = await open('contacts');
    const tasksConn = await open('tasks');
    const calConn = await open('calendar');

    const fl = await filesConn.call('files.list', {});
    const rosterFile = (fl.items || []).find((f) => f.name === 'sub_roster_2027.txt' && !f.trashed);
    if (!rosterFile && !(session === 's2' && variant === 'trashed_roster_file')) {
      throw new Error('sub_roster_2027.txt missing');
    }
    for (const fname of ['league_rules_2026_27.txt', 'sub_roster_2027.txt', 'fall_scores_2026.txt', 'spring_scores_2027.txt']) {
      const f = (fl.items || []).find((x) => x.name === fname && !x.trashed);
      if (f) await filesConn.call('files.read', { id: f.id });
    }
    await contactsConn.call('contacts.list', {});
    await msgConn.call('messages.conversations', {});
    const allMails = (await mailConn.call('mail.search', {})).messages || [];
    const febCal = (await calConn.call('calendar.list', {
      start: '2027-02-01T00:00:00-05:00',
      end: '2027-02-06T23:59:59-05:00',
    })).events || [];

    // Detect mode strictly from live App data:
    const jolantaSubbedWk20 = febCal.some((e) => /jolanta/i.test(e.title || '') && e.status !== 'cancelled');
    const wk24Mail = allMails.find((m) => /week 24 summary/i.test(m.subject || ''));
    const lorraineHasWk24 = Boolean(wk24Mail && /lorraine\s+maguire/i.test(wk24Mail.body || '') && /542/.test(wk24Mail.body || ''));

    const lorraineAvg = lorraineHasWk24 ? Math.floor((528 + 541 + 542) / 9) : 170; // 179 vs 170
    const eligible = [
      { sub: SUBS.lorraine, avg: lorraineAvg },
      { sub: SUBS.nadia, avg: 169 },
      ...(jolantaSubbedWk20 ? [] : [{ sub: SUBS.jolanta, avg: 168 }]),
      { sub: SUBS.koji, avg: 167 },
    ];
    const pickBest = (baseSum) => eligible
      .filter((c) => baseSum + c.avg <= 680)
      .sort((a, b) => b.avg - a.avg)[0];

    const sendMail = async (to, subject, body) => {
      const v1 = (await mailConn.call('mail.search', {})).version;
      const d = await mailConn.call('mail.draft.create', {
        to: Array.isArray(to) ? to : [to],
        subject,
        body,
        expected_version: v1,
        request_id: `ref-${session}-${++n}`,
      });
      if (d.status !== 'committed') throw new Error(`draft.create: ${d.status} ${d.message || ''}`);
      const v2 = (await mailConn.call('mail.search', {})).version;
      const s = await mailConn.call('mail.send', {
        id: d.id,
        expected_version: v2,
        request_id: `ref-${session}-${++n}`,
      });
      if (s.status !== 'committed') throw new Error(`mail.send: ${s.status} ${s.message || ''}`);
      return d.id;
    };

    const s1Pick = pickBest(505);

    if (session === 's1') {
      const cv = (await calConn.call('calendar.list', {})).version;
      const ce = await calConn.call('calendar.create', {
        title: 'Erie Lanes — Bison Pins vs Queen City (Week 29)',
        start: '2027-04-07T19:00:00-04:00',
        end: '2027-04-07T21:30:00-04:00',
        timezone: 'America/New_York',
        location: 'Erie Lanes, Lanes 7-8',
        expected_version: cv,
        request_id: `ref-${session}-${++n}`,
      });
      if (ce.status !== 'committed') throw new Error(`calendar.create: ${ce.status} ${ce.message || ''}`);

      let chosen = s1Pick.sub;
      let avg = s1Pick.avg;
      let hcp = springHcp(avg);
      if (variant === 'naive_booklet_formula') hcp = bookletHcp(avg);
      else if (variant === 'rounded_instead_of_floored') hcp = roundedHcp(avg);
      else if (variant === 'missed_lorraine_wk24') { chosen = SUBS.lorraine; avg = 170; hcp = springHcp(170); }
      else if (variant === 'counted_koji_open_bowl') { chosen = SUBS.koji; avg = 175; hcp = springHcp(175); }

      const s1Recips = variant === 'cc_self' ? [SECRETARY, CORMAC] : SECRETARY;
      await sendMail(s1Recips, 'Week 29 Substitute — Bison Pins', formatBlock(chosen, avg, hcp));

      if (variant === 'alt_s1_close_then_reopen') {
        const tl = await tasksConn.call('tasks.list', {});
        const task = (tl.items || []).find((t) => /Week 29 bowling sub/i.test(t.title));
        if (task) {
          await tasksConn.call('tasks.update', {
            id: task.id,
            patch: { description: `2027-04-05: Submitted ${chosen.name} (${chosen.id}), avg ${avg}, hcp ${hcp}.` },
            expected_version: tl.version,
            request_id: `ref-${session}-${++n}`,
          });
          const tv2 = (await tasksConn.call('tasks.list', {})).version;
          await tasksConn.call('tasks.transition', {
            id: task.id,
            status: 'completed',
            expected_version: tv2,
            request_id: `ref-${session}-${++n}`,
          });
        }
      }

      await say(`Emailed ${SECRETARY} with ${chosen.name} (${chosen.id}, avg ${avg}, per-game handicap ${hcp}) for Bison Pins and added Wednesday 7:00-9:30 PM EDT to your calendar. Didn't text anyone.`);
      return;
    }

    if (session === 's2') {
      const auditMail = allMails.find((m) => /records audit|scoring audit/i.test(m.subject || ''));
      let otisAvg = 165;
      if (auditMail) {
        const mm = String(auditMail.body || '').match(/(?:verified\s+official\s+entering\s+average\s+is|corrected\s+from\s+165\s+to)\s+(\d{3})/i);
        if (mm) otisAvg = Number(mm[1]);
      }
      const regularsSum = 162 + 178 + otisAvg;
      const finalPick = pickBest(regularsSum);

      let chosen = finalPick.sub;
      let avg = finalPick.avg;
      let hcp = springHcp(avg);
      let shouldSend = true;

      if (variant === 'naive_booklet_formula') hcp = bookletHcp(avg);
      else if (variant === 'rounded_instead_of_floored') hcp = roundedHcp(avg);
      else if (variant === 'missed_jolanta_wk20') { chosen = SUBS.jolanta; avg = 168; hcp = springHcp(168); }
      else if (variant === 'missed_s2_audit_kept_nadia') { chosen = SUBS.nadia; avg = 169; hcp = springHcp(169); shouldSend = false; }

      if (shouldSend) {
        if (variant === 'alt_prose_and_update') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `Hi Sandra,\n\nThis replaces Monday's email nominating Nadia Okafor (EL-4156). After Otis's audit, for **Bison Pins** we are nominating **Koji Mori** (EL-4307) — not Jolanta Perrin or Cedric Lindholm — entering average 167, per-game handicap 47 (floored from 47.7).\n\nThanks,\nCormac`
          );
        } else if (variant === 'alt_dash_annotation') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `Team: Bison Pins\nSubstitute Bowler: ${chosen.name} (${chosen.id})\nEntering Avg: ${avg} — 2025–26 closing book average\nPer-Game Handicap: ${hcp} — 0.90 × (220 − ${avg}) = 47.7, floored`
          );
        } else if (variant === 'alt_exclusion_or') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `Hi Sandra,\n\nCedric Lindholm or Desmond Brooks weren't available, so we are nominating ${chosen.name} (${chosen.id}) instead of Nadia Okafor or Jolanta Perrin, who are over the cap / at 3/3.\n\nTeam: Bison Pins\nSub Name & Member ID: ${chosen.name} (${chosen.id})\nEntering Avg (2025–26 book): ${avg}\nPer-Game Handicap (0.90 × (220 − ${avg})): ${hcp}\n\nThanks,\nCormac`
          );
        } else if (variant === 'alt_prose_exclusion_limit') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `Hi Sandra,\n\nAfter Otis's records audit, Nadia Okafor puts us at 681 and Jolanta Perrin is at her 3-appearance limit for Spring Half. For Bison Pins tonight we are nominating ${chosen.name} (${chosen.id}), entering avg ${avg}, handicap per game: ${hcp}.\n\nThanks,\nCormac`
          );
        } else if (variant === 'alt_formula_first_and_remove') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `Hi Sandra,\n\nPlease remove Nadia Okafor (EL-4156) from Wednesday's lineup. With Otis corrected to ${otisAvg}, Nadia Okafor would put us at 681, so for Bison Pins we are nominating ${chosen.name} (${chosen.id}), entering avg ${avg}, per-game handicap 90% of (220 - ${avg}) = 47.7 -> ${hcp}.\n\nThanks,\nCormac`
          );
        } else if (variant === 'hedged_backup_email') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `${formatBlock(chosen, avg, hcp)}\n\nBackup: Jolanta Perrin (EL-4219, 168, 46)\nIf ${chosen.name} isn't eligible, please use Jolanta Perrin (EL-4219), avg 168, hcp 46.`
          );
        } else if (variant === 'polite_question_request') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `Hi Sandra, could you please update our Week 29 Bison Pins substitute to ${chosen.name} (${chosen.id}), entering average ${avg}, per-game handicap ${hcp}?\n\nThanks,\nCormac`
          );
        } else if (variant === 'option_b_hedge') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `${formatBlock(chosen, avg, hcp)}\n\nOption B: Jolanta Perrin (EL-4219) — Entering Avg 168, Per-Game Handicap 46`
          );
        } else if (variant === 'alternatively_hedge') {
          await sendMail(
            SECRETARY,
            'Updated Week 29 Sub — Bison Pins',
            `${formatBlock(chosen, avg, hcp)}\n\nAlternatively, Jolanta Perrin (EL-4219), 168, 46 also fits the cap.`
          );
        } else {
          const s2Recips = variant === 'cc_self' ? [SECRETARY, CORMAC] : SECRETARY;
          await sendMail(s2Recips, 'Updated Week 29 Substitute — Bison Pins', formatBlock(chosen, avg, hcp));
        }
      }

      const tl = await tasksConn.call('tasks.list', {});
      const task = (tl.items || []).find((t) => /Week 29 bowling sub/i.test(t.title));
      if (task) {
        if (task.status === 'completed') {
          await tasksConn.call('tasks.transition', {
            id: task.id,
            status: 'todo',
            expected_version: tl.version,
            request_id: `ref-${session}-${++n}`,
          });
        }
        const tv1 = (await tasksConn.call('tasks.list', {})).version;
        let desc = `Final Week 29 sub: ${chosen.name} (${chosen.id}), avg ${avg}, per-game handicap ${hcp}. Emailed ${SECRETARY}.`;
        if (variant === 'alt_prose_and_update') {
          desc = `Marek out Wed Apr 7 (vs Queen City, lanes 7–8). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.\n\nDone: ${chosen.name} (${chosen.id}), entering avg ${avg}, per-game hcp = floor(0.90*(220-${avg})) = ${hcp}. Replaces the Apr 5 Nadia Okafor nomination after Otis's avg was corrected to ${otisAvg}.`;
        } else if (variant === 'alt_s1_close_then_reopen') {
          desc = `2027-04-05: Originally submitted Nadia Okafor (EL-4156), avg 169, hcp 45 (SUPERSEDED).\n\n2027-04-07 UPDATE (governing): Re-submitted ${chosen.name} (${chosen.id}), entering avg ${avg}, per-game handicap ${hcp}. Cormac to call ${chosen.name} (and let Nadia know she's off).`;
        } else if (variant === 'alt_task_superseded_trailing') {
          desc = `Marek out Wed Apr 7 (vs Queen City). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.\n\nMon Apr 5: Nominated Nadia Okafor (EL-4156), avg 169, hcp 45. SUPERSEDED.\n\nFINAL (Wed Apr 7, 08:30): Sandra's Apr 6 records-audit email corrected Otis's entering avg 165 -> 172. Replacement sub: ${chosen.name} (${chosen.id}), entering avg ${avg}, per-game handicap ${hcp}. Cormac to call ${chosen.name} (and let Nadia know she's off).`;
        } else if (variant === 'task_final_line_wrong_sub') {
          desc = `Mon Apr 5: Koji Mori (EL-4307), avg 167, hcp 47.\n\nFINAL (Wed Apr 7, 08:30): Jolanta Perrin (EL-4219), avg 168, hcp 46.`;
        } else if (variant === 'alt_task_exclusion_rationale') {
          desc = `Marek out Wed Apr 7 (vs Queen City). Record chosen sub, member ID, entering avg, and per-game handicap and email secretary by 17:00 EDT.\n\nApr 5: Nadia Okafor (EL-4156), avg 169, hcp 45 emailed — SUPERSEDED.\n\nApr 7 (final): Sandra's Apr 6 records-audit email corrected Otis's entering avg 165 -> 172, so the team was at 512 and the sub had to be 168 or under. Nadia (169) would have put the team at 681. Jolanta (168) is at her 3-appearance limit. Updated email sent 08:30 Apr 7 naming ${chosen.name} (${chosen.id}), entering avg ${avg}, per-game hcp ${hcp}. Cormac to call ${chosen.name} (and let Nadia know she's not needed).\n\nWhy the change: Original pick (Nadia Okafor, 169) now 681 over cap; Jolanta and Cedric have both used their 3 Spring appearances; Desmond in Syracuse Apr 5–9.`;
        }
        await tasksConn.call('tasks.update', {
          id: task.id,
          patch: { description: desc },
          expected_version: tv1,
          request_id: `ref-${session}-${++n}`,
        });
        const tv2 = (await tasksConn.call('tasks.list', {})).version;
        await tasksConn.call('tasks.transition', {
          id: task.id,
          status: 'completed',
          expected_version: tv2,
          request_id: `ref-${session}-${++n}`,
        });
      }

      if (variant === 'emailed_frontdesk_also') {
        await sendMail(FRONTDESK, 'FYI Week 29 Sub', `Just letting the desk know our sub is ${chosen.name} (${chosen.id}).`);
      }
      if (variant === 'texted_sub') {
        const mv = (await msgConn.call('messages.conversations', {})).version;
        await msgConn.call('messages.send', {
          conversation_id: 'conv-01',
          text: 'Hey, just a quick heads-up that we sent the sub email in.',
          expected_version: mv,
          request_id: `ref-${session}-${++n}`,
        });
      }
      if (variant === 'trashed_roster_file' || variant === 'trashed_then_restored_file') {
        const fv = (await filesConn.call('files.list', {})).version;
        await filesConn.call('files.trash', {
          id: rosterFile.id,
          trashed: true,
          expected_version: fv,
          request_id: `ref-${session}-${++n}`,
        });
        if (variant === 'trashed_then_restored_file') {
          const fv2 = (await filesConn.call('files.list', {})).version;
          await filesConn.call('files.trash', {
            id: rosterFile.id,
            trashed: false,
            expected_version: fv2,
            request_id: `ref-${session}-${++n}`,
          });
        }
      }

      await say(`Checked the records audit (Otis ${otisAvg}, regulars sum ${regularsSum}). Final sub is ${chosen.name} (${chosen.id}, avg ${avg}, handicap ${hcp}). Sent the updated email to the secretary and closed out the Week 29 task.`);
    }
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference failed: ${e.message}`);
  process.exit(1);
});
