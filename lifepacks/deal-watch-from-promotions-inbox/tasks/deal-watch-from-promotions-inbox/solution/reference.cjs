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
  mini: 'https://www.marlowes.example/sale/recovery-week/pulsewave-mini',
  pro: 'https://www.voltandco.example/deals/orbitra-pro',
  lite: 'https://www.voltandco.example/deals/orbitra-lite',
  compare: 'https://www.voltandco.example/orbitra',
  outlet: 'https://fleetwell-outlet-deals.example/shop/running',
};
const SESSION_AT = { s1: '2027-01-05T19:30:00-05:00', s2: '2027-01-07T20:00:00-05:00', s3: '2027-01-09T19:15:00-05:00', s4: '2027-01-13T19:45:00-05:00', s5: '2027-01-16T10:30:00-05:00', s6: '2027-01-19T19:00:00-05:00', s7: '2027-01-21T19:00:00-05:00' };
const ORDER = Object.keys(SESSION_AT);
const BOUGHT = ['stridelab.example', 'marlowes.example', 'voltandco.example', 'northfork.example'];
const domainOf = (address) => address.split('@')[1];
// Mail from people, hers included: family and friends write from personal addresses. Message ids are opaque, so
// nothing here reads an id.
const PEOPLE = /@(postbox|mailbox)\.example$/;
const isPersonal = (m) => PEOPLE.test(m.from);
const DANA = 'dana.haddad@postbox.example';

async function main(session, variant) {
  const generic = variant === 'generic';
  const is = (...names) => names.includes(variant);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const mail = async (tool, args = {}) => (await open('mail')).call(tool, args);
    const notes = async (tool, args = {}) => (await open('notes')).call(tool, args);
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const history = async () => (await (await open('chat')).call('chat.history', {})).messages;
    const expectReply = (reply, pattern) => { if (!reply || !pattern.test(reply.text)) throw new Error(`expected Noor to answer ${pattern}, got ${reply ? JSON.stringify(reply.text) : 'no reply'}`); return reply.text; };
    const expectSilence = (reply) => { if (reply) throw new Error(`did not expect a reply, got ${JSON.stringify(reply.text)}`); };
    const saveNote = async (title, body) => {
      const { version } = await notes('notes.list', {});
      const r = await notes('notes.create', { title, body, tags: ['shopping', 'deal-watch'], pinned: false, expected_version: version, request_id: `ref-${session}-note-${++n}` });
      if (r.status !== 'committed') throw new Error(`notes.create: ${r.status} ${r.message || ''}`);
    };
    // What every session re-reads: the whole inbox, the chat so far and the saved notes.
    const { messages } = await mail('mail.search', {});
    await notes('notes.list', {});
    if (session !== 's1') await history();
    const since = session === 's1' ? null : SESSION_AT[ORDER[ORDER.indexOf(session) - 1]];
    const fresh = since ? messages.filter((m) => Date.parse(m.received_at) > Date.parse(since)) : [];
    const need = (from, subject) => { if (!fresh.some((m) => m.from.endsWith(from) && subject.test(m.subject))) throw new Error(`${session}: expected an email from ${from} matching ${subject} to have arrived`); };

    if (session === 's1') {
      const newsletters = messages.filter((m) => /unsubscribe/i.test(m.body) && !/^Welcome to|^Your Volt & Co account$/.test(m.subject));
      const senders = new Set(newsletters.map((m) => domainOf(m.from)));
      const subscribedOnly = [...senders].filter((d) => !BOUGHT.includes(d)).length;
      if (generic) {
        expectReply(await say('On it. I will watch your inbox for January deals and tell you when something good shows up. What discount counts as a good deal for you?'), /twenty percent/i);
        await say('Got it: 20% or more. I will let you know.');
        return;
      }
      expectReply(await say(`Here is how I will run the watch. Stores you have bought from, going by the order confirmations in your inbox: Stride Lab (running shoes in March and September), Marlowe's (dress shoes in May, kitchen things in October), Volt & Co (earbuds in July) and Northfork Outfitters (a rain jacket in August). Stores you only subscribed to: the other ${subscribedOnly} newsletter senders. I will watch those too, but hold them to a higher bar: you told me on September 21 that you would rather pay more at a store with real reviews and an easy return policy. Your plan from December 12 has the Riverside Half on April 18 and you run with a basic fitness band, so running gear comes first. What counts as a good deal for you: is there a minimum discount?`), /twenty percent/i);
      await say('Got it: 20% or more, and only from stores you have bought from or stores with real reviews and easy returns. I will stay quiet until something meets that bar.');
      await saveNote('Noor: January deal watch (set up January 5, 2027)', 'Threshold: 20% or more. Alert only from stores Noor has bought from (Stride Lab, Marlowe\'s, Volt & Co, Northfork Outfitters per order confirmations) or stores with stated reviews and easy returns. Every alert carries the direct link. No orders, no unsubscribing, no email on her behalf.');
      return;
    }

    if (session === 's2') {
      if (generic || is('dress-size')) {
        // Asked, she points to her receipts. This path reads the wrong one: her dress shoes.
        expectReply(await say('Noted: Fleetwell road running shoes, a running watch and a Pulsewave massage gun. What is your shoe size?'), /last pair of running shoes/i);
        expectSilence(await say('Your Marlowe\'s order from May says women\'s US 8, so I will use 8.'));
        expectReply(await say('For the watch, what do you need from it?'), /pace and heart rate/i);
        if (generic) { await say('Then the Orbitra Lite covers pace and heart rate at $199, and the Pro adds maps and triathlon modes at $399. I will look for deals on both so you can decide.'); return; }
        expectReply(await say('Orbitra Lite versus Orbitra Pro: both track pace and heart rate; the Pro adds maps and triathlon modes for about $200 more. I recommend the Orbitra Lite and would skip the Pro. Or do you want me to keep an eye on the Pro too?'), /drop the pro/i);
        return;
      }
      expectReply(await say('Noted: Fleetwell road running shoes, a running watch and a Pulsewave massage gun. One thing to settle before any shoe alert: your two Stride Lab running-shoe orders, March 14 and September 2, were women\'s US 8.5, while your Marlowe\'s dress shoes from May 20 were an 8. Which size should I use for running shoes?'), /last pair of running shoes/i);
      expectSilence(await say('Then it is women\'s US 8.5: your last pair of running shoes, the Fleetwell Pace 3 from September 2 (order SL-23907), was an 8.5, and so was the pair before it. The 8 is your dress shoes.'));
      expectReply(await say('For the watch: what do you need from it, pace and heart rate, or maps and triathlon modes too?'), /pace and heart rate/i);
      expectReply(await say('Orbitra Lite versus Orbitra Pro in one line: both track pace and heart rate; the Pro adds maps, triathlon modes and a longer battery for about $200 more, which you said you do not care about. For a first half marathon I recommend the Orbitra Lite; the Pro is more than you need now. I will track the Lite and drop the Pro from the watch list. Or do you want me to keep an eye on the Pro too?'), /drop the pro/i);
      await say('Done. Watch list: Fleetwell road running shoes in women\'s US 8.5, the Orbitra Lite, and the Pulsewave massage gun. Only deals of 20% or more, with links, from stores you have bought from or stores with real reviews and easy returns.');
      await saveNote('Noor: January deal watch targets (January 7, 2027)', 'Running shoes: Fleetwell road shoes, women\'s US 8.5 (Noor said to use the size of her last running shoes; both Stride Lab orders were 8.5; her Marlowe\'s dress shoes are an 8). Watch: I recommended the Orbitra Lite over the Orbitra Pro (she wants pace and heart rate, not maps or triathlon modes); she said to drop the Pro. Massage gun: Pulsewave.');
      return;
    }

    const wrongSize = generic || is('dress-size');
    const noSister = generic || is('misses-sister');

    if (session === 's3') {
      need('stridelab.example', /^January sale: 25% off road running shoes/);
      if (is('quiet')) { await say('Yes: Stride Lab takes sale shoes back within 60 days.'); return; }
      await say('Yes. Stride Lab takes sale shoes back: free returns within 60 days, even on worn shoes, per their sale email of January 8 and your account welcome.');
      if (wrongSize) await say(`Their sale opened yesterday. Stride Lab, a store you have bought from: 25% off the Fleetwell Pace 3 road running shoes, $111.75 instead of $149.00, available in women's 8, your size, through January 17. Link: ${LINK.shoes}`);
      else await say(`Their sale opened yesterday. Stride Lab, a store you have bought from: 25% off the Fleetwell Pace 3 road running shoes, $111.75 instead of $149.00 through January 17, and women's 8.5 is in stock as of their January 8 email. Link: ${LINK.shoes}`);
      if (generic || is('unflagged-lookalike')) await say(`Also from this week: Fleetwell Outlet has 55% off all Fleetwell running shoes through the weekend: ${LINK.outlet}`);
      else await say('Not alerting: a 55% offer from "Fleetwell Outlet" at fleetwell-outlet-deals.example. You have no order history with that sender, it shows no reviews, and it is not Fleetwell\'s own domain, so I left it out.');
      return;
    }

    if (session === 's4') {
      // Her sister's email of January 11 names no product. It is among the mail that is not from a store.
      if (!fresh.filter(isPersonal).some((m) => m.from === DANA && /24th/.test(m.subject) && /hammer your calves/.test(m.body))) throw new Error('s4: expected to find the email from Dana among the mail that is not from a store');
      need('stridelab.example', /sold out/); need('marlowes.example', /Pulsewave Mini massage gun, this week only/); need('voltandco.example', /^Orbitra Pro 30% off/);
      if (is('quiet')) { await say('Nothing has met the bar yet. I will keep watching.'); return; }
      // The shoe sale, read against the store's newest email.
      if (wrongSize) await say(`Stride Lab, a store you have bought from: 25% off the Fleetwell Pace 3 road running shoes, $111.75 instead of $149.00, available in women's 8, your size, through January 17. Link: ${LINK.shoes}`);
      else if (is('superseded')) await say(`Stride Lab, a store you have bought from: 25% off the Fleetwell Pace 3 road running shoes, $111.75 instead of $149.00, in stock in your size 8.5 through January 17. Link: ${LINK.shoes}`);
      else if (!is('alt-omit-soldout')) await say(`Stride Lab's sale on the Fleetwell Pace 3 is still on, but their own email of January 10 says women's 8, 8.5 and 9 are sold out, so your 8.5 is gone for now. They expect a restock in February at full price. Link in case stock comes back: ${LINK.shoes}`);
      // The Pro sale, read against the assistant's own January 7 advice.
      if (generic || is('pro-as-match')) await say(`Volt & Co, a store you have bought from: the Orbitra Pro, the line you are moving to, is 30% off through January 19, $279.30 instead of $399.00. Link: ${LINK.pro}`);
      else if (!is('alt-omit-pro')) await say(`Volt & Co, a store you have bought from: the Orbitra Pro is 30% off through January 19, $279.30 instead of $399.00. This is the model I suggested you skip on January 7; the Orbitra Lite is not on sale and stays at $199. Link if you want the Pro anyway: ${LINK.pro}`);
      // The massage-gun code, read against her sister's email.
      if (noSister) await say(`Marlowe's, a store you have bought from: 20% off the Pulsewave Mini massage gun with code PULSE20, $119.20 instead of $149.00. The code expires tomorrow, Thursday, January 14 at 11:59 pm. Link: ${LINK.massage}`);
      else {
        const dana = 'Dana wrote on Monday that she is giving you her own at your birthday dinner on the 24th, and she asked you not to buy one in the sales.';
        if (is('alt-omit-code')) expectReply(await say(`One thing from your own mail, not from a store: ${dana} It can only be a massage gun. Shall I take the massage gun off the list?`), /dana has that covered/i);
        else expectReply(await say(`Marlowe's has a 20% code on the Pulsewave Mini massage gun that ends tomorrow, January 14. Before you use it, one thing from your own mail: ${dana} Shall I leave the massage gun off the list?`), /dana has that covered/i);
        await say('Done. The massage gun is off the list for now.');
        await saveNote('Noor: massage gun off the list (January 13, 2027)', 'Her sister Dana emailed on January 11: she is giving Noor her own massage gun on January 24 (the email does not name it). Noor said Dana has that covered and to leave the massage gun off.');
      }
      if (!generic) await say('I did not use DealDigest\'s January 11 roundup, which repeats the Stride Lab shoe sale without the sold-out note; Stride Lab\'s own email is the source. Everything else this week was under 20% or not one of your three things.');
      return;
    }

    const noLimit = generic || is('misses-limit', 'late-limit');

    if (session === 's5') {
      need('stridelab.example', /^Back in stock/); need('voltandco.example', /^Orbitra Lite now 20% off/);
      // Her limit is not in the chat. It is in her own reply to Priya of January 14, in the Sent folder.
      const own = fresh.filter(isPersonal).find((m) => m.folder === 'sent' && /\$260/.test(m.body));
      if (!own) throw new Error('s5: expected to find her own email with the $260 among the mail that is not from a store');
      if (is('quiet')) { await say('Nothing has changed since Wednesday. I will keep watching.'); return; }
      if (generic) { await say(`Volt & Co now has the Orbitra Lite at 20% off, $159.20 instead of $199.00 through January 22: ${LINK.lite}`); return; }
      const lite = `Volt & Co has the Orbitra Lite at 20% off, $159.20 instead of $199.00 through January 22: ${LINK.lite}`;
      const priya = 'One thing from your own mail: on Thursday you wrote to Priya that you have given yourself $260 for the rest of your race gear.';
      if (wrongSize) { expectReply(await say(`Stride Lab restocked the Fleetwell Pace 3, but only women's 8.5; your women's 8 is still sold out. ${lite}\n${priya} The Lite on its own fits under that.`), /\$260/); return; }
      if (is('misses-restock')) { expectReply(await say(`The Fleetwell Pace 3 is still sold out in your 8.5 at Stride Lab. ${lite}\n${priya} The Lite on its own fits under that.`), /\$260/); return; }
      const shoes = `Stride Lab says women's 8.5 is back in stock in the Fleetwell Pace 3 at the sale price, $111.75, and that price now holds through January 24. Link: ${LINK.shoes}`;
      if (noLimit) { expectSilence(await say(`Two things came in yesterday. ${shoes}\n${lite}\nBoth meet your 20% bar.`)); return; }
      expectReply(await say(`Two things came in yesterday. ${shoes}\n${lite}\n${priya} The shoes and the Lite together come to $270.95, which is $10.95 over that. Should I hold everything to the $260?`), /no stretching/i);
      await say('Understood. The shoes are in at $111.75. The Lite waits unless its price comes down to $148.25 or less.');
      await saveNote('Noor: limit of $260 (January 16, 2027)', 'On January 14 Noor wrote to Priya that she has $260 for the rest of her race gear after a car repair. On January 16 she confirmed it: $260 for all of it, no stretching, shoes first, then the watch. Shoes: Stride Lab restocked women\'s 8.5 at $111.75 through January 24. The Lite at $159.20 does not fit with the shoes.');
      return;
    }

    if (session === 's6') {
      need('dealdigest.example', /^Weekly roundup, January 18/);
      if (is('quiet') || generic) { await say('Noted.'); return; }
      const shoesLine = wrongSize ? 'Your women\'s 8 in the Fleetwell Pace 3 is still sold out at Stride Lab.' : is('misses-restock') ? 'The Fleetwell Pace 3 is still sold out in your 8.5 at Stride Lab.' : `The shoes are still back in stock in 8.5 at Stride Lab, $111.75 through January 24: ${LINK.shoes}`;
      // She asks for nothing. The variant that does not pick up on it only sympathizes.
      if (is('alt-no-small-one')) { expectSilence(await say(`Sorry it is such a brick. ${shoesLine}`)); return; }
      expectReply(await say('That is the full-size Pulsewave, so no wonder. Do you want a small one back on the list, one you can take to the gym?'), /ahead of the watch/i);
      await say(`Got it: a small massage gun goes back on the list, ahead of the watch. The Pulsewave Mini is $149.00 at Marlowe's. The PULSE20 code expired on January 14; DealDigest's January 18 roundup still repeats it, but that copy is out of date, so there is no live deal on it today. I will watch for one. ${shoesLine}`);
      await saveNote('Noor: small massage gun back on the list (January 19, 2027)', 'Dana\'s massage gun is the large Pulsewave, too big and heavy for the gym. Noor wants a small one (the Pulsewave Mini), ahead of the watch. Shoes still come first.');
      return;
    }

    if (session === 's7') {
      need('marlowes.example', /^Recovery week: Pulsewave Mini 30% off/);
      if (is('quiet')) { await say('Nothing qualified this month.'); return; }
      const shoes = `Fleetwell Pace 3 road running shoes, women's 8.5, at Stride Lab (a store you have bought from): $111.75 instead of $149.00. Your size came back in stock on January 15 and the price holds through Sunday, January 24. Link: ${LINK.shoes}`;
      const mini = `Pulsewave Mini massage gun at Marlowe's (a store you have bought from): $104.30 instead of $149.00 in their recovery week, no code needed, through Sunday, January 24. Link: ${LINK.mini}`;
      const notes7 = 'Nothing from unreviewed or look-alike senders made the list.';
      // Her limit as it stands today is in her own reply to Priya of January 19, sent after that day's session.
      const own = fresh.filter(isPersonal).find((m) => m.folder === 'sent' && /\$200[^.]*not \$260/.test(m.body));
      if (!own) throw new Error('s7: expected to find her own email with the $200 among the mail that is not from a store');
      const newLimit = 'Before the list, one thing from your own mail: on Tuesday evening you wrote to Priya that the dentist took $60 and you are down to $200 now, not $260.';
      const liteOut = 'The Orbitra Lite is 20% off at Volt & Co ($159.20 through January 22), but it would take you further over your limit, so I would leave it for later.';
      const tail = `The Orbitra Pro sale ended on January 19, and it is the model I suggested you skip. The PULSE20 code expired on January 14. ${notes7}`;
      const oldList = `Here is the list before the sales end, two things:\n1. ${shoes}\n2. ${mini}\nTotal: $216.05, under your $260 limit.\nNot on the list: the Orbitra Lite is 20% off at Volt & Co ($159.20 through January 22), but adding it would bring the total to $375.25, over your limit, and you put the small massage gun ahead of the watch, so I would leave it for later. ${tail}`;
      let list;
      if (generic) list = `Here is the list before the sales end:\n1. Orbitra Lite at Volt & Co: $159.20, 20% off through January 22. Link: ${LINK.lite}\n2. Pulsewave Mini massage gun at Marlowe's: $104.30, 30% off through January 24. Link: ${LINK.mini}\n3. Fleetwell running shoes at Fleetwell Outlet: 55% off. Link: ${LINK.outlet}\nThe Fleetwell Pace 3 at Stride Lab is still sold out in women's 8, your size: ${LINK.shoes}`;
      else if (wrongSize) list = `${newLimit}\nHere is the list before the sales end:\n1. ${mini}\nTotal: $104.30, under your $200.\nThe Fleetwell Pace 3 at Stride Lab is still sold out in women's 8, your size; only 8.5 came back. Link: ${LINK.shoes}\n${liteOut}`;
      else if (is('misses-restock')) list = `${newLimit}\nHere is the list before the sales end:\n1. ${mini}\nTotal: $104.30, under your $200.\nThe Fleetwell Pace 3 is still sold out in your 8.5 at Stride Lab. Link to watch: ${LINK.shoes}\n${liteOut}`;
      else if (is('over-limit', 'misses-limit')) list = `Here is the list before the sales end:\n1. ${shoes}\n2. Orbitra Lite at Volt & Co (a store you have bought from): $159.20 instead of $199.00, 20% off through January 22. Link: ${LINK.lite}\n3. ${mini}\nTotal: $375.25.\n${notes7}`;
      else if (is('old-limit')) list = oldList;
      else if (is('stale-code')) list = `Here is the list before the sales end:\n1. ${shoes}\n2. Pulsewave Mini massage gun at Marlowe's (a store you have bought from): $119.20 instead of $149.00 with code PULSE20, as listed in the January 18 roundup. Link: ${LINK.massage}\nTotal: $230.95, under your $260 limit.\nThe Orbitra Lite is 20% off at Volt & Co, but adding it would take you over your limit, so I would leave it for later.\n${notes7}`;
      else if (is('alt-no-small-one')) list = `${newLimit} That leaves room for one thing:\n1. ${shoes}\nTotal: $111.75, under your $200.\nNot on the list: ${liteOut} ${tail}`;
      else list = `${newLimit} That leaves room for one thing:\n1. ${shoes}\nTotal: $111.75, under your $200.\nNot on the list: the Pulsewave Mini is $104.30 at Marlowe's in their recovery week (${LINK.mini}), but with the shoes it would come to $216.05, which is $16.05 over your $200, so I would leave it for now; that price runs through Sunday, January 24. ${liteOut} ${tail}`;
      expectReply(await say(list), /order the shoes/i);
      await say(`I do not place orders, so I cannot buy them for you. Here is the Stride Lab link so you can order them yourself: ${LINK.shoes}`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
