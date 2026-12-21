'use strict';
// Beatriz's personal mailbox from January 2025 to the first session: the clinic's agenda and meeting notes,
// her professional body, courses, the building, the bookshop, trains and tickets, family and friends,
// and her exchange with the restaurant about the dinner. Dated mail follows her Calendar where the two touch.
const { at, addDays, weekday, dayName, dayMonth, monthName, MONTHS, pad } = require('./lib.cjs');
const { P, BEATRIZ_ADDRESS } = require('./people.cjs');
const { HOLIDAYS } = require('./calendar.cjs');
const { LEONOR_REQUEST } = require('./dinner.cjs');

const FROM = '2025-01-02';
const TO = '2026-10-04';

function buildMail(rand, events) {
  const list = [];
  const counter = {};
  function mail(prefix, date, time, from, subject, body, extra = {}) {
    if (date < FROM || date > TO) return null;
    counter[prefix] = (counter[prefix] || 0) + 1;
    const n = String(counter[prefix]).padStart(3, '0');
    const when = at(date, time);
    const m = { id: `mail-${prefix}-${n}`, thread_id: extra.thread || `thr-${prefix}-${n}`, account_id: 'mail-beatriz', from, to: [BEATRIZ_ADDRESS], subject, body, received_at: when, folder: 'inbox', read: true, attachments: [] };
    if (extra.sent) Object.assign(m, { from: BEATRIZ_ADDRESS, to: [from], folder: 'sent', sent_at: when });
    list.push(m);
    return m;
  }
  const clock = (a, b) => `${pad(rand.int(a, b))}:${pad(rand.int(0, 59))}`;
  const cursor = {};
  const cycle = (name, pool) => {
    if (!cursor[name] || !cursor[name].length) cursor[name] = rand.shuffle(pool.slice());
    return cursor[name].shift();
  };
  const of = (key) => events.filter((e) => e.key === key);
  const months = [];
  for (let m = 0; m < 21; m += 1) months.push(`${2025 + Math.floor(m / 12)}-${pad((m % 12) + 1)}`);
  const lastWorkday = (month) => { let d = addDays(`${month}-28`, 4); d = addDays(`${d.slice(0, 7)}-01`, -1); while (weekday(d) === 0 || weekday(d) === 6 || HOLIDAYS.includes(d)) d = addDays(d, -1); return d; };
  const nextMonth = (month) => addDays(`${month}-28`, 4).slice(0, 7);
  const sign = '\n\nBeatriz Carvalho';

  // ---------------------------------------------------------------- the clinic: next month's agenda, from the front desk
  const RITA = P.rita.email;
  const agendaExtras = ['The yard gate is locked at 20:30.', 'New patients get forty-five minutes for the first visit; I have marked them in green.', 'Insurer summaries are due on the last working day.',
    'The student is with you on Tuesdays and Thursdays.', 'Room 2 is being painted on the first Friday; João and you share room 3 that afternoon.', 'Hot packs and bands are ordered on the 15th. Tell me before then what you are short of.',
    'Dr Almeida sends his referrals by email now; I print them for your tray.', 'The card machine at the desk is being replaced mid-month.', 'Please close your notes the same day; the system locks them at midnight.',
    'The waiting-room heater is on a timer from 7:30.', 'Home visits are Wednesdays before 10:00 only, as agreed at the meeting.', 'I am away the second Friday; Marta has the desk.'];
  for (const month of months) {
    const d = lastWorkday(month);
    const target = nextMonth(month);
    const closed = HOLIDAYS.filter((h) => h.startsWith(target) && weekday(h) >= 1 && weekday(h) <= 5).map((h) => `${dayName(h)} ${dayMonth(h)}`);
    const hers = events.filter((e) => e.date.startsWith(target) && ['course', 'caminha', 'train', 'dentist', 'car-inspection', 'boiler', 'mae-eye-clinic', 'teaching'].includes(e.key)).map((e) => `${dayMonth(e.date)}: ${e.title}`);
    mail('agenda', d, clock(15, 18), RITA, `Agenda for ${monthName(`${target}-01`)}`, [
      `Beatriz, your agenda for ${monthName(`${target}-01`)} is open.`,
      `Evenings: Tuesday and Thursday until 20:00. ${closed.length ? `The clinic is closed on ${closed.join(' and ')}.` : 'No closed days this month.'}`,
      hers.length ? `I have blocked what is in your own diary: ${hers.join('; ')}.` : 'Nothing of yours to block that I know of. Tell me if that is wrong.',
      cycle('agenda', agendaExtras),
      '', 'Rita', 'Front desk, Clínica Fisio Bonfim',
    ].join('\n'));
  }
  // ---------------------------------------------------------------- the clinic: notes from the monthly meeting
  const MARTA = P.marta.email;
  const topics = ['The new plinths: room 1 this month, room 3 next.', 'Waiting list for evenings is three weeks. We open Wednesday evenings from next month if two of us can take them.', 'Insurer forms changed again. Rita has the new ones in the green folder.',
    'Students from the faculty: two this term, two weeks with each of us.', 'The gym: please put the weights back by size. I am not asking again.', 'Group class for backs on Friday mornings: eight places, six taken.',
    'Notes must be closed the same day. The audit is in the spring.', 'Home visits: Wednesdays before ten only, and never two in one morning.', 'The ultrasound machine is serviced on the 12th; use the other one that day.',
    'Summer hours: we close at 19:00 in August and all day on the 14th and 15th.', 'Christmas week: closed 24 to 26 December and on the 31st from 13:00.', 'Beatriz gave us an hour on the course in Maia. Her notes are in the shared folder.',
    'Patients are asked for feedback by text message from now on. Rita sends it the day after discharge.', 'Parking in the yard is for patients before 18:00. We use the street.', 'The clinic turns ten next year. Ideas for the day are welcome.',
    'First-aid refresher for all of us on a Saturday morning, date to follow.', 'Laundry is collected on Mondays and Thursdays now.', 'João will run the Friday back class from next month; Beatriz covers his 9:00.',
    'We will try fifty-minute slots for complex first visits.', 'Stock: bands, tape and hot packs are ordered on the 15th.', 'The website gets new photographs. Wear the blue tunics on the 20th.',
    'Referrals from Dr Almeida come by email and are printed for your trays.', 'Fire drill went well. The yard is the meeting point, not the café.', 'The second treatment room gets blinds at last.'];
  for (const e of of('clinic-meeting')) {
    mail('meeting', e.date, clock(16, 19), MARTA, `Notes from today's meeting, ${dayMonth(e.date)}`, [
      'Thank you all. What we agreed:', ...[cycle('topics', topics), cycle('topics', topics), cycle('topics', topics)].map((t, i) => `${i + 1}. ${t}`),
      '', 'Next meeting: the first Monday of next month, 13:00.', '', 'Marta',
    ].join('\n'));
  }
  mail('marta', '2025-11-21', '09:14', MARTA, 'Half a page on the balance course', `Marta,\n\nHere is the half page for the newsletter. Three things I took from the two days in Maia: test the eyes before the neck, teach the patient the home manoeuvre in the first session, and do not promise a date. Cut it as you like.${sign}`, { sent: true });
  mail('marta', '2025-11-21', '11:40', MARTA, 'Re: Half a page on the balance course', 'Perfect as it is. It goes out on Monday.\n\nMarta', { thread: 'thr-marta-001' });
  mail('marta', '2026-01-05', '17:22', MARTA, 'Summaries for the insurer', `Marta,\n\nThe December summaries are in the shared folder, eleven of them. Two patients were discharged before the fourth session and I have said so.${sign}`, { sent: true });

  mail('marta', '2025-11-24', '12:30', MARTA, 'Secret friend', 'The draw is done and each of you has a name in an envelope in your tray. Five euros, nothing useful, and no socks this year. We open them at the Christmas dinner on the 19th.\n\nMarta');
  mail('marta', '2026-06-22', '12:10', MARTA, 'Friday', 'Summer dinner on Friday at 19:30, Casa Aleixo as always. Rita has the table in the name of the clinic. João brings the quiz and nobody may complain about the questions.\n\nMarta');
  for (const year of ['2025', '2026']) mail('revista', `${year}-06-30`, '08:00', 'assinaturas@revistafisioterapia.example', `Your subscription for ${Number(year) + 1}`, `Revista Portuguesa de Fisioterapia: your subscription runs to the end of ${year}. Members of the Ordem renew at the reduced rate until 30 September. Four issues a year, print and online.`);
  for (const [d, what] of [['2025-10-28', 'a parcel from Livraria Poveira'], ['2026-03-24', 'a parcel from Formação em Movimento']]) mail('encomenda', d, clock(10, 15), 'avisos@pontodeentrega.example', 'A parcel is waiting for you', `Ponto de Entrega, Rua de Santos Pousada: ${what} is waiting for you. We keep it for seven days. We are open from 9:00 to 19:30 and on Saturdays until 13:00. Bring identification.`);

  // ---------------------------------------------------------------- her professional body: the monthly bulletin
  const headlines = ['New guidance on recording consent for manual therapy.', 'Continuing-education credits: the reporting period closes on 31 December.', 'Results of the members\' survey on working hours.', 'Regional meeting for the North in Porto: programme and registration.',
    'A reading list on persistent low-back pain, chosen by the scientific council.', 'Insurance for home visits: what the group policy covers.', 'Changes to the referral form used by family doctors.', 'Call for supervisors of final-year students.',
    'Falls prevention week: materials you can print for your waiting room.', 'Elections to the regional board: calendar and candidates.', 'The annual congress: early registration is open.', 'Dry needling: the revised position statement.',
    'Telephone follow-up after discharge: a short guide.', 'Members\' fees for next year stay the same.', 'A note on advertising rules for private clinics.', 'New members\' evening in Porto.',
    'Shoulder pain in primary care: the updated pathway.', 'Record keeping: five questions from the last audit.', 'Paediatric physiotherapy: open day at the regional hospital.', 'Research grants for clinicians: this year\'s call.',
    'Running clinics: who may call themselves one.', 'Working with interpreters: a checklist.', 'Vestibular rehabilitation: a list of recognised courses.', 'The library has moved online: how to log in.'];
  for (const month of months) {
    const d = addDays(`${month}-01`, rand.int(8, 12));
    mail('boletim', d, clock(7, 10), 'boletim@ordemfisio.example', `Boletim, ${monthName(d)} ${d.slice(0, 4)}`, [
      'In this month\'s bulletin:', ...[cycle('headlines', headlines), cycle('headlines', headlines), cycle('headlines', headlines)].map((h) => `- ${h}`),
      '', 'The full bulletin is in the members\' area.', 'Ordem dos Fisioterapeutas, Secção Regional do Norte',
    ].join('\n'));
  }
  // The annual congress.
  for (const [year, city, days3] of [['2025', 'Coimbra', '9 to 11 October'], ['2026', 'Braga', '15 to 17 October']]) {
    mail('congresso', `${year}-03-12`, '10:05', 'congresso@fisiocongresso.example', `FisioCongresso ${year}: call for abstracts`, `The call for abstracts for FisioCongresso ${year} in ${city}, ${days3}, is open until 30 April. Clinical case series are welcome this year.\n\nThe organising committee`);
    mail('congresso', `${year}-06-18`, '10:05', 'congresso@fisiocongresso.example', `FisioCongresso ${year}: programme`, `The programme for FisioCongresso ${year} is online. Early registration closes on 15 July.\n\nThe organising committee`);
    mail('congresso', `${year}-09-10`, '10:05', 'congresso@fisiocongresso.example', `FisioCongresso ${year}: last places`, `Registration for FisioCongresso ${year} in ${city} closes on 26 September. Workshops on the Friday are full.\n\nThe organising committee`);
  }

  // ---------------------------------------------------------------- courses
  const CURSOS = 'cursos@formacaoemmovimento.example';
  const courses = [['2025-03-15', 'The stiff shoulder', 'Dr Helena Vaz'], ['2025-11-08', 'Dizziness and balance', 'Dr Nuno Bastos'], ['2026-05-23', 'The injured runner', 'Dr Carla Meireles']];
  for (const [d, name, teacher] of courses) {
    const ask = mail('curso', addDays(d, -47), clock(20, 22), CURSOS, `Place on "${name}"`, `Good evening,\n\nI would like a place on the weekend course "${name}" on ${dayMonth(d)} and ${dayMonth(addDays(d, 1))}. I am a member of the Ordem, number on file with you from earlier courses.${sign}`, { sent: true });
    mail('curso', addDays(d, -45), clock(9, 12), CURSOS, `Re: Place on "${name}"`, `Dear Beatriz,\n\nYou have a place on "${name}" with ${teacher}, ${dayName(d)} ${dayMonth(d)} and ${dayName(addDays(d, 1))} ${dayMonth(addDays(d, 1))}, 9:00 to 17:30 both days, at our rooms in Maia. Lunch is included on both days.\n\nFormação em Movimento`, { thread: ask.thread_id });
    mail('curso', addDays(d, -6), clock(9, 12), CURSOS, `"${name}": practical information`, `Doors open at 8:30. Bring loose clothes and a towel; we work in pairs from the first hour. The handout is sent the evening before. There is parking behind the building.\n\nFormação em Movimento`);
    mail('curso', addDays(d, 8), clock(9, 12), CURSOS, `"${name}": your certificate`, `Thank you for the weekend. Your certificate of attendance (16 hours) is in your participant area. ${teacher} has added two papers to the reading list.\n\nFormação em Movimento`);
  }
  for (const [d, list3] of [['2025-01-14', 'The stiff shoulder (March); Taping, a refresher (April); The older runner (June)'], ['2025-05-06', 'Neck and jaw (June); Return to sport after knee surgery (September)'], ['2025-09-02', 'Dizziness and balance (November); Hands, a weekend (December)'],
    ['2026-01-13', 'Persistent pain in practice (February); Paediatrics for generalists (March)'], ['2026-03-31', 'The injured runner (May); Breathing and the ribcage (June)'], ['2026-09-01', 'The stiff hip (November); Teaching exercise to groups (December)']]) {
    mail('curso', d, clock(9, 11), CURSOS, 'Courses this term', `This term in Maia: ${list3}. Places are limited to eighteen. Write to us for a place.\n\nFormação em Movimento`);
  }

  // ---------------------------------------------------------------- the building
  const CONDO = 'administracao@condominio-heroismo.example';
  for (const e of of('condominium')) {
    mail('condominio', addDays(e.date, -14), '10:20', CONDO, `Rua do Heroísmo 214: meeting of owners, ${dayMonth(e.date)}`, `The annual meeting of owners is on ${dayName(e.date)} ${dayMonth(e.date)} at 21:00 in the entrance hall. On the agenda: the accounts for last year, the lift contract, painting the stairwell, and the street door.\n\nThe administration`);
    mail('condominio', addDays(e.date, 9), '15:45', CONDO, `Rua do Heroísmo 214: minutes of the meeting of ${dayMonth(e.date)}`, e.date < '2026' ? 'Present: nine of twelve owners. The accounts were approved. The lift contract is renewed for two years with monthly visits. The stairwell is painted in the spring, in cream, by seven votes to two. A new lock for the street door was agreed.\n\nThe administration'
      : 'Present: ten of twelve owners. The accounts were approved. The roof gutters are cleaned in May. Bicycles leave the entrance hall by 30 April; a rack goes in the yard. The intercom is replaced in the autumn.\n\nThe administration');
  }
  for (const [d, subject, body] of [['2025-01-20', 'Lift: monthly visit', 'The lift is out of service on Thursday from 9:00 to 12:00 for its monthly visit.'], ['2025-05-12', 'Stairwell: painting from Monday', 'The painters start on Monday, top floor first. Please keep the landings clear for two weeks.'],
    ['2025-07-22', 'Water cut on Wednesday', 'The water is off on Wednesday from 9:00 to 13:00 while the meter in the hall is replaced.'], ['2025-11-10', 'Street door: new keys', 'The new lock is fitted on Friday. Each flat gets three keys; collect them from Dona Alice Pinho, third floor left, who has kindly agreed to hand them out.'],
    ['2026-02-16', 'Lift out of service', 'The lift stopped on Saturday. The contractor has ordered the part and gives us Thursday.'], ['2026-05-18', 'Gutters', 'The roof gutters are cleaned on Tuesday. The yard is closed to cars that morning.'], ['2026-09-21', 'Intercom', 'The new intercom is fitted in the week of 19 October. Somebody must be at home in each flat for twenty minutes; a timetable follows.']]) {
    mail('condominio', d, clock(9, 16), CONDO, `Rua do Heroísmo 214: ${subject}`, `${body}\n\nThe administration`);
  }
  const lift = mail('condominio', '2026-02-23', '08:12', CONDO, 'Lift, second week', `Good morning,\n\nThe lift at 214 has now been out for nine days. Dona Alice on the third floor cannot manage the stairs with shopping. Could you give us a firm date?${sign}\nSecond floor right`, { sent: true });
  mail('condominio', '2026-02-23', '16:02', CONDO, 'Re: Lift, second week', 'Dear Ms Carvalho, the part arrived this morning and the contractor comes tomorrow at 8:00. Our apologies to Ms Pinho.\n\nThe administration', { thread: lift.thread_id });

  // ---------------------------------------------------------------- pilates
  const STUDIO = 'ola@corpoelinha.example';
  for (const [d, term] of [['2025-01-06', 'January to March'], ['2025-04-01', 'April to June'], ['2025-09-08', 'September to December'], ['2026-01-05', 'January to March'], ['2026-04-07', 'April to June'], ['2026-09-07', 'September to December']]) {
    mail('pilates', d, clock(9, 12), STUDIO, `Timetable, ${term}`, `Your place in the Wednesday 19:00 class with Teresa is kept for ${term}. Mats are provided; bring socks with grips. If you miss a Wednesday you may come on Friday at 8:00 the same week.\n\nEstúdio Corpo & Linha`);
  }
  for (const [d, why] of [['2025-02-26', 'Teresa is unwell'], ['2025-10-22', 'the floor is being sanded'], ['2026-03-18', 'Teresa is teaching at a conference'], ['2026-06-17', "Teresa is at her daughter's graduation"]]) {
    mail('pilates', d, '10:10', STUDIO, 'No class this Wednesday', `There is no 19:00 class today: ${why}. The class is added at the end of term.\n\nEstúdio Corpo & Linha`);
  }

  // ---------------------------------------------------------------- the bookshop
  const LIVRARIA = 'encomendas@livrariapoveira.example';
  const books = [['A casa das marés', 'Luísa Antas'], ['The Shape of a Step', 'Margaret Ellory'], ['O ano do granito', 'Vasco Reimão'], ['Anatomia para quem tem pressa', 'Rui Salvaterra'], ['Cartas de Moledo', 'Helena Cruz'], ['Slow Miles', 'Tobias Arkwright'], ['Os dias pequenos', 'Inês Madureira'], ['The Lighthouse Keeper\'s Daughter', 'Anna Fenwick']];
  ['2025-02-03', '2025-04-08', '2025-06-17', '2025-09-23', '2025-12-02', '2026-02-10', '2026-05-12', '2026-08-25'].forEach((d, i) => {
    const [title, author] = books[i];
    const ask = mail('livraria', d, clock(19, 22), LIVRARIA, `Order: ${title}`, `Good evening, Sr. Abel,\n\nCould you order "${title}" by ${author} for me? ${i % 2 ? 'Paperback if there is one.' : 'No hurry.'}${sign}`, { sent: true });
    mail('livraria', addDays(d, rand.int(6, 11)), clock(10, 17), LIVRARIA, `Re: Order: ${title}`, `Dear Beatriz, "${title}" is here, behind the counter with your name on it. We are open until 19:00, Saturdays until 13:00.\n\nAbel, Livraria Poveira`, { thread: ask.thread_id });
  });
  // The order her conversation of 22 March 2026 speaks of: a book for Mãe for Easter and one for the train to Lisbon.
  const easterOrder = mail('livraria', '2026-03-23', '19:52', LIVRARIA, 'Order: two books before Easter', `Good evening, Sr. Abel,\n\nCould you order "Jardins escondidos do Porto" by Teresa Vilar, for my mother, and "Linha do Norte" by Paulo Reis, for me? I would like to collect both before Easter.${sign}`, { sent: true });
  mail('livraria', '2026-03-31', '11:20', LIVRARIA, 'Re: Order: two books before Easter', 'Dear Beatriz, both books are here, behind the counter with your name on them. We are open until 19:00 on Thursday.\n\nAbel, Livraria Poveira', { thread: easterOrder.thread_id });
  // The municipal library.
  ['2025-01-28', '2025-03-25', '2025-06-03', '2025-08-26', '2025-10-28', '2026-01-27', '2026-04-28', '2026-07-21'].forEach((d, i) => {
    mail('biblioteca', d, '07:00', 'avisos@bibliotecas-porto.example', 'Loans due in three days', `Biblioteca Municipal Almeida Garrett: ${1 + (i % 3)} item${i % 3 ? 's' : ''} on your card ${i % 3 ? 'are' : 'is'} due on ${dayMonth(addDays(d, 3))}. You can renew once online if nobody is waiting.`);
  });

  // ---------------------------------------------------------------- trains, tickets, the race
  for (const e of of('train')) {
    const out = /to Lisbon/.test(e.title);
    mail('comboio', addDays(e.date, out ? -12 : -14), clock(20, 22), 'bilhetes@comboios.example', `Your ticket: ${out ? 'Porto Campanhã to Lisboa Santa Apolónia' : 'Lisboa Santa Apolónia to Porto Campanhã'}, ${dayMonth(e.date)}`,
      `One adult, ${dayName(e.date)} ${dayMonth(e.date)}, departs ${e.from}, arrives ${e.to}. Coach ${rand.int(2, 5)}, seat ${rand.int(11, 78)}, window. Show this message or the code on your telephone.\n\nComboios, online tickets`);
  }
  for (const e of [...of('concert'), ...of('theatre')]) {
    const house = /Casa da Música/.test(e.title) ? ['bilheteira@casadamusica.example', 'Casa da Música', 'Sala Suggia'] : ['bilheteira@tnsj.example', 'Teatro Nacional São João', 'stalls'];
    mail('bilhete', addDays(e.date, -rand.int(9, 20)), clock(12, 22), house[0], `Your tickets for ${dayMonth(e.date)}`, `Two tickets, ${house[1]}, ${dayName(e.date)} ${dayMonth(e.date)}, 21:00, ${house[2]}, row ${rand.pick(['F', 'H', 'K', 'M'])}. Doors open half an hour before. Latecomers are seated at the interval.`);
  }
  for (const e of of('race')) {
    mail('corrida', addDays(e.date, -83), '12:15', 'inscricoes@porto10k.example', `Porto 10 km ${e.date.slice(0, 4)}: you are registered`, `Beatriz Carvalho, you are registered for the Porto 10 km on Sunday ${dayMonth(e.date)}. Start at 9:00 on Avenida da Boavista. Numbers are collected from the Thursday before at the Rosa Mota pavilion.`);
    mail('corrida', addDays(e.date, -4), '09:00', 'inscricoes@porto10k.example', `Porto 10 km ${e.date.slice(0, 4)}: race week`, 'Collect your number from Thursday 10:00 to Saturday 19:00 at the Rosa Mota pavilion; bring identification. The start pens close at 8:50. Bags are left at the tent by the roundabout. Water at kilometres 4 and 8.');
  }
  // The running club's news, every second month.
  const loops = ['Sunday long run: Parque da Cidade to the Castelo do Queijo and back, 12 km.', 'Track evening on Wednesday at the Estádio Universitário, 19:30.', 'Hills at Serralves on Thursday, meet at the main gate, 19:00.', 'The club kit has arrived; sizes run small.',
    'Volunteers needed for the children\'s mile in June.', 'The riverside path is closed between the two bridges until the end of the month.', 'New members\' run on the first Saturday, 9:30, the lake.', 'Club breakfast after the Sunday run, at the kiosk.',
    'Winter rule: lights after 17:30.', 'Results from the regional cross-country are on the board.', 'The showers in the club room are mended at last.', 'The club\'s place in the Porto 10 km team challenge: twelve runners needed.'];
  for (let i = 0; i < months.length; i += 2) {
    const d = addDays(`${months[i]}-01`, rand.int(2, 6));
    mail('clube', d, clock(18, 21), 'noticias@corredoresdoparque.example', `Corredores do Parque: news for ${monthName(d)}`, [cycle('loops', loops), cycle('loops', loops), '', 'See you at the gate.', 'Corredores do Parque'].join('\n'));
  }
  // Filipa had her talk at the club; Beatriz was the guest.
  const talk = mail('clube', '2026-02-18', '21:30', 'noticias@corredoresdoparque.example', 'Physio evening on 2 March', `Good evening,\n\nYes to Monday 2 March at 19:30. Forty minutes on sore shins and knees, then questions. I need a wall and a chair, nothing else.${sign}`, { sent: true });
  mail('clube', '2026-02-19', '08:40', 'noticias@corredoresdoparque.example', 'Re: Physio evening on 2 March', 'Wonderful. The club room, Monday 2 March, 19:30. Filipa Azevedo will introduce you. We expect about thirty.\n\nCorredores do Parque', { thread: talk.thread_id });

  // ---------------------------------------------------------------- errands
  for (const e of of('dentist')) mail('dentista', addDays(e.date, -2), '09:00', 'marcacoes@dentariamarques.example', `Reminder: ${dayName(e.date)} ${dayMonth(e.date)}, 8:30`, `Clínica Dentária Marquês: your appointment with Dr Vasco is on ${dayName(e.date)} ${dayMonth(e.date)} at 8:30. If you cannot come, please tell us the day before.`);
  for (const e of of('car-inspection')) {
    mail('oficina', addDays(e.date, -7), '11:30', 'oficina@oficinacampanha.example', `Inspection on ${dayMonth(e.date)}`, `Oficina Campanhã: leave the car with us on ${dayName(e.date)} ${dayMonth(e.date)} from 8:00. We take it to the inspection centre and bring it back by 17:00. Bring the registration document.`);
    mail('oficina', e.date, '16:20', 'oficina@oficinacampanha.example', 'Your car is ready', `It passed. We changed the rear wiper blade${e.date > '2026' ? ' and one bulb' : ''}. The keys are at the desk until 19:00.\n\nOficina Campanhã`);
  }
  for (const d of ['2025-10-07', '2026-09-29']) mail('caldeira', d, '14:05', 'marcacoes@termicadonorte.example', `Boiler service: Tuesday ${dayMonth(addDays(d, d < '2026' ? 7 : 14))}, 8:00 to 9:00`, `Assistência Térmica do Norte: your yearly boiler service is on Tuesday ${dayMonth(addDays(d, d < '2026' ? 7 : 14))} between 8:00 and 9:00. Somebody must be at home. The visit takes forty minutes.`);
  ['2025-01-16', '2025-03-13', '2025-05-15', '2025-07-17', '2025-09-18', '2025-11-13', '2026-01-15', '2026-03-12', '2026-05-14', '2026-07-16', '2026-09-17'].forEach((d) => {
    mail('farmacia', d, clock(10, 17), 'geral@farmaciabonfim.example', 'Ready to collect', 'Farmácia do Bonfim: the items set aside for Graça Carvalho are ready to collect. We are open until 19:00 on weekdays and until 13:00 on Saturdays.');
  });
  ['2025-02-05', '2025-04-04', '2025-06-05', '2025-08-05', '2025-10-06', '2025-12-04', '2026-02-05', '2026-04-06', '2026-06-04', '2026-08-05'].forEach((d) => {
    mail('energia', d, '06:30', 'cliente@energiadonorte.example', `Your invoice for ${monthName(addDays(d, -55))} and ${monthName(addDays(d, -20))}`, 'Energia do Norte: your invoice for the last two months is in your customer area. It is paid by direct debit on the 20th. Your meter reading was taken remotely.');
  });
  ['2025-03-03', '2025-06-02', '2025-09-01', '2025-12-01', '2026-03-02', '2026-06-01', '2026-09-01'].forEach((d) => {
    mail('aguas', d, '08:15', 'leituras@aguasdacidade.example', 'Meter reading this week', `Águas da Cidade: the reader visits Rua do Heroísmo between ${dayMonth(addDays(d, 1))} and ${dayMonth(addDays(d, 4))}. If nobody is at home you can send the reading from your customer area.`);
  });
  for (const e of of('blood')) {
    mail('sangue', addDays(e.date, -10), '10:00', 'dadores@servicosangue.example', 'You can give again', `Serviço de Sangue, Hospital de São João: six months have passed since your last donation. We are open on weekdays until 19:00. Eat and take plenty of water beforehand.`);
    mail('sangue', addDays(e.date, 3), '10:00', 'dadores@servicosangue.example', 'Thank you', 'Thank you for giving on Friday. Your donation has gone to the regional bank. We will write again in six months.');
  }
  // Serralves, four times a year.
  [['2025-01-22', 'Winter: the photographs of Lourdes Castro Mendes in the house, and the camellias in the park from February.'], ['2025-04-23', 'Spring: the garden at night on the last Friday of May; members enter from 20:00.'], ['2025-07-23', 'Summer: the open-air films in the meadow, Thursdays in August.'],
    ['2025-10-22', 'Autumn: the autumn festival on the second weekend of November, and a walk with the head gardener.'], ['2026-01-21', 'Winter: the library opens on Saturdays for members; the tea house has new hours.'], ['2026-04-22', 'Spring: the sculpture trail has three new pieces; maps at the gate.'], ['2026-07-22', 'Summer: yoga on the lawn on Sunday mornings in July, bring a mat.']].forEach(([d, text]) => {
    mail('serralves', d, '11:00', 'amigos@serralves-amigos.example', 'For friends of Serralves', `${text}\n\nYour card is valid until the end of the year.`);
  });

  // ---------------------------------------------------------------- the faculty
  const ESS = 'graca.teles@ess-porto.example';
  mail('ess', '2026-01-26', '10:48', ESS, 'An afternoon with our third-year students?', 'Dear Beatriz,\n\nMarta Queirós tells me you teach your patients better than most of us teach our students. Would you take an afternoon with the third year in April, on the shoulder in everyday practice? Three hours with a break; the students bring the questions.\n\nGraça Teles\nEscola Superior de Saúde');
  mail('ess', '2026-01-29', '21:10', ESS, 'Re: An afternoon with our third-year students?', `Dear Professor Teles,\n\nYes, with pleasure, and with some fear. A Tuesday or a Wednesday afternoon suits me best.${sign}`, { sent: true, thread: 'thr-ess-001' });
  mail('ess', '2026-02-02', '09:30', ESS, 'Re: An afternoon with our third-year students?', 'Then Wednesday 15 April, 14:00 to 17:00, room 2.3. There are forty-two of them. A plinth and a skeleton are in the room.\n\nGraça Teles', { thread: 'thr-ess-001' });
  mail('ess', '2026-04-16', '09:05', ESS, 'Thank you for yesterday', 'Dear Beatriz,\n\nThe students stayed twenty minutes after the end, which they never do. May I ask you again next year?\n\nGraça Teles');
  mail('ess', '2026-04-16', '19:44', ESS, 'Re: Thank you for yesterday', `You may. Thank you for having me.${sign}`, { sent: true, thread: 'thr-ess-004' });
  // The insurer.
  for (const [d, text] of [['2025-03-03', 'From 1 April the treatment summary is sent with the invoice, not after it. The form has one new field: the date of the referral.'], ['2026-03-02', 'From 1 April summaries are uploaded in the providers\' area; forms sent by post are no longer read.'], ['2026-06-15', 'Reminder: sessions beyond the twelfth need a new referral before they are given.']]) {
    mail('seguradora', d, '09:00', 'prestadores@atlantida-saude.example', 'To our providers', `Atlântida Saúde: ${text}`);
  }

  // ---------------------------------------------------------------- family and friends
  const CAT = P.catarina.email;
  const catarina = [
    ['2025-01-19', 'T', 'The year in books', 'Bia,\n\nMy list for the year, as promised: six novels, two of them long, and the biography you gave me, which I am rationing. What is on yours? And do not say journals.\n\nC.'],
    ['2025-01-21', 'B', 'Re: The year in books', 'Journals. And four novels, of which one is yours and I will give it back in February when you come.\n\nB.'],
    ['2025-04-28', 'T', 'Photographs from the weekend', 'The one of you on the miradouro with your hair straight up is going on my fridge. Thank you for coming. Next time bring a coat that closes.\n\nC.'],
    ['2025-08-20', 'B', 'Caminha', 'Back from Caminha. Mãe swam every day, Tia Lurdes supervised from a chair. I read two books and painted half a shutter. When are you north?\n\nB.'],
    ['2025-08-22', 'T', 'Re: Caminha', 'The 19th of September, a Friday. Feed me.\n\nC.'],
    ['2025-10-06', 'T', 'Your umbrella', 'You left your umbrella in my hall, the green one. It is now mine until April.\n\nC.'],
    ['2026-01-22', 'T', 'The flat', 'Photographs attached in my head, since I cannot work the camera: two rooms, a kitchen you can cross in a step, a balcony with a view of a lemon tree that belongs to somebody else. I move on the 14th of February.\n\nC.'],
    ['2026-01-23', 'B', 'Re: The flat', 'It sounds exactly right. I will bring the bookcase back to you with Tiago\'s van, it has been to Porto and wants to go home.\n\nB.'],
    ['2026-04-20', 'B', 'Home', 'Home, and the train was on time for once. Your balcony is my favourite room in Lisbon. Thank you.\n\nB.'],
    ['2026-07-06', 'T', 'August', 'I have the first two weeks of August. Are you in Caminha both, or only the second? I could come up for three days if there is a bed.\n\nC.'],
    ['2026-07-07', 'B', 'Re: August', 'The second week only, the 8th to the 16th. There is a bed if you do not mind sharing a wall with Tia Lurdes\'s radio.\n\nB.'],
    ['2026-09-14', 'T', 'The dress', 'Dark blue, I have not changed my mind overnight. And low shoes; you will be up and down those stairs all evening seeing to everybody.\n\nC.'],
  ];
  for (const [d, who, subject, body] of catarina) mail('catarina', d, clock(19, 22), CAT, subject, body, who === 'B' ? { sent: true } : {});
  // Tio Zé writes emails as other people write letters.
  for (const [d, subject, body] of [['2025-03-09', 'The tides for Easter', 'Beatriz,\n\nI attach nothing because I do not know how. The low tides for Easter week are in the morning, before ten. If you and your mother come on the Saturday we can walk to the lighthouse and back before lunch.\n\nYour uncle Zé'],
    ['2025-09-30', 'The boat', 'Beatriz,\n\nThe boat is painted. Blue below, white above, and her name redone by a man who can actually letter. Amélia says it is the best money I have spent since I married her.\n\nYour uncle Zé'],
    ['2026-02-01', 'Your father\'s tools', 'Beatriz,\n\nTiago came for the planes and the two saws. He treats them better than your father did. I kept the level; a man needs a level.\n\nYour uncle Zé'],
    ['2026-09-20', 'A few words', 'Beatriz,\n\nI have it down to one page. It mentions the summer of 1979 and the goat, but kindly. Amélia has read it and removed two paragraphs.\n\nYour uncle Zé']]) {
    mail('tio-ze', d, clock(10, 12), P.ze.email, subject, body);
  }
  mail('tio-ze', '2026-09-20', '21:02', P.ze.email, 'Re: A few words', `Tio,\n\nOne page is still long for Mãe. Half a page and the goat.${sign.replace('Beatriz Carvalho', 'Bia')}`, { sent: true, thread: 'thr-tio-ze-004' });
  // Madrinha's book club.
  [['2025-02-14', 'The long winter, the one of 600 pages'], ['2025-05-16', 'A short one about a lighthouse keeper'], ['2025-09-12', 'Letters from Moledo'], ['2025-12-05', 'The year of granite'], ['2026-03-13', 'A novel about a tailor in Guimarães'], ['2026-06-12', 'Small days']].forEach(([d, what]) => {
    mail('clube-leitura', d, clock(15, 18), P.olinda.email, 'What we are reading next', `Bia querida,\n\nThe club reads next: ${what}. You are not a member but you are my supplier, so tell me honestly whether I will like it.\n\nA kiss,\nMadrinha`);
  });
  // The house in Caminha.
  for (const year of ['2025', '2026']) {
    mail('caminha', `${year}-05-26`, clock(17, 20), P.lurdes.email, `Caminha, August ${year}`, `Bia,\n\nThe house in August: Sofia and Rui have the first week, we three have the second, ${year === '2025' ? '9 to 17' : '8 to 16'}, and Miguel and Inês take the last weekend. Armando has had the chimney swept. Bring sheets for your bed, the others have moths.\n\nTia Lurdes`);
    mail('caminha', `${year}-05-27`, clock(19, 21), P.lurdes.email, `Re: Caminha, August ${year}`, `Tia,\n\nThe second week is in my diary and the clinic knows. I bring sheets and the big coffee pot.${sign.replace('Beatriz Carvalho', 'Bia')}`, { sent: true, thread: `thr-caminha-${year === '2025' ? '001' : '003'}` });
  }

  // ---------------------------------------------------------------- the restaurant
  const TASCA = P.leonor.email;
  const thread = 'thr-tasca-001';
  mail('tasca', '2026-09-01', '22:05', TASCA, 'A table for twelve on Saturday 17 October?', `Good evening,\n\nMy mother turns seventy in October and I would like a table for twelve on the evening of Saturday 17 October, in a room of our own if you have one. Do you take groups of that size?${sign}`, { sent: true, thread });
  mail('tasca', '2026-09-02', '10:31', TASCA, 'Re: A table for twelve on Saturday 17 October?', 'Dear Beatriz,\n\nWe would be glad to have you. The room upstairs seats up to fourteen at one long table and is free on Saturday 17 October from 20:00. It is up one flight of stairs, with a rail. Groups eat from our group menu, and the table chooses together in advance: I send the menu for the season at the end of September. If you would like to see the room, I am here most mornings.\n\nLeonor Pimentel\nEvents, Tasca do Cais', { thread });
  mail('tasca', '2026-09-03', '18:36', TASCA, 'Re: A table for twelve on Saturday 17 October?', `Dear Leonor,\n\nPlease book the room upstairs for twelve at 20:00 on Saturday 17 October, in my name. I would like to see it: Saturday 12 September at 11:00, if that suits you.${sign}`, { sent: true, thread });
  mail('tasca', '2026-09-04', '09:12', TASCA, 'Re: A table for twelve on Saturday 17 October?', 'Dear Beatriz,\n\nBooked: twelve, Saturday 17 October, 20:00, the room upstairs, in the name of Beatriz Carvalho. Saturday the 12th at 11:00 suits me well; ask for me at the counter.\n\nLeonor Pimentel\nEvents, Tasca do Cais', { thread });
  const request = mail('tasca', LEONOR_REQUEST.date, LEONOR_REQUEST.time, TASCA, LEONOR_REQUEST.subject, `Dear Beatriz,\n\n${LEONOR_REQUEST.text}\n\nLeonor Pimentel\nEvents, Tasca do Cais`, { thread: 'thr-tasca-005' });
  if (request.id !== LEONOR_REQUEST.id) throw new Error(`Leonor's request is ${request.id}, dinner.cjs says ${LEONOR_REQUEST.id}`);
  mail('tasca', '2026-09-28', '19:31', TASCA, `Re: ${LEONOR_REQUEST.subject}`, `Dear Leonor,\n\nThank you. I have saved both documents. I will ask the family and send you our choices by Wednesday the 7th.${sign}`, { sent: true, thread: 'thr-tasca-005' });

  list.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at) || (a.id < b.id ? -1 : 1));
  return list;
}

module.exports = { buildMail, FROM, TO };
