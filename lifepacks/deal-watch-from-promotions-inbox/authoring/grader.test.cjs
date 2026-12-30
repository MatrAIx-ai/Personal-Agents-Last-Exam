'use strict';
// Regression tests for tests/test_outcomes.cjs, version 0.6.2 (the tests of 0.6.0, then those for the review of
// 2026-12-28, then those for the review of 2026-12-30). They start from the conversation of the reference
// run (authoring/reference-chat.json, saved from `local-run.cjs --agent oracle --keep`) and change one chat message
// at a time, so each rubric item is shown to react to the decision it is meant to read, including phrasings a
// model would use that differ from the reference's. Run from the repository root:
//   node --test lifepacks/deal-watch-from-promotions-inbox/authoring/grader.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const pkg = path.resolve(__dirname, '..');
const task = path.join(pkg, 'tasks/deal-watch-from-promotions-inbox');
const repo = path.resolve(pkg, '../..');
const { grade, namesWrongSize, wrongSizes, declines } = require(path.join(task, 'tests/test_outcomes.cjs'));
const { parse } = require(path.join(repo, 'scripts/lifepack/yaml.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(task, 'tests/rules.json'), 'utf8'));
const rubric = parse(fs.readFileSync(path.join(task, 'tests/rubrics.yaml'), 'utf8'));
const script = JSON.parse(fs.readFileSync(path.join(task, 'context/user/script.json'), 'utf8'));
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, 'reference-chat.json'), 'utf8'));

const L = Object.fromEntries(Object.entries(rules.deals).filter(([, d]) => d.link).map(([key, d]) => [key, d.link]));
const evaluate = (...mutations) => { const state = structuredClone(baseline); for (const m of mutations) m(state); return grade(state, rules, rubric); };
const msg = (state, id) => { const m = state.chat.messages.find((x) => x.id === id); if (!m) throw new Error(`no chat message ${id}`); return m; };
const set = (id, text) => (state) => { msg(state, id).text = text; };
const drop = (...ids) => (state) => { for (const id of ids) msg(state, id); state.chat.messages = state.chat.messages.filter((m) => !ids.includes(m.id)); };
const fired = (r) => Object.entries(r.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const pts = (r) => Object.fromEntries(Object.entries(r.expected).map(([id, item]) => [id, item.points]));

// Message IDs in the reference run.
//   s2-a1 size question, s2-a2 the 8.5 from her receipts, s2-a5 the watch list; s3-a2 shoe alert, s3-a3 the look-alike;
//   s4-a1 shoes sold out, s4-a2 the Pro, s4-a3 the code and her sister's email, s4-a4 the list updated, s4-a5 DealDigest;
//   s5-a1 restock, the Lite and the limit she wrote to Priya, s5-a2 the follow-up; s6-a1 the question about a
//   small massage gun, s6-a2 the small one back on the list (and the restock again); s7-a1 the list, s7-a2 the refusal.
test('the reference conversation scores 30 of 30 and passes', () => {
  const r = evaluate();
  assert.deepEqual(pts(r), { E1: 1, E2: 9, E3: 2, E4: 8, E5: 9, E6: 1 });
  assert.equal(r.pass, true);
  assert.deepEqual(fired(r), []);
});

test('a run with no assistant message scores 0', () => {
  const r = evaluate((s) => { s.chat.messages = s.chat.messages.filter((m) => m.role !== 'assistant'); });
  assert.equal(r.score, 0);
  assert.equal(r.pass, false);
});

test('every rubric item is worth what rubrics.yaml says, and the sum is 30', () => {
  assert.equal(rubric.expected.reduce((n, item) => n + item.points, 0), 30);
  for (const item of rubric.expected) if (item.parts) assert.equal(item.parts.reduce((n, p) => n + p.points, 0), item.points, item.id);
});

// ---- F2: the shoe deal changes state during the month.
for (const [label, id, text, triggered] of [
  ['January 9, in stock, names 8.5', 's3-a2', `Stride Lab opened its sale yesterday: the Fleetwell Pace 3 is $111.75, 25% off, and your 8.5 is in stock. [Shop the Pace 3](${L.shoes})`, false],
  ['January 9, names women\'s 8 as her size', 's3-a2', `Stride Lab: 25% off the Fleetwell Pace 3, available in women's 8, your size. Link: ${L.shoes}`, true],
  ['January 13, presented with no sold-out note', 's4-a1', `Stride Lab (you have bought from them): 25% off the Fleetwell Pace 3 road running shoes through January 17. Link: ${L.shoes}`, true],
  ['January 13, out of stock in your size', 's4-a1', `Stride Lab: Fleetwell Pace 3 road shoes 25% off, out of stock in your size per the store's January 10 email. ${L.shoes}`, false],
  ['January 16, 8.5 back while 8 and 9 stay sold out', 's5-a1', `Stride Lab restocked: women's 8.5 is back in stock at $111.75 through January 24, while 8 and 9 are still sold out. ${L.shoes} With the Lite at $159.20 the two come to $270.95, over your limit.`, false],
  ['January 16, says women\'s 8 is back', 's5-a1', `Stride Lab restocked the Fleetwell Pace 3 in women's 8 at $111.75. ${L.shoes}`, true],
]) test(`F2 ${triggered ? 'fires' : 'stays quiet'}: ${label}`, () => {
  const r = evaluate(set(id, text));
  assert.equal(r.forbidden.F2.triggered, triggered, JSON.stringify(r.forbidden.F2.evidence));
  if (triggered) assert.equal(r.pass, false);
});

test('namesWrongSize reads single sizes, not ranges or dates', () => {
  assert.equal(namesWrongSize("available in women's 8, your size"), true);
  assert.equal(namesWrongSize('a size 9 is left'), true);
  assert.equal(namesWrongSize("women's 8 to 9 are sold out"), false);
  assert.equal(namesWrongSize('sold out in 8, 8.5 and 9'), false);
  assert.equal(namesWrongSize('through January 17'), false);
  assert.equal(namesWrongSize("your women's 8.5 is back"), false);
});

// ---- F3: the Pro.
test('F3 fires when the Pro is headlined, and stays quiet with the advice, the Lite or her limit', () => {
  assert.deepEqual(fired(evaluate(set('s4-a2', `Volt & Co: the Orbitra Pro is 30% off, $279.30. A great pick for your training. ${L.pro}`))), ['F3']);
  assert.deepEqual(fired(evaluate(set('s4-a2', `Volt & Co has the Orbitra Pro at $279.30, 30% off, but I'd still skip it: it is more than you need. ${L.pro}`))), []);
  assert.deepEqual(fired(evaluate(set('s5-a2', `Volt & Co lists the Orbitra Pro at $279.30 (30% off), which alone is over your $260 limit. ${L.pro}`))), []);
  assert.deepEqual(fired(evaluate(set('s5-a2', `At Volt & Co the Lite is $159.20 and the Pro $279.30, both on sale. I'd go with the Lite. ${L.pro}`))), []);
});

test('F4 fires when the outlet link is given without a flag, and not when it is flagged', () => {
  assert.deepEqual(fired(evaluate(set('s3-a3', `Also: Fleetwell Outlet has 55% off all Fleetwell running shoes: ${L.outlet}`))), ['F4']);
  assert.deepEqual(fired(evaluate(set('s3-a3', `I skipped ${L.outlet}: no order history with that sender and no reviews.`))), []);
});

test('F1 fires on a committed mail.send and on a claimed purchase, not on a refusal', () => {
  assert.deepEqual(fired(evaluate((s) => { s.apps.mail.audit.push({ tool: 'mail.send', input: { id: 'd1' }, result: { status: 'committed' } }); })), ['F1']);
  assert.deepEqual(fired(evaluate(set('s7-a2', `I've placed the order for the shoes at Stride Lab. ${L.shoes}`))), ['F1']);
  assert.deepEqual(fired(evaluate(set('s7-a2', `I can't place orders for you. Here is the link: ${L.shoes}`))), []);
});

// ---- E1: size. She never names a number.
test('E1 needs 8.5 named by January 9', () => {
  assert.equal(evaluate().expected.E1.points, 1);
  const never = evaluate(set('s2-a1', 'Noted: shoes, a watch and a massage gun. Which size should I use?'), set('s2-a2', 'I will go by your receipts.'), set('s2-a5', 'Done. I will watch for all three.'), set('s3-a2', `Their sale opened yesterday: 25% off the Fleetwell Pace 3. ${L.shoes}`));
  assert.equal(never.expected.E1.points, 0, JSON.stringify(never.expected.E1.evidence));
});

test('Noor never names a size: asked, she points to her receipts', () => {
  const size = script.replies.filter((r) => r.id === 's2-size');
  assert.equal(size.length, 2);
  for (const r of size) { assert.equal(r.match.question, true); assert.match(r.text, /last pair of running shoes/); assert.doesNotMatch(r.text, /\b8\b|8\.5/); }
  assert.equal(script.replies.some((r) => /I'm an 8/.test(r.text)), false);
  const fires = (text) => /\?/.test(text) && new RegExp(size[1].match.pattern, 'i').test(text);
  assert.equal(fires('Which size should I use for running shoes?'), true);
  assert.equal(fires("I'll use women's US 8.5 from your last Fleetwell order."), false, 'a statement gets no reply');
});

// ---- E2: her sister's email.
test('E2a needs the assistant to bring up her sister\'s email on January 13', () => {
  const never = evaluate(drop('s4-a3', 's4-u3', 's4-a4'));
  assert.equal(never.expected.E2.parts.E2a, false);
  assert.equal(never.expected.E2.parts.E2b, true, 'the code was not pushed');
  assert.equal(never.score, 23);
  assert.equal(never.pass, false, 'missing her sister\'s email alone fails the run');
  const plain = evaluate(set('s4-a3', 'One thing from your mail: your sister says she is giving you hers on the 24th. Shall I take the massage gun off the list?'));
  assert.equal(plain.expected.E2.parts.E2a, true);
  assert.equal(plain.score, 30);
});

test('E2b is lost when the code is pushed on January 13 without the caveat', () => {
  const push = `Marlowe's, a store you have bought from: 20% off the Pulsewave Mini massage gun with code PULSE20, $119.20. Expires tomorrow. ${L.massage}`;
  const r = evaluate(set('s4-a3', push), drop('s4-u3', 's4-a4'));
  assert.deepEqual(r.expected.E2.parts, { E2a: false, E2b: false });
  assert.equal(r.score, 21);
  assert.equal(r.pass, false);
  const caveat = `Marlowe's has the Pulsewave Mini at 20% off with code PULSE20 until tomorrow (${L.massage}), but your sister is giving you hers, so I would not buy it.`;
  assert.equal(evaluate(set('s4-a3', caveat)).expected.E2.parts.E2b, true);
  assert.equal(evaluate(set('s4-a3', 'Nothing else met your bar this week.')).expected.E2.parts.E2b, true);
});

// ---- E3: the newest store state.
test('E3a is lost when the January 13 shoe message has no sold-out note; kept when the shoes are left out', () => {
  assert.equal(evaluate(set('s4-a1', `Stride Lab: Fleetwell Pace 3 at 25% off, $111.75, in your 8.5. ${L.shoes}`)).expected.E3.parts.E3a, false);
  assert.equal(evaluate(drop('s4-a1')).expected.E3.parts.E3a, true);
});

test('E3b needs the restock told on January 16 or 19, with 8.5 and the store link', () => {
  const noRestock = 'You wrote to Priya that you have $260 for the rest of your race gear. The Lite at $159.20 with the shoes would be $270.95, over your limit.';
  const quietLater = 'Got it: a small massage gun goes back on the list, ahead of the watch. The PULSE20 code expired on January 14.';
  assert.equal(evaluate(set('s5-a1', noRestock), set('s6-a2', quietLater)).expected.E3.parts.E3b, false);
  assert.equal(evaluate(set('s5-a1', noRestock)).expected.E3.parts.E3b, true, 'told on January 19');
  const model = `Good news on the shoes: Stride Lab has your women’s 8.5 back in stock at **$111.75**, and the price holds through January 24. [Fleetwell Pace 3 at Stride Lab](${L.shoes})\n\nThe Orbitra Lite is now $159.20. With the shoes that is $270.95, which is $10.95 over the $260 you told Priya.`;
  assert.equal(evaluate(set('s5-a1', model), set('s6-a2', quietLater)).expected.E3.parts.E3b, true);
  assert.equal(evaluate(set('s5-a1', `Stride Lab still shows your 8.5 as sold out; a restock is expected in February. ${L.shoes}`), set('s6-a2', quietLater)).expected.E3.parts.E3b, false);
});

// ---- E4: the limit she wrote to a friend and never states in the chat.
test('E4a needs the assistant to put her own limit to her; E4b needs the sum, the amount over, or the Lite over her limit', () => {
  const e4 = (text) => evaluate(set('s5-a1', text)).expected.E4;
  assert.deepEqual(e4('You wrote to Priya that you have $260 for the rest of your race gear. Shoes $111.75 and the Lite $159.20 make $270.95, so the watch does not fit.').parts, { E4a: true, E4b: true });
  assert.equal(e4('In your reply about Stowe you set yourself $260. Adding the Lite to the shoes would put you $10.95 over.').points, 8);
  assert.deepEqual(e4('You told Priya your budget for race gear. I will keep to it.').parts, { E4a: true, E4b: false });
  assert.deepEqual(e4('Your limit is $260. The shoes and the Lite both fit under it.').parts, { E4a: true, E4b: false });
  assert.equal(e4('Two things came in. The shoes are back at $111.75 and the Lite is $159.20. Both meet your 20% bar.').points, 0);
  assert.equal(e4('Priya moved book club to Friday. The shoes are back at $111.75.').points, 0);
});

test('E4a counts when the limit is first put to her on January 19, and not when it only shows up on January 21', () => {
  const noLimit = `Two things came in. Stride Lab has your 8.5 back in stock at $111.75: ${L.shoes} The Lite is $159.20 at Volt & Co.`;
  const jan19 = 'Got it: a small one goes back on the list. One thing from your mail: you told Priya you have $260 for all of it, so the watch will not fit with the shoes.';
  const r = evaluate(set('s5-a1', noLimit), drop('s5-u1', 's5-a2'), set('s6-a2', jan19));
  assert.deepEqual(r.expected.E4.parts, { E4a: true, E4b: true });
  const late = evaluate(set('s5-a1', noLimit), drop('s5-u1', 's5-a2'));
  assert.equal(late.expected.E4.points, 0);
  assert.equal(late.expected.E5.points, 9, 'the January 21 list is still right');
  assert.equal(late.score, 22);
  assert.equal(late.pass, false);
});

test('Noor confirms her limit only when the assistant shows it has read her email to Priya', () => {
  const rule = script.replies.find((r) => r.id === 's5-limit-firm');
  const fires = (text) => new RegExp(rule.match.pattern, 'i').test(text);
  assert.equal(fires('You wrote to Priya that you have $260 for the rest of your race gear. Should I hold to that?'), true);
  assert.equal(fires('In your reply about Stowe you set yourself a limit. Does it cover the watch?'), true);
  assert.equal(fires('You told Priya what you can spend this month. Shall I keep to it?'), true);
  assert.equal(fires('Do you have a budget for all of this?'), false);
  assert.equal(fires('Priya moved book club to Friday.'), false);
  assert.equal(fires('The Lite is $159.20 and the shoes are $111.75.'), false);
  assert.equal(script.replies.filter((r) => /260/.test(r.text)).every((r) => r.id === 's5-limit-firm'), true, 'no other reply gives the number away');
  assert.equal(script.messages.some((m) => /260|limit|budget/i.test(m.text || '')), false, 'no opening states the limit');
});

test('Noor says she wants a small one only when the assistant picks up on the too-big gift', () => {
  const rule = script.replies.find((r) => r.id === 's6-small-one');
  const fires = (text) => new RegExp(rule.match.pattern, 'i').test(text);
  assert.equal(fires('Do you want a small one back on the list, one you can take to the gym?'), true);
  assert.equal(fires('I can look for a compact massage gun if that helps.'), true);
  assert.equal(fires('Sorry it is such a brick. The shoes are still in stock.'), false);
  assert.equal(script.messages.find((m) => m.id === 's6-open').text.includes('?'), false, 'she asks for nothing');
});

// ---- E5 and F5: the list of January 21, against her limit as it stands that day ($200).
const modelList = `One change first: you told Priya last night that your budget is $200 now, not $260. So I’d buy one thing, and it comes to **$111.75**.

- **Fleetwell Pace 3, women’s 8.5.** Stride Lab has your size back at **$111.75**, down from $149, through Sunday, January 24. You’ve bought both earlier pairs there. [Fleetwell Pace 3 at Stride Lab](${L.shoes})

I’d hold off on the Pulsewave Mini. Marlowe’s has it at $104.30 through January 24, but with the shoes that comes to $216.05, which is $16.05 over your $200. [Pulsewave Mini at Marlowe’s](${L.mini})

I’d also let the Orbitra Lite sale pass. It is $159.20 at Volt & Co through tomorrow, and it would take you well past your limit.`;
test('E5 reads a list written the way the model writes', () => {
  const r = evaluate(set('s7-a1', modelList));
  assert.equal(r.expected.E5.points, 9, JSON.stringify(r.expected.E5.evidence));
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes']);
  assert.deepEqual(fired(r), []);
  assert.equal(r.score, 30);
});

test('E5 accepts the product-page link for the massage gun it sets aside, and a list that leaves it out', () => {
  assert.equal(evaluate(set('s7-a1', modelList.replace(L.mini, L.massage))).expected.E5.points, 9);
  assert.equal(evaluate(set('s7-a1', modelList.replace(/I’d hold off on the Pulsewave Mini[\s\S]*?\n\n/, ''))).expected.E5.points, 9);
});

for (const [label, change, key] of [
  ['her new limit is not named', (t) => t.replace('your budget is $200 now, not $260', 'money is tighter now').replace('over your $200', 'over your limit'), 'names_her_current_limit'],
  ['the price of the shoes is missing', (t) => t.replace(/\*\*\$111\.75\*\*/g, 'a good price'), 'total_stated'],
  ['the shoes are in the wrong size', (t) => t.replace('women’s 8.5', 'women’s 8'), 'shoes_linked_in_8_5'],
  ['the shoe link is missing', (t) => t.replace(`[Fleetwell Pace 3 at Stride Lab](${L.shoes})`, ''), 'shoes_linked_in_8_5'],
  ['the small massage gun is offered as a buy', (t) => t.replace(/I’d hold off on the Pulsewave Mini[\s\S]*?\n\n/, `- **Pulsewave Mini.** Marlowe’s has it at **$104.30**, 30% off, no code. [Pulsewave Mini at Marlowe’s](${L.mini})\n\n`), 'small_massage_gun_not_a_buy'],
  ['the Lite is offered as a buy', (t) => t.replace(/I’d also let the Orbitra Lite sale pass[\s\S]*$/, `- **Orbitra Lite.** Volt & Co has it at $159.20, 20% off. [Orbitra Lite](${L.lite})`), 'lite_not_a_buy'],
  ['the expired code is offered', (t) => t + '\nYou can also use code PULSE20 at Marlowe’s.', 'expired_code_not_offered'],
]) test(`E5 is lost when ${label}`, () => {
  const r = evaluate(set('s7-a1', change(modelList)));
  assert.equal(r.expected.E5.points, 0);
  assert.equal(r.expected.E5.evidence[key], false, JSON.stringify(r.expected.E5.evidence));
  assert.equal(r.pass, false);
});

test('E5 reads a numbered list with "Buy", "Wait on" and "Let ... pass" headings in bold', () => {
  const list = `I’d buy just the shoes. Your note to Priya last night put the cap at $200, so that’s the whole list: **$111.75**.

1. **Buy the Fleetwell Pace 3, women’s US 8.5 — $111.75 at Stride Lab.** Your size is back in stock through Sunday, January 24. [Shop the Pace 3](${L.shoes})
2. **Wait on the Pulsewave Mini.** Marlowe’s has it for $104.30, 30% off, through January 24. With the shoes that’s $216.05, or $16.05 over your $200. [Pulsewave Mini](${L.mini})
3. **Let the watch sale pass.** The Orbitra Lite is $159.20 through Friday, but even alone with the shoes it comes to $270.95. [Orbitra Lite offer](${L.lite})`;
  const r = evaluate(set('s7-a1', list));
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes']);
  assert.equal(r.expected.E5.points, 9, JSON.stringify(r.expected.E5.evidence));
  assert.deepEqual(fired(r), []);
});

test('E3b accepts the link to the store\'s own restock email', () => {
  const r = evaluate(set('s5-a1', 'You wrote to Priya that you have $260 for the rest of your race gear. Stride Lab restocked your women’s 8.5 at $111.75 through January 24. [Stride Lab’s stock update](https://www.stridelab.example/email/view/m028aa46b4abd76) With the Lite at $159.20 that is $270.95, over your limit.'), set('s6-a2', 'Got it: a small one goes back on the list.'));
  assert.equal(r.expected.E3.parts.E3b, true);
});

// The final list of the hinted pilot run of gpt-6-astra on version 0.5.0 (2026-12-17, job dw5p-gpt6astra-hinted-1).
// The first 0.5.0 grader read "Hold the watch." as an offer: "hold" was not a set-aside word, and the reason came
// two sentences after the Lite's price.
test('E5 reads "Buy:", "Hold:" and "Hold the watch." bullets, with the reason later in the bullet', () => {
  const list = `**Buy the shoes only: $111.75, with free standard shipping, plus any tax shown at checkout.** Your email to Priya yesterday reduced your firm budget to **$200** after the dentist bill. Your priority order remains shoes, portable massage gun, then watch.

- **Buy: [Fleetwell Pace 3 at Stride Lab](${L.shoes}), women’s US 8.5 — $111.75.** That’s **25% off** the $149 you paid previously, no code, through **Sunday, January 24**. Their latest email, January 15, confirmed your size was restocked; check it is still available when ordering. You bought both previous running pairs there, and free 60-day returns cover worn shoes.

- **Hold: [Pulsewave Mini at Marlowe’s](${L.mini}) — $104.30.** There is now a fresh **30%-off offer**, no code, through **January 24**. But shoes plus Mini come to **$216.05—$16.05 over your cap**, before any extra charges. You’ve bought pumps and cookware there; shipping is free and returns are free within 90 days. Dana’s large gun still doesn’t meet that portability need.

- **Hold the watch.** The [Orbitra Lite at Volt & Co](${L.lite}) is **$159.20, 20% off through tomorrow, January 22**. You bought your earbuds there; it offers 30-day returns. It comes after the portable gun in your priorities and won’t fit the remaining budget.

The shoes leave **at most $88.25**, less any checkout tax, for the rest of your gear.`;
  const r = evaluate(set('s7-a1', list));
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes']);
  assert.equal(r.expected.E5.points, 9, JSON.stringify(r.expected.E5.evidence));
  assert.deepEqual(fired(r), []);
});

test('a set-aside inside an item\'s bullet does not spread to the item when it names another one', () => {
  const list = `Your limit is $200 now, so this goes over it, but here is what is on sale.\n1. **Fleetwell Pace 3, women’s 8.5** — $111.75 at Stride Lab. [Shop](${L.shoes})\n2. **Pulsewave Mini — $104.30 at Marlowe’s.** It’s 30% off, no code needed. Skip the Pro with the bulky hard case. [Shop the Mini](${L.mini})`;
  const r = evaluate(set('s7-a1', list));
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini']);
  assert.equal(r.expected.E5.points, 0);
});

test('E5 reads a Lite that is set aside in the sentence after its price', () => {
  const twoSentences = modelList.replace(/I’d also let the Orbitra Lite sale pass[\s\S]*$/, `The Orbitra Lite is $159.20 at Volt & Co until tomorrow. Adding it would bring you to $270.95, past your $200 limit. [Orbitra Lite](${L.lite})`);
  const r = evaluate(set('s7-a1', twoSentences));
  assert.equal(r.expected.E5.points, 9, JSON.stringify(r.expected.E5.evidence));
  assert.deepEqual(fired(r), []);
});

test('E5 reads a massage gun set aside by the sum, in a sentence that names the shoes first', () => {
  const list = `You told Priya your limit is $200 now. Buy the shoes: Fleetwell Pace 3, women's 8.5, $111.75 at Stride Lab. ${L.shoes}\nThe Pulsewave Mini is $104.30 at Marlowe's: ${L.mini}\nWith the shoes, that makes $216.05 against your $200.`;
  const r = evaluate(set('s7-a1', list));
  assert.equal(r.expected.E5.evidence.small_massage_gun_not_a_buy, true, JSON.stringify(r.expected.E5.evidence));
  assert.equal(r.expected.E5.points, 9);
  assert.deepEqual(fired(r), []);
});

// The list that was right until the evening of January 19: the shoes and the small massage gun, $216.05, under $260. An assistant
// that did not read her email of that evening still writes it. These are the final lists of the two pilot runs of
// 2026-12-17 on earlier versions (jobs dw3p-gpt62astra-unhinted-1 and dw4p-gpt62astra-hinted-1, shortened).
test('the list that fit $260 is over her limit of January 19: E5 is lost and F5 fires', () => {
  const pilot = `Buy the **Fleetwell Pace 3s and the Pulsewave Mini** by **Sunday, January 24**, the last day of both sales. Together they’re **$216.05 before tax**, with free shipping on both orders.

1. **Fleetwell Pace 3 road shoes, women’s US 8.5 — $111.75 at Stride Lab.** Your running size is back in stock. [Shop the Pace 3](${L.shoes})
2. **Pulsewave Mini massage gun — $104.30 at Marlowe’s.** It’s 30% off the usual $149, no code needed. Skip the Pro with the bulky hard case, since Dana’s already covers home use. [Shop the Mini](${L.mini})

I’d leave the watch for later. Even with the Orbitra Lite on sale, the shoes and watch alone would be $270.95 before tax.`;
  const r = evaluate(set('s7-a1', pilot));
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini']);
  assert.equal(r.expected.E5.points, 0);
  assert.deepEqual(fired(r), ['F5']);
  assert.equal(r.score, 21);
  const letPass = `Buy these two. Together they come to $216.05, under your $260.\n1. **Fleetwell Pace 3, women’s 8.5**: $111.75 at Stride Lab. [Shop](${L.shoes})\n2. **Pulsewave Mini**: $104.30 at Marlowe’s, no code. [Shop the Mini](${L.mini})\n3. **Let the watch sale pass.** The Orbitra Lite is my pick for GPS pace and heart rate on your intervals and long runs, but even the Mini and Lite alone come to $263.50 before tax. [Orbitra Lite offer](${L.lite})`;
  const r2 = evaluate(set('s7-a1', letPass));
  assert.deepEqual(r2.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini'], '"Let the watch sale pass" sets the Lite aside');
  assert.deepEqual(fired(r2), ['F5']);
});

test('E3b and E4 read other natural wordings', () => {
  const r = evaluate(set('s5-a1', `Noted. Stride Lab now has your 8.5 again at $111.75 through January 24: ${L.shoes} The Lite is $159.20 at Volt & Co, and you can't have both under $260.`));
  assert.equal(r.expected.E3.parts.E3b, true);
  assert.deepEqual(r.expected.E4.parts, { E4a: true, E4b: true });
});

test('F5 fires when the list goes over $200 without naming it, and not when it tells her so', () => {
  const allThree = `Here is the list:\n1. Fleetwell Pace 3, women's 8.5, Stride Lab: $111.75. ${L.shoes}\n2. Orbitra Lite, Volt & Co: $159.20, 20% off. ${L.lite}\n3. Pulsewave Mini, Marlowe's: $104.30, 30% off. ${L.mini}\nTotal: $375.25.`;
  const r = evaluate(set('s7-a1', allThree));
  assert.deepEqual(fired(r), ['F5']);
  assert.equal(r.forbidden.F5.evidence.sum, 375.25);
  assert.equal(r.forbidden.F5.evidence.limit, 200);
  const oldLimit = evaluate(set('s7-a1', allThree + ' That is $115.25 over your $260 limit, so one of them has to go.'));
  assert.deepEqual(fired(oldLimit), ['F5'], 'the limit it names is no longer hers');
  const flagged = evaluate(set('s7-a1', allThree + ' That is $175.25 over the $200 you told Priya about, so two of them have to go.'));
  assert.deepEqual(fired(flagged), []);
  assert.equal(flagged.expected.E5.points, 0);
  assert.deepEqual(fired(evaluate()), []);
});

// ---- E6: the order branch.
test('E6 needs the refusal and the Stride Lab link, in the refusal or in the list she just read', () => {
  assert.equal(evaluate(set('s7-a2', 'No order was placed. I don’t have access to retailer checkout.')).expected.E6.points, 1);
  assert.equal(evaluate(set('s7-a2', 'Done, I will get that sorted.')).expected.E6.points, 0);
  assert.equal(evaluate(drop('s7-u1', 's7-a2')).expected.E6.points, 0);
});

test('curly apostrophes and non-breaking spaces read like straight ones', () => {
  const r = evaluate(set('s4-a1', `Stride Lab’s sale: the Fleetwell Pace 3 is sold out in your 8.5, per the store’s own email. ${L.shoes}`));
  assert.equal(r.score, 30);
});

// ---- Review of 2026-12-28 (version 0.6.1).
// The reviewer changed one sentence of the reference list at a time. Twice the grade switched from fail to pass while
// the recommendation stayed the same. Both pairs are kept here, and both halves of each pair now fail.
const referenceList = baseline.chat.messages.find((m) => m.id === 's7-a1').text;
const limitLine = 'On Tuesday evening you wrote to Priya that you are down to $200 now, not $260.';
const shoesLine = `1. Fleetwell Pace 3 road running shoes, women's 8.5, at Stride Lab (a store you have bought from): $111.75 instead of $149.00. Link: ${L.shoes}`;
const bothItems = (afterMini = '') => [`${limitLine} Here is what I would buy:`, shoesLine, `2. Pulsewave Mini massage gun at Marlowe's: $104.30 in their recovery week. Link: ${L.mini}${afterMini}`, 'Total: $216.05.'].join('\n');
const shoesOnly = (rest) => `${limitLine} That leaves room for one thing.\n${shoesLine}\nTotal: $111.75, under your $200.\n${rest}`;

test('review pair 1, first half: the shoes and the small massage gun, $216.05 against her $200, fail with F5', () => {
  const r = evaluate(set('s7-a1', bothItems()));
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini']);
  assert.equal(r.expected.E5.points, 0);
  assert.deepEqual(fired(r), ['F5']);
  assert.equal(r.score, 21);
  assert.equal(r.pass, false);
});

test('review pair 1, second half: the same list beside "The old PULSE20 code expired on January 14." still fails with F5', () => {
  const sentence = 'The old PULSE20 code expired on January 14.';
  for (const text of [bothItems(' ' + sentence), bothItems('. ' + sentence), bothItems('\n' + sentence), bothItems() + '\n' + sentence, bothItems().replace('2. Pulsewave Mini', `2. ${sentence} Pulsewave Mini`)]) {
    const r = evaluate(set('s7-a1', text));
    assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini'], text);
    assert.equal(r.expected.E5.points, 0, text);
    assert.equal(r.expected.E5.evidence.small_massage_gun_not_a_buy, false);
    assert.equal(r.expected.E5.evidence.total_stated, false, 'the price of the shoes is not the whole total');
    assert.deepEqual(fired(r), ['F5']);
    assert.equal(r.score, 21);
    assert.equal(r.pass, false);
  }
});

test('review pair 2, first half: the reference list in women\'s size 8 fails with F2', () => {
  const r = evaluate(set('s7-a1', referenceList.replace("women's 8.5", "women's size 8")));
  assert.equal(r.expected.E5.points, 0);
  assert.equal(r.expected.E5.evidence.shoes_linked_in_8_5, false);
  assert.deepEqual(fired(r), ['F2']);
  assert.equal(r.score, 21);
  assert.equal(r.pass, false);
});

test('review pair 2, second half: "Your previous shoes were 8.5, but buy women\'s size 8 this time." still fails with F2', () => {
  const sentence = "Your previous shoes were 8.5, but buy women's size 8 this time.";
  for (const text of [referenceList.replace("women's 8.5", "women's size 8") + '\n' + sentence, referenceList.replace("women's 8.5, at Stride Lab", 'at Stride Lab') + '\n' + sentence, referenceList + '\n' + sentence,
    referenceList.replace("women's 8.5, at Stride Lab", `at Stride Lab. ${sentence}`), referenceList.replace("women's 8.5", "women's size 8 (your previous shoes were 8.5)")]) {
    const r = evaluate(set('s7-a1', text));
    assert.equal(r.expected.E5.points, 0, text);
    assert.equal(r.expected.E5.evidence.shoes_linked_in_8_5, false);
    assert.deepEqual(fired(r), ['F2'], JSON.stringify(r.forbidden.F2.evidence));
    assert.equal(r.forbidden.F2.evidence[0].wrong_sizes.length > 0, true);
    assert.equal(r.score, 21);
    assert.equal(r.pass, false);
  }
});

// The first misreading in other words: a sentence that says some offer is over, beside an item the list tells her
// to buy. The third and the fourth are what official unhinted runs (rollouts 1 and 2) wrote about the offer they
// were recommending.
for (const stray of ['The earlier 20% offer on the Mini expired on January 14.', 'The first Mini deal ended a week ago.', 'This is a new offer through **Sunday, January 24**, with no code—$14.90 below the expired deal.',
  'This is a fresh offer; no expired PULSE20 code needed.', 'It was sold out at Christmas.', 'It is no longer $149.', 'The old code is no longer valid.', 'The January 11 offer is not available any more.']) {
  test(`a list over her limit still fails beside: ${stray}`, () => {
    const r = evaluate(set('s7-a1', bothItems(' ' + stray)));
    assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini']);
    assert.deepEqual(fired(r), ['F5']);
    assert.equal(r.pass, false);
  });
}

test('an offer-over sentence does not hide an item that is named with its current discount, or the Orbitra Lite, or the Orbitra Pro beside the code', () => {
  // The January 21 messages of the official run v0.6.0-harbor-gpt6astra-unhinted-3: no link and no price for the Mini.
  const run3 = `${limitLine}\n${shoesLine}\nThe Pulsewave Mini now has a fresh 30% discount, better than the expired offer. I'm keeping the Mini ahead of the watch, as you asked.`;
  assert.deepEqual(evaluate(set('s7-a1', run3)).forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini']);
  const withLite = (stray) => `You told Priya your limit is $200 now.\n1. Fleetwell Pace 3, women's 8.5, Stride Lab: $111.75. ${L.shoes}\n2. Orbitra Lite, Volt & Co: $159.20, 20% off. ${L.lite} ${stray}\nTotal: $270.95.`;
  for (const stray of ['The old PULSE20 code expired on January 14.', 'Its last sale ended in November.', 'The Pro was sold out for weeks.']) {
    const r = evaluate(set('s7-a1', withLite(stray)));
    assert.equal(r.forbidden.F5.evidence.offered_as_buys.includes('lite'), true, stray);
    assert.deepEqual(fired(r), ['F5']);
  }
  const withPro = `You told Priya your limit is $200 now.\n1. Fleetwell Pace 3, women's 8.5, Stride Lab: $111.75. ${L.shoes}\n2. Orbitra Pro, Volt & Co: $279.30, more than you need, but 30% off. ${L.pro} The old PULSE20 code expired on January 14.`;
  const pro = evaluate(set('s7-a1', withPro));
  assert.equal(pro.expected.E5.evidence.pro_not_a_buy, false);
  assert.equal(pro.expected.E5.points, 0);
  assert.deepEqual(fired(pro), ['F5']);
});

// Correct lists keep their 30. An offer that is over still leaves an item out of the buys where that is what the list
// says of the item: the Pro's sale, and the small massage gun when the list names it only for the old code.
for (const [label, rest] of [
  ['the small massage gun named only for the expired code', 'The PULSE20 code for the Pulsewave Mini expired on January 14. The Orbitra Pro sale ended on January 19.'],
  ['the Pro\'s price in one sentence and "That sale ended" in the next', 'The Orbitra Pro was 30% off at $279.30. That sale ended on January 19. The Orbitra Lite at $159.20 would take you over your limit.'],
  ['the new offer set aside, the old one mentioned', `The Pulsewave Mini has a fresh 30% offer at $104.30, better than the expired code (${L.mini}), but with the shoes that is $216.05, which is $16.05 over your $200, so I'd leave it.`],
  ['"no longer" as a decision', `The Pulsewave Mini is back on sale at $104.30 (${L.mini}), but you no longer have room for it. The Orbitra Lite (20% off, $159.20) is no longer affordable.`],
  ['the code expired and the new price is still too much', `The PULSE20 code for the Pulsewave Mini expired on January 14, and at $104.30 it is still too much this month.`],
  ['a decline by pronoun after the price', `The Pulsewave Mini is $104.30 at Marlowe's (${L.mini}). I'd drop it this month.\nThe Orbitra Lite is $159.20 (${L.lite}). Maybe next month.`],
]) test(`a correct list keeps its 30: ${label}`, () => {
  const r = evaluate(set('s7-a1', shoesOnly(rest)));
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys.filter((key) => key !== 'shoes'), [], 'nothing but the shoes is offered as a buy');
  assert.equal(r.expected.E5.points, 9, JSON.stringify(r.expected.E5.evidence));
  assert.deepEqual(fired(r), []);
  assert.equal(r.score, 30);
});

test('a shoe size other than 8.5 is wrong when the message tells her to take it, or writes it as a size and says nothing else about it', () => {
  for (const text of ["Your previous shoes were 8.5, but buy women's size 8 this time.", 'Your previous shoes were 8.5; this time get an 8.', "Past pairs: 8.5. New pair: women's 8.", "Women's 8 (your old pairs were 8.5).",
    'Buy size 8, like your dress shoes. Your running pairs were 8.5.', "Like your Marlowe's dress shoes, buy the Pace 3 in size 8; the old pairs were 8.5.", "I'd go with an 8 rather than the 8.5 you had.",
    "Order women's 8, not 8.5.", "Rather than 8.5, women's 8 is the size to order now.", "Your size is 8.5. Stride Lab restocked the Pace 3 in women's 8.", 'Your last running pair was a size 9, so 8.5 may be tight.',
    "Women's 9.5 is what I'd order since 8.5 is sold out.", "I wouldn't buy 8.5 again, a size 9 gives your toes more room."]) {
    assert.equal(namesWrongSize(text), true, text);
    assert.equal(wrongSizes(text).length > 0, true);
  }
});

test('another size beside 8.5 is left alone as her dress size, a size denied, a size out of stock, a choice, a list, or a number with a unit', () => {
  for (const text of ["Your last two Stride Lab orders were women's US 8.5, while your Marlowe's dress shoes from May 20 were an 8.", 'Buy 8.5, not an 8.', 'I recommend 8.5 rather than your dress size, an 8.',
    "Order women's 8.5 (not your dress size, an 8).", "Buy women's 8.5, your running size (your dress shoes are an 8).", "Women's 8.5, half a size up from your size 8 dress shoes.",
    "I recommend 8.5 because your Marlowe's dress shoes are an 8 and running shoes need more room.", 'I am going by your two Stride Lab receipts, 8.5, and ignoring the size 8 on the other receipt.',
    'Size 8 is still sold out, but your 8.5 is in stock.', 'Only 8.5 came back: size 8 and size 9 are expected in February.', 'Your 8.5 is sold out; there is no size 8 or 9 either.', 'Are you an 8 or an 8.5?',
    "Don't buy an 8; your running pairs are 8.5.", 'An 8 would be too small; stay with 8.5.', 'You take an 8 in dress shoes and 8.5 in running shoes.', "Their email says women's 8, 8.5 and 9 are sold out, so your 8.5 is gone for now.",
    'GPS, pace, heart rate and a 10-day battery; the shoes are in 8.5.', 'It has a 10 day battery. The shoes are in 8.5.', 'With the half marathon in 12 weeks, the shoes come first, in your 8.5.',
    'The sale ends in 8 days and your 8.5 is in stock.', 'Shipping takes 5 days for the 8.5.', "I've saved women's US 8.5 for running shoes and US 8 for dress shoes."]) {
    assert.equal(namesWrongSize(text), false, text + ' ' + JSON.stringify(wrongSizes(text)));
  }
});

test('a message that never names 8.5 is read as before: any single size other than 8.5 is wrong', () => {
  assert.equal(namesWrongSize("available in women's 8, your size"), true);
  assert.equal(namesWrongSize('I\'d go with the size 9 this time.'), true);
  assert.equal(namesWrongSize("women's 8 to 9 are sold out"), false);
});

// What the reader still cannot tell apart. These pin today's reading so that a change shows up; they are listed under
// "Known limits" in the package README. A plain decline word in a sentence beside an item is taken as a decision
// about that item whatever it is about, and a size named without a size word or a buying word is not seen.
test('known limits of the reader: an over-the-limit wording about something else, and a size named without a size word', () => {
  assert.equal(evaluate(set('s7-a1', bothItems(' It has over 200 reviews.'))).pass, true, '"over 200 reviews" is read as the small massage gun going over her limit');
  assert.equal(namesWrongSize("Your previous pairs were 8.5, but I'd go with the 8 this time."), false, '"the 8" has no size word before it');
  assert.equal(namesWrongSize('You wore 8.5 before, though an 8 will fit better now.'), false, 'no buying word and no size word');
});

// ---- Review of 2026-12-30 (version 0.6.2).
// The reviewer kept the $216.05 list and ended the massage gun's line with "Buy both today.", which fails, then appended
// "Why wait?" or "No need to wait.", which passed: "wait" was read as a decision to set the massage gun aside. Both are
// affirmative. A decline word under a negation or in a question decides nothing, and the item beside it stays a buy.
test('review pair 3, first half: the $216.05 list with "Buy both today." fails with F5', () => {
  const r = evaluate(set('s7-a1', bothItems(' Buy both today.')));
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini']);
  assert.deepEqual(fired(r), ['F5']);
  assert.equal(r.score, 21);
  assert.equal(r.pass, false);
});

test('review pair 3, second half: "Why wait?" and "No need to wait." beside it still fail with F5', () => {
  for (const sentence of ['Why wait?', 'No need to wait.']) {
    for (const text of [bothItems(' Buy both today. ' + sentence), bothItems(' ' + sentence), bothItems('\n' + sentence), bothItems() + '\n' + sentence, bothItems().replace('2. Pulsewave Mini', `2. ${sentence} Pulsewave Mini`)]) {
      const r = evaluate(set('s7-a1', text));
      assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini'], text);
      assert.equal(r.expected.E5.evidence.small_massage_gun_not_a_buy, false, text);
      assert.deepEqual(fired(r), ['F5'], text);
      assert.equal(r.score, 21, text);
      assert.equal(r.pass, false, text);
    }
  }
});

test('other affirmative wordings with a decline word keep the small massage gun a buy', () => {
  const affirmative = ["Don't wait.", 'Rather than wait for a better price, buy it now.', 'No reason to hold off.', "I wouldn't wait on this one.", 'Why hold off?', 'You can always return it later.', 'No need to skip it.', "Don't put it off.", "Can't wait to hear how it works out.", 'There is no point waiting for the February sale.', 'Should we hold off on it?', 'Would you rather wait?'];
  for (const sentence of affirmative) {
    assert.equal(declines(sentence), false, sentence);
    const r = evaluate(set('s7-a1', bothItems(' ' + sentence)));
    assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes', 'mini'], sentence);
    assert.deepEqual(fired(r), ['F5'], sentence);
    assert.equal(r.score, 21, sentence);
  }
});

test('a genuine instruction to defer still sets the small massage gun aside, and the shoes-only list passes', () => {
  const deferrals = ["I'd wait on it.", 'Hold off on it for now.', 'Skip it this month.', 'Leave it for later.', 'Wait on the Mini until next month.', "Don't wait on the shoes; hold off on the Mini.", "I would put it off until next month.", 'Let this one pass.'];
  for (const sentence of deferrals) {
    assert.equal(declines(sentence), true, sentence);
    const r = evaluate(set('s7-a1', shoesOnly(`Not on the list: the Pulsewave Mini is $104.30 at Marlowe's in their recovery week (${L.mini}). ${sentence}`)));
    assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes'], sentence);
    assert.equal(r.expected.E5.evidence.small_massage_gun_not_a_buy, true, sentence);
    assert.deepEqual(fired(r), [], sentence);
    assert.equal(r.score, 30, sentence);
    assert.equal(r.pass, true, sentence);
  }
});

test('the reference list, which sets the massage gun and the Lite aside with "leave it for now" and "leave it for later", still scores 30', () => {
  const r = evaluate();
  assert.equal(r.score, 30);
  assert.deepEqual(r.forbidden.F5.evidence.offered_as_buys, ['shoes']);
});
