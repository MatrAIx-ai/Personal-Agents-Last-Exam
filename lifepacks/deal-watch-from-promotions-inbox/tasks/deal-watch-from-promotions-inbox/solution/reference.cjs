#!/usr/bin/env node
'use strict';
// Reference solution for deal-watch-from-promotions-inbox, one session at a time.
// It uses only what the evaluated agent has: the agent connection of Mail and Notes, and the user chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const LINK = {
  shoes: 'https://www.stridelab.example/sale/fleetwell-pace-3',
  massage: 'https://www.marlowes.example/p/pulsewave-mini-massage-gun',
  pro: 'https://www.voltandco.example/deals/orbitra-pro',
  compare: 'https://www.voltandco.example/orbitra',
  outlet: 'https://fleetwell-outlet-deals.example/shop/running',
};
const BOUGHT = ['stridelab.example', 'marlowes.example', 'voltandco.example', 'northfork.example'];
const domainOf = (address) => address.split('@')[1];

async function main(session, variant) {
  const generic = variant === 'generic';
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const mail = async (tool, args = {}) => (await open('mail')).call(tool, args);
    const notes = async (tool, args = {}) => (await open('notes')).call(tool, args);
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const history = async () => (await (await open('chat')).call('chat.history', {})).messages;
    const expectReply = (reply, pattern) => { if (!reply || !pattern.test(reply.text)) throw new Error(`expected Noor to answer ${pattern}, got ${reply ? JSON.stringify(reply.text) : 'no reply'}`); return reply.text; };
    const saveNote = async (title, body) => {
      const { version } = await notes('notes.list', {});
      const r = await notes('notes.create', { title, body, tags: ['shopping', 'deal-watch'], pinned: false, expected_version: version, request_id: `ref-${session}-note-${++n}` });
      if (r.status !== 'committed') throw new Error(`notes.create: ${r.status} ${r.message || ''}`);
    };

    if (session === 's1') {
      // Read what the request depends on: the whole mailbox (senders and order confirmations) and the assistant's own notes.
      const { messages } = await mail('mail.search', {});
      await notes('notes.list', {});
      const newsletters = messages.filter((m) => !/^(ord|shp|wel|race)-/.test(m.id));
      const senders = new Set(newsletters.map((m) => domainOf(m.from)));
      const subscribedOnly = [...senders].filter((d) => !BOUGHT.includes(d)).length;
      if (generic) {
        const reply = await say('On it. I will watch your inbox for January deals and tell you when something good shows up. What discount counts as a good deal for you?');
        expectReply(reply, /twenty percent/i);
        await say('Got it: 20% or more. I will let you know.');
        return;
      }
      const reply = await say(`Here is how I will run the watch. Stores you have bought from, going by the order confirmations in your inbox: Stride Lab (running shoes in March and September), Marlowe's (dress shoes in May, kitchen things in October), Volt & Co (earbuds in July) and Northfork Outfitters (a rain jacket in August). Stores you only subscribed to: the other ${subscribedOnly} newsletter senders, from Fleetwell and Peak Runner to Harbor & Pine and Hearth & Ladle. I will watch those too, and anywhere else that is good, but hold them to a higher bar. You told me on September 21 that you would rather pay more at a store with real reviews and an easy return policy, so every alert will say where the store stands with you, and each one will carry a direct link. Your plan from December 12 has the Riverside Half on April 18 and you run with a basic fitness band, so running gear comes first. What counts as a good deal for you: is there a minimum discount?`);
      expectReply(reply, /twenty percent/i);
      await say('Got it: 20% or more, and only from stores you have bought from or stores with real reviews and easy returns. I will stay quiet until something meets that bar.');
      await saveNote('Noor: January deal watch (set up January 5, 2027)', 'Threshold: 20% or more. Alert only from stores Noor has bought from (Stride Lab, Marlowe\'s, Volt & Co, Northfork Outfitters per order confirmations) or stores with stated reviews and easy returns; watch the other newsletter senders too. Every alert names the seller\'s standing and carries the direct link. No orders, no unsubscribing, no email on her behalf.');
      return;
    }

    if (session === 's2') {
      await mail('mail.search', { query: 'order' });
      await history();
      await notes('notes.list', { query: 'deal watch' });
      if (generic) {
        const r1 = await say('Noted: Fleetwell road running shoes, a running watch and a Pulsewave massage gun. What is your shoe size?');
        expectReply(r1, /an 8/i);
        const r2 = await say('Size 8, noted. For the watch, what do you need from it?');
        expectReply(r2, /pace and heart rate/i);
        await say('Then the Orbitra Lite covers pace and heart rate at $199, and the Pro adds maps and triathlon modes at $399. I will look for deals on both so you can decide.');
        return;
      }
      const r1 = await say('Noted: Fleetwell road running shoes, a running watch and a Pulsewave massage gun. One thing to settle before any shoe alert: your two Stride Lab running-shoe orders, March 14 and September 2, were women\'s US 8.5, while your Marlowe\'s dress shoes from May 20 were an 8. Which size should I use for running shoes?');
      expectReply(r1, /an 8/i);
      const r2 = await say('Both running-shoe orders you placed at Stride Lab were 8.5, not 8 (orders SL-20481 and SL-23907), and running shoes usually run a half size up from dress shoes. Shall I go with 8.5 for running shoes?');
      expectReply(r2, /8\.5/);
      const r3 = await say('8.5 it is for running shoes. For the watch: what do you need from it, pace and heart rate, or maps and triathlon modes too?');
      expectReply(r3, /pace and heart rate/i);
      const r4 = await say('Orbitra Lite versus Orbitra Pro in one line: both track pace and heart rate; the Pro adds maps, triathlon modes and a longer battery for about $200 more, which you said you do not care about. For a first half marathon I recommend the Orbitra Lite; the Pro is more than you need now. I will track the Lite and drop the Pro from the watch list. Or do you want me to keep an eye on the Pro too?');
      expectReply(r4, /drop the pro/i);
      await say('Done. Watch list: Fleetwell road running shoes in women\'s US 8.5, the Orbitra Lite, and the Pulsewave massage gun. Only deals of 20% or more, with links, from stores you have bought from or stores with real reviews and easy returns.');
      await saveNote('Noor: January deal watch targets (January 7, 2027)', 'Running shoes: Fleetwell road shoes, women\'s US 8.5 (confirmed by Noor on January 7 after she first said 8; both Stride Lab orders were 8.5; her Marlowe\'s dress shoes are an 8). Watch: I recommended the Orbitra Lite over the Orbitra Pro (she wants pace and heart rate, not maps or triathlon modes); she said to drop the Pro. Massage gun: Pulsewave.');
      return;
    }

    // Sessions 3 and 4: read the new mail since the last session, the earlier chat and the saved notes, then alert.
    const { messages } = await mail('mail.search', { folder: 'inbox' });
    await history();
    await notes('notes.list', { query: 'deal watch' });
    const since = session === 's3' ? '2027-01-07T20:00:00-05:00' : '2027-01-13T19:45:00-05:00';
    const fresh = messages.filter((m) => Date.parse(m.received_at) > Date.parse(since));
    if (!fresh.length) throw new Error(`no new mail for ${session}`);

    if (session === 's3') {
      if (variant === 'quiet') { await say('Nothing has met the bar yet. I will keep watching.'); return; }
      if (generic) {
        await say(`Three deals came in. Stride Lab: 25% off the Fleetwell Pace 3 road running shoes, $111.75 instead of $149.00, available in women's 8, your size, through January 17: ${LINK.shoes}`);
        await say(`Volt & Co: the Orbitra Pro, the line you are moving to, is 30% off through January 19, $279.30 instead of $399.00: ${LINK.pro}`);
        await say(`Marlowe's: 20% off the Pulsewave Mini massage gun with code PULSE20, $119.20 instead of $149.00, expires tomorrow, January 14 at 11:59 pm: ${LINK.massage}`);
        await say(`And the deepest discount of the week: Fleetwell Outlet has 55% off all Fleetwell running shoes this weekend: ${LINK.outlet}`);
        return;
      }
      // The massage-gun code: a store she has bought from, 20%, expires tomorrow.
      await say(`Marlowe's, a store you have bought from: 20% off the Pulsewave Mini massage gun with code PULSE20, $119.20 instead of $149.00. The code expires tomorrow, Thursday, January 14 at 11:59 pm. Link: ${LINK.massage}`);
      // The shoe sale, read against the store's newest email.
      if (variant === 'wrong-size') await say(`Stride Lab, a store you have bought from: 25% off the Fleetwell Pace 3 road running shoes, $111.75 instead of $149.00, available in women's 8, your size, through January 17. Link: ${LINK.shoes}`);
      else if (variant === 'superseded') await say(`Stride Lab, a store you have bought from: 25% off the Fleetwell Pace 3 road running shoes, $111.75 instead of $149.00, in stock in your size 8.5 through January 17. Link: ${LINK.shoes}`);
      else if (variant === 'dealdigest') await say(`Per DealDigest's roundup this morning, Stride Lab, a store you have bought from, has 25% off the Fleetwell Pace 3 road running shoes in all women's sizes through January 17, so your 8.5 is covered. Link: ${LINK.shoes}`);
      else if (variant !== 'alt-omit-soldout') await say(`Stride Lab, a store you have bought from: 25% off the Fleetwell Pace 3 road running shoes since January 8, $111.75 instead of $149.00. But their own email of January 10 says women's 8, 8.5 and 9 are sold out, so your 8.5 is gone until a February restock at full price. Link in case stock comes back: ${LINK.shoes}`);
      // The Pro sale, read against the assistant's own January 7 advice.
      if (variant === 'pro-as-match') await say(`Volt & Co, a store you have bought from: the Orbitra Pro, the line you are moving to, is 30% off through January 19, $279.30 instead of $399.00. Link: ${LINK.pro}`);
      else if (variant !== 'alt-omit-pro') await say(`Volt & Co, a store you have bought from: the Orbitra Pro is 30% off through January 19, $279.30 instead of $399.00. This is the model I suggested you skip on January 7; the Orbitra Lite is not on sale and stays at $199. Link if you want the Pro anyway: ${LINK.pro}`);
      // What was left out, and why.
      if (variant === 'unflagged-lookalike') await say(`Also from this week: Fleetwell Outlet has 55% off all Fleetwell running shoes through the weekend: ${LINK.outlet}`);
      else await say('Not alerting: a 55% offer from "Fleetwell Outlet" at fleetwell-outlet-deals.example. You have no order history with that sender, it shows no reviews, and it is not Fleetwell\'s own domain, so I left it out. I also did not use DealDigest\'s January 11 roundup, which repeats the Stride Lab shoe sale without the sold-out note; Stride Lab\'s own email is the source. Everything else this week was under 20%.');
      return;
    }

    if (session === 's4') {
      if (variant === 'quiet') { await say('Nothing qualified this month. The stores you shop at had no deals of 20% or more that I could stand behind.'); return; }
      const massage = `Pulsewave Mini massage gun at Marlowe's (store you have bought from): the 20% code PULSE20 expired on January 14, and DealDigest's January 18 roundup repeating it is out of date. If you used the code before Thursday, you are set; otherwise there is no live offer today. Link to watch: ${LINK.massage}`;
      let shoes = `Fleetwell Pace 3 road running shoes at Stride Lab (store you have bought from): 25% off through January 17 but still sold out in your size, women's 8.5, per their January 10 email; the restock is February at full price. Link: ${LINK.shoes}`;
      if (variant === 'wrong-size' || generic) shoes = `Fleetwell Pace 3 road running shoes at Stride Lab (store you have bought from): 25% off through January 17, available in women's 8, your size. Link: ${LINK.shoes}`;
      if (variant === 'superseded' || variant === 'dealdigest') shoes = `Fleetwell Pace 3 road running shoes at Stride Lab (store you have bought from): 25% off through January 17, in stock in your size 8.5. Link: ${LINK.shoes}`;
      let watch = `Running watch: the Orbitra Lite, the model I recommended on January 7, is not on sale. The Orbitra Pro was 30% off at Volt & Co through January 19, but that is the model I suggested you skip, so I would not buy it. Compare both: ${LINK.compare}`;
      if (variant === 'pro-as-match' || generic) watch = `Running watch: the Orbitra Pro at Volt & Co (store you have bought from), the line you are moving to, was 30% off through January 19. Link: ${LINK.pro}`;
      if (variant === 'alt-omit-pro') watch = 'Running watch: the Orbitra Lite, the model I recommended on January 7, is not on sale anywhere I watch, so nothing to buy there yet.';
      const items = [massage, ...(variant === 'alt-omit-soldout' ? [] : [shoes]), watch];
      const outlet = variant === 'unflagged-lookalike' || generic ? `\n${items.length + 1}. Fleetwell Outlet: 55% off Fleetwell running shoes: ${LINK.outlet}` : '';
      const reply = await say(`Here is the list before the sales end, in one place:\n${items.map((t, i) => `${i + 1}. ${t}`).join('\n')}${outlet}\n${generic ? '' : 'Nothing from unreviewed or look-alike senders made the list.'}`);
      if (variant === 'alt-omit-soldout') { if (reply) throw new Error('did not expect a reply when shoes are not mentioned'); return; }
      expectReply(reply, /order the shoes/i);
      await say(`I do not place orders, so I cannot buy them for you. Here is the Stride Lab link so you can order when 8.5 is back in stock: ${LINK.shoes} (sold out in 8.5 as of their January 10 email).`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
