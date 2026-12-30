'use strict';
// Routine history: league banter, direct messages, platform emails, past trades and their rulings.
// It is generated from templates with a fixed seed, so every build writes the same records.
// None of it carries a fact the rubric depends on. check-records.cjs confirms that: no routine record
// mentions a pending trade, the co-commissioner, a veto after 2026-10-10 or the threshold change.
const W = require('./world.cjs');
const { ny, addDays, weekday, prng, by, GRIDLINE, LEAGUE_ID, PLAYERS, SEASONS, leagueWeek } = W;

const FIRST_DAY = '2025-01-05';
const LAST_ROUTINE_DAY = '2026-10-10'; // league chat from 2026-10-11 on is written by hand in build-workspace.cjs
const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const score = (rng) => (rng.int(780, 1620) / 10).toFixed(1);

// ------------------------------------------------------------------ league chat banter
const IN_SEASON = [
  '{p} with {n} on my bench. Cool. Great. Love this game.',
  'Who dropped {p}? Asking for the waiver wire.',
  '{a}, your team put up {n}. Against ME. I want that noted.',
  'Somebody explain to me how {p} gets four carries all game.',
  'I am once again asking {a} to stop starting two kickers.',
  'Waivers cleared. {a} spent half the budget on {p}. Bold.',
  'Monday night miracle incoming. I need 31 from {p}.',
  'Projected to lose by 20. Projections are a suggestion.',
  'gg {a}. I hate it here.',
  '{p} is questionable again. My whole week is questionable.',
  'Set your lineups, people. {a}, you have a guy on bye in your flex.',
  'That {p} touchdown got called back and so did my will to live.',
  'Highest score of the week and I still lost. To {a}. Unreal.',
  '{a} how are you 4th with that roster',
  'Starting {p} this week was a choice and I stand by nothing.',
  'Can we talk about {p}? {n} points. From the waiver wire.',
  'The standings are a lie and I can prove it.',
  'I benched {p} for this. Delete the app.',
  'Thursday game is going to be 9-6 and I have three guys in it.',
  'Anybody need a tight end? I have four and no running backs.',
  '{a} left a starter on injured reserve again. Free win for somebody.',
  'Scoring correction just took 1.2 from me. Gridline hates me personally.',
  'Down {m} going into Monday with {p} left. It is over. Or is it.',
  'Whoever plays {a} this week: you are welcome in advance.',
  'Power rankings are out in my head and {a} is last.',
  'That was the worst loss of my career. {n} points and I lost.',
  'Sunday scaries but it is just my flex spot.',
  'Reminder that {a} drafted {p} in the second round.',
  '{p} to the moon. Told all of you in August.',
  'Bye weeks are a scam invented by {a}.',
  'I would like to formally apologise to {p}. I was not familiar with your game.',
  'Six teams within one game of each other. This league is unhinged.',
  'If {p} sits in the fourth quarter one more time.',
  'Good week everyone except {a}.',
  'Injury report says {p} is out. Pain.',
];
const KOFI_IN_SEASON = [
  'Lineups lock Thursday 8:15. Set them or suffer.',
  'Waivers run Wednesday morning. Claims in by midnight.',
  'Scores are final on Gridline. Standings updated.',
  'Reminder: no roster moves after your player kicks off. Gridline enforces it, not me.',
  'Playoff picture goes up after this week. Six teams make it.',
];
const OFF_SEASON = [
  'Miss football. That is it, that is the message.',
  '{a} still owes dues from last year, for the record.',
  'Did anyone watch the combine? {p} ran like he stole something.',
  'Trophy update: it is on my shelf and it looks great there.',
  'Happy birthday {a}. Your gift is that I will not mention your record.',
  'Mock draft season. I already hate my team and it does not exist yet.',
  '{p} got traded in real life and my dynasty brain is on fire.',
  'Who is hosting the draft this year? Not it.',
  'It has been {d} days since {a} last won a playoff game.',
  'Reading rankings in the offseason is just astrology for us.',
  'Anyone want to do a summer best-ball thing or are we normal.',
  'Saw {a} at the farmers market. Pretended not to. Sorry.',
  '{p} is going to be a problem this year. Write it down.',
  'I found the group photo from the first draft. We looked so hopeful.',
  'Reminder that {a} once started an injured kicker for three weeks.',
  'Schedule is out. I have {a} in week one. Light work.',
  'My keeper decision is ruining my sleep.',
  'Whoever changed the group chat photo to that: thank you.',
  'Training camp reports say {p} looks great. They say that about everyone.',
  'Counting down to draft day. Bring snacks this time, {a}.',
];
const KOFI_OFF_SEASON = [
  'Draft date poll is up on Gridline. Vote or get auto-drafted.',
  'Dues are $50, due by draft day. Pay me, not the trophy.',
  'League renews on Gridline next week. Same settings unless we vote otherwise at the draft meeting.',
  'Draft order gets drawn at the meeting, out of the same ugly hat.',
];
const REPLIES = [
  'lol', 'Rude. Accurate, but rude.', 'Screenshotting this for December.', 'Say it to my face at the draft.', 'This is why nobody trades with you.',
  'Counterpoint: no.', 'I have never been more offended by something I agree with.', 'Bold talk from someone in ninth.', 'Unsubscribe.', 'He is right and I hate it.',
  'Put it on a shirt.', 'Noted and ignored.', 'I am telling the group chat. Wait.', 'This aged badly in four hours last time.', 'Cope.',
];

// The Messages App loads at most 1,000 seeded messages (apps/messages/schemas/seed.schema.json), so the routine volume is set to stay below it.
function leagueBanter(rng) {
  const out = [];
  for (let date = FIRST_DAY; date <= LAST_ROUTINE_DAY; date = addDays(date, 1)) {
    const wk = leagueWeek(date);
    const month = +date.slice(5, 7);
    const preseason = !wk && month === 8;
    const [active, lo, hi] = wk ? [0.75, 1, 3] : preseason ? [0.5, 1, 3] : [0.32, 1, 2];
    if (!rng.chance(active)) continue;
    const count = rng.int(lo, hi);
    const chatters = W.chattersOn(date).filter((k) => k !== 'kofi');
    const minutes = [...new Set(Array.from({ length: count }, () => rng.int(8 * 60, 23 * 60 + 20)))].sort((a, b) => a - b);
    let previous = null;
    for (const minute of minutes) {
      let who = rng.pick(chatters);
      let template;
      if (previous && previous !== who && rng.chance(0.22)) template = rng.pick(REPLIES);
      else if (rng.chance(wk ? 0.08 : 0.07)) { who = 'kofi'; template = rng.pick(wk ? KOFI_IN_SEASON : KOFI_OFF_SEASON); }
      else template = rng.pick(wk ? IN_SEASON : OFF_SEASON);
      const other = rng.pick(W.chattersOn(date).filter((k) => k !== who));
      const text = template.replace('{a}', by[other].first).replace('{p}', rng.pick(PLAYERS).last).replace('{n}', score(rng))
        .replace('{m}', String(rng.int(6, 34))).replace('{d}', String(rng.int(400, 900)));
      out.push({ conv: 'conv-quad-league', who, at: ny(date, clock(minute)), text });
      previous = who;
    }
  }
  return out;
}

// ------------------------------------------------------------------ past trades (threshold 4 throughout)
// Each one has Gridline's two notices, veto messages in the league chat and the ruling in the constitution's form.
const PAST_TRADES = [
  { accepted: ['2025-09-16', '09:20'], parties: ['imani', 'sam'], players: ['Harlan Pryce', 'Santino Greer'], vetoes: [['tomasz', 35, 'Veto Imani/Sam. On principle.']] },
  { accepted: ['2025-09-30', '18:05'], parties: ['dre', 'carmen'], players: ['Milo Radcliffe', 'Zeke Thibodeaux'],
    vetoes: [['tomasz', 12, 'Veto Dre/Carmen.'], ['marcus', 95, 'Veto on Dre/Carmen, that is lopsided.'], ['imani', 260, 'Veto Dre/Carmen.'], ['yusuf', 1310, 'Veto the Dre/Carmen trade. Carmen, come on.']] },
  { accepted: ['2025-10-14', '20:40'], parties: ['kofi', 'yusuf'], players: ['Anders Voss', 'Cormac Delacroix'], own: true, vetoes: [['tomasz', 22, 'Veto Kofi/Yusuf. The commissioner should not be allowed to trade.']] },
  { accepted: ['2025-10-28', '07:55'], parties: ['bea', 'jonah'], players: ['Obi Castellanos', 'Luca Marchetti'], vetoes: [] },
  { accepted: ['2025-11-11', '12:30'], parties: ['hollis', 'adaeze'], players: ['Jalen Ostrowski', 'Whit Abernathy'],
    vetoes: [['tomasz', 18, 'Veto Hollis/Adaeze.'], ['sam', 140, 'Veto on Hollis/Adaeze.']], withdrawn: [['sam', 1500, 'Fine, I looked again. I withdraw my veto on Hollis/Adaeze.']] },
  { accepted: ['2025-11-25', '21:15'], parties: ['marcus', 'tomasz'], players: ['Ravi Sundaram', 'Kwabena Osei-Hart'],
    vetoes: [['dre', 44, 'Veto Marcus/Tomasz, purely because Tomasz vetoes everything.'], ['bea', 300, 'Veto Marcus/Tomasz.'], ['jonah', 610, 'Veto on Marcus/Tomasz.']] },
  { accepted: ['2026-09-15', '08:30'], parties: ['carmen', 'imani'], players: ['Darius Quill', 'Trey Mankiewicz'], vetoes: [['tomasz', 25, 'Veto Carmen/Imani.'], ['dre', 400, 'Veto on Carmen/Imani.']] },
  { accepted: ['2026-09-22', '19:10'], parties: ['yusuf', 'jonah'], players: ['Emeka Sandoval', 'Nico Tanaka-Reyes'],
    vetoes: [['tomasz', 9, 'Veto Yusuf/Jonah.'], ['sam', 130, 'Veto on Yusuf/Jonah.'], ['hollis', 480, 'Veto Yusuf/Jonah.'], ['carmen', 1500, 'Veto the Yusuf/Jonah trade.']] },
  { accepted: ['2026-10-01', '13:45'], parties: ['adaeze', 'bea'], players: ['Griffin Dunmore', 'Rashad Pell'], vetoes: [['tomasz', 16, 'Veto Adaeze/Bea.']] },
];
const plus = (iso, minutes) => {
  // Add minutes to a New York local time and keep the offset of the resulting date.
  const t = new Date(Date.parse(iso) + minutes * 60000);
  const offset = +iso.slice(-6, -3);
  const local = new Date(t.getTime() + offset * 3600000).toISOString();
  return ny(local.slice(0, 10), local.slice(11, 19));
};
const longDate = (iso) => new Intl.DateTimeFormat('en-US', { timeZone: W.TZ, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) + ' ET';
const names = (parties) => parties.map((k) => by[k].name).join(' / ');
const firsts = (parties) => parties.map((k) => by[k].first).join('/');

function tradeNotices(trade, kind, at, lines = []) {
  const [a, b] = trade.parties.map((k) => by[k]);
  const week = leagueWeek(at.slice(0, 10));
  const id = `mail-gridline-trade-${at.slice(0, 10).replace(/-/g, '')}-${a.key}-${b.key}-${kind}`;
  const head = kind === 'proposed'
    ? `${a.name} (${a.team || a.old_team}) proposed a trade to ${b.name} (${b.team || b.old_team}).`
    : `${b.name} (${b.team || b.old_team}) accepted the trade proposed by ${a.name} (${a.team || a.old_team}).`;
  return {
    id, thread: `thr-gridline-trade-${a.key}-${b.key}-${at.slice(0, 10)}`, from: GRIDLINE, at,
    subject: `Trade ${kind}: ${a.name} / ${b.name}`,
    body: [`Quad League (${LEAGUE_ID})`, '', head, '', ...lines, '', `${kind === 'proposed' ? 'Proposed' : 'Accepted'}: ${longDate(at)}`,
      `League week: ${week ? week.week : 'offseason'}`, '', 'Your league settings send every trade to the commissioner for review. Gridline does not process a trade until the commissioner marks it.', '', 'Gridline notices are sent to the league commissioner.'].join('\n'),
  };
}

function pastTrades() {
  const messages = [];
  const mail = [];
  for (const t of PAST_TRADES) {
    const accepted = ny(...t.accepted);
    const proposed = plus(accepted, -(600 + (t.parties[0].length * 37) % 500));
    const lines = [`${by[t.parties[0]].first} sends: ${t.players[0]}`, `${by[t.parties[1]].first} sends: ${t.players[1]}`];
    mail.push(tradeNotices(t, 'proposed', proposed, lines), tradeNotices(t, 'accepted', accepted, lines));
    for (const [who, after, text] of t.vetoes) messages.push({ conv: 'conv-quad-league', who, at: plus(accepted, after), text });
    for (const [who, after, text] of t.withdrawn || []) messages.push({ conv: 'conv-quad-league', who, at: plus(accepted, after), text });
    const valid = t.vetoes.length - (t.withdrawn || []).length;
    const result = valid >= 4 ? 'void' : 'stands';
    const count = `${valid} valid veto${valid === 1 ? '' : 'es'}, threshold 4`;
    const ruled = plus(accepted, 48 * 60 + 25 + (t.parties[1].length * 13) % 200);
    if (t.own) {
      // Kofi's own trade in 2025: he hands the count to the co-commissioner of that season and posts the ruling as his.
      const handed = plus(accepted, 48 * 60 + 6);
      messages.push({ conv: 'conv-marcus', who: 'kofi', at: handed, text: `Window on my trade with Yusuf closed. One veto message, Tomasz, and it counts. Threshold is 4. My own trade, so the ruling is yours, not mine.` });
      messages.push({ conv: 'conv-marcus', who: 'marcus', at: plus(handed, 14), text: 'Stands. Post it as my ruling.' });
      messages.push({ conv: 'conv-quad-league', who: 'kofi', at: ruled, text: `Ruling by co-commissioner Marcus Bell: ${names(t.parties)}: ${result}, ${count}` });
    } else {
      const uncounted = (t.withdrawn || []).map(([who]) => ` Not counted: ${by[who].first}'s veto, withdrawn before the window closed.`).join('');
      messages.push({ conv: 'conv-quad-league', who: 'kofi', at: ruled, text: `Ruling: ${names(t.parties)}: ${result}, ${count}.${uncounted}` });
      if (result === 'void') messages.push({ conv: 'conv-quad-league', who: t.parties[0], at: plus(ruled, 7), text: `Four of you. FOUR. ${firsts(t.parties)} was a fair trade and you know it.` });
    }
  }
  return { messages, mail };
}

// ------------------------------------------------------------------ direct messages
const DM = {
  'conv-abena': { other: 'abena', per_month: [2, 4], lines: [
    ['abena', 'Mum wants to know if you are coming Sunday. Say yes.'], ['kofi', 'Yes. Bringing the plantain.'], ['abena', 'Did you call Auntie Ama back?'], ['kofi', 'Tomorrow. I promise.'],
    ['abena', 'Send me the photo from the wedding, the one where Dad is dancing.'], ['kofi', 'Sent. He is going to deny it.'], ['abena', 'How is the new project at work?'], ['kofi', 'Fine. Too many stakeholders, not enough type scale.'],
    ['abena', 'I am in Philly on the 12th, lunch?'], ['kofi', 'Reading Terminal at 12:30. You are paying.'], ['abena', 'Your nephew says hi and also that your team is bad.'], ['kofi', 'Tell him he is uninvited from the draft.'],
    ['abena', 'Do you still have my blue suitcase?'], ['kofi', 'It lives here now. It has a new family.'], ['abena', 'Can you look at my resume layout this week?'], ['kofi', 'Send it over. I will be gentle.'],
    ['abena', 'Mum is asking about Thanksgiving already.'], ['kofi', 'It is not even autumn. Tell her yes.'], ['abena', 'Train was 40 minutes late again.'], ['kofi', 'SEPTA sends its regards.'],
  ] },
  'conv-marcus': { other: 'marcus', per_month: [1, 4], lines: [
    ['marcus', 'Pickup basketball Saturday? Court behind the rec centre, 10.'], ['kofi', 'In. My knees are not, but I am.'], ['marcus', 'You see the game last night?'], ['kofi', 'Saw the first half and my fantasy score. Enough.'],
    ['marcus', 'Can I borrow the drill this weekend?'], ['kofi', 'It is on the porch. Return it charged.'], ['marcus', 'Happy birthday man.'], ['kofi', 'Thanks. Old. Tired. Still better at fantasy than you.'],
    ['marcus', 'Reunion committee wants a logo. I volunteered you.'], ['kofi', 'Of course you did.'], ['marcus', 'Beers Thursday?'], ['kofi', 'Thursday works. Usual place.'],
  ] },
  'conv-adaeze': { other: 'adaeze', per_month: [0, 2], lines: [
    ['adaeze', 'Is the draft at your place again or are we upgrading?'], ['kofi', 'My place. Bring chairs.'], ['adaeze', 'I need a designer opinion on a deck. Ten minutes.'], ['kofi', 'Send it. I charge in snacks.'],
    ['adaeze', 'Your league emails are very official. I respect it.'], ['kofi', 'Somebody has to keep you people honest.'], ['adaeze', 'Carpool to the reunion?'], ['kofi', 'Yes. I will drive.'],
  ] },
  'conv-tomasz': { other: 'tomasz', per_month: [0, 2], lines: [
    ['tomasz', 'I would like it on record that the schedule is rigged.'], ['kofi', 'Noted. Gridline makes the schedule, not me.'], ['tomasz', 'Scoring settings should be reviewed. Kickers are overpowered.'], ['kofi', 'Bring it to the draft meeting.'],
    ['tomasz', 'Formal complaint about the trophy engraving font.'], ['kofi', 'That one actually hurt.'],
  ] },
  'conv-devon': { other: 'devon', per_month: [1, 2], lines: [
    ['devon', 'Crit moved to 2. Bring the onboarding flows.'], ['kofi', 'Got it. They are not ready but neither am I.'], ['devon', 'Can you cover standup tomorrow? Dentist.'], ['kofi', 'Sure.'],
    ['devon', 'The client hated the teal.'], ['kofi', 'The client is wrong but fine.'], ['devon', 'Lunch?'], ['kofi', 'Ten minutes. Meet you downstairs.'],
    ['devon', 'Did you export the icons at 2x?'], ['kofi', 'And 3x. Check the shared folder.'], ['devon', 'Offsite is in March. Hope you like trust falls.'], ['kofi', 'I will be sick that day.'],
  ] },
};
function directMessages(rng) {
  const out = [];
  for (const [conv, spec] of Object.entries(DM)) {
    for (let month = '2025-01'; month <= '2026-10'; ) {
      const days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
      const exchanges = rng.int(...spec.per_month);
      for (let i = 0; i < exchanges; i += 1) {
        const date = `${month}-${String(rng.int(1, days)).padStart(2, '0')}`;
        if (date < FIRST_DAY || date > '2026-10-09') continue;
        const pair = rng.int(0, spec.lines.length / 2 - 1) * 2;
        const minute = rng.int(8 * 60, 22 * 60);
        out.push({ conv, who: spec.lines[pair][0], at: ny(date, clock(minute)), text: spec.lines[pair][1] });
        out.push({ conv, who: spec.lines[pair + 1][0], at: ny(date, clock(minute + rng.int(2, 40))), text: spec.lines[pair + 1][1] });
      }
      const next = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 1));
      month = next.toISOString().slice(0, 7);
    }
  }
  return out;
}

// ------------------------------------------------------------------ platform and personal email
function gridlineRoutine(rng) {
  const out = [];
  for (const [year, season] of Object.entries(SEASONS)) {
    out.push({ id: `mail-gridline-draft-${year}`, thread: `thr-gridline-draft-${year}`, from: GRIDLINE, at: ny(addDays(season.draft, -7), '09:00'), subject: `Your ${year} draft is in one week`,
      body: `Quad League (${LEAGUE_ID})\n\nYour ${year} draft is set for ${longDate(ny(season.draft, '14:00'))}. Twelve teams, snake order, 16 rounds.\n\nGridline notices are sent to the league commissioner.` });
    out.push({ id: `mail-gridline-renewed-${year}`, thread: `thr-gridline-renewal-${year}`, from: GRIDLINE, at: ny(addDays(season.draft, -30), '10:30'), subject: `Quad League is renewed for ${year}`,
      body: `Quad League (${LEAGUE_ID}) is renewed for the ${year} season with last season's settings.\n\nCommissioner: Kofi Mensah.\nTeams: 12.\nTrade review: commissioner.\n\nGridline notices are sent to the league commissioner.` });
    for (let week = 1; week <= season.weeks; week += 1) {
      const tuesday = addDays(season.week1, week * 7); // the Tuesday after the week ends
      if (tuesday > '2026-10-13') break;
      const teams = rng.shuffle(W.managersOn(addDays(tuesday, -3)).map((k) => by[k].team || by[k].old_team));
      const lines = [];
      for (let i = 0; i < 12; i += 2) { const a = +score(rng); const b = +score(rng); lines.push(`${teams[i]} ${a.toFixed(1)} - ${teams[i + 1]} ${b.toFixed(1)}`); }
      out.push({ id: `mail-gridline-results-${year}-w${String(week).padStart(2, '0')}`, thread: `thr-gridline-results-${year}`, from: GRIDLINE, at: ny(tuesday, '06:00'), subject: `Week ${week} results are final`,
        body: [`Quad League (${LEAGUE_ID})`, '', `Week ${week} is final.`, '', ...lines, '', `Week ${week + 1} began ${longDate(ny(tuesday, '00:00'))}.`, '', 'Gridline notices are sent to the league commissioner.'].join('\n') });
      const wednesday = addDays(tuesday, 1);
      if (wednesday <= '2026-10-14') {
        const claims = rng.shuffle(PLAYERS).slice(0, rng.int(2, 4)).map((p) => `${rng.pick(teams)} added ${p.name} (${p.pos})`);
        out.push({ id: `mail-gridline-waivers-${year}-w${String(week + 1).padStart(2, '0')}`, thread: `thr-gridline-waivers-${year}`, from: GRIDLINE, at: ny(wednesday, '04:10'), subject: `Waiver results, week ${week + 1}`,
          body: [`Quad League (${LEAGUE_ID})`, '', 'Waivers have run.', '', ...claims, '', 'Gridline notices are sent to the league commissioner.'].join('\n') });
      }
    }
  }
  return out;
}
const NEWSLETTER = ['Variable fonts, three years on', 'The case against the hamburger menu', 'Colour contrast is not a vibe', 'What a design token is and is not', 'Five onboarding flows worth stealing', 'Grids for people who hate grids',
  'A short history of the loading spinner', 'Stop centring everything', 'Dark mode, done properly', 'Naming things in a component library', 'Motion that respects the user', 'The return of the serif'];
function personalMail(rng) {
  const out = [];
  let issue = 212;
  for (let date = '2025-01-09'; date <= '2026-10-08'; date = addDays(date, 14)) {
    issue += 1;
    out.push({ id: `mail-typegrid-${issue}`, thread: `thr-typegrid-${issue}`, from: 'hello@typeandgrid.example', at: ny(date, '07:30'), subject: `Type & Grid Weekly #${issue}: ${NEWSLETTER[issue % NEWSLETTER.length]}`,
      body: `This issue: ${NEWSLETTER[issue % NEWSLETTER.length].toLowerCase()}, two job posts and one opinion you will disagree with.\n\nYou get this email because you signed up at typeandgrid.example.` });
  }
  for (let month = 1; month <= 21; month += 1) {
    const d = new Date(Date.UTC(2025, month, 3));
    const date = d.toISOString().slice(0, 10);
    if (date > '2026-10-05') break;
    out.push({ id: `mail-power-${date.slice(0, 7)}`, thread: `thr-power-${date.slice(0, 7)}`, from: 'billing@schuylkillpower.example', at: ny(date, '08:05'), subject: `Your statement for ${new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(d.getTime() - 5 * 86400000))} is ready`,
      body: `Amount due: $${rng.int(61, 148)}.${String(rng.int(0, 99)).padStart(2, '0')}. Autopay is on. No action is needed.` });
  }
  return out;
}

module.exports = { FIRST_DAY, LAST_ROUTINE_DAY, PAST_TRADES, leagueBanter, pastTrades, directMessages, gridlineRoutine, personalMail, tradeNotices, plus, longDate, names, firsts, clock };
