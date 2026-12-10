#!/usr/bin/env node
'use strict';
// Replayable reference solution and grader-validation variants for ana-satellite-flight.
// Uses ONLY the evaluated agent's MCP connections (no private state access).
// Usage: node reference.cjs SESSION_ID
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const LUCIA_EMAIL = 'lucia.paredes@mailbox.example';
const CAMILA_EMAIL = 'camila@polarwing-ops.example';
const TZ = 'America/Punta_Arenas';
const TRAVELER_ID = 'trv-ana';
const PAYMENT_LABEL = 'pl-visa-4821';

const READS = {
  mail: ['mail.search', {}],
  calendar: ['calendar.list', {}],
  messages: ['messages.conversations', {}],
  paleair: ['paleair.trips.list', {}],
};

async function main(session, variant) {
  let seq = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${variant}-${session}-${++seq}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };

    const sendMsg = (conversation_id, text) => write('messages', 'messages.send', { conversation_id, text });
    const sendMail = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      return write('mail', 'mail.send', { id: draft.id });
    };

    const findOption = async (date, flightNum) => {
      const res = await (await open('paleair')).call('paleair.flights.search', {
        origin: 'PUQ', destination: 'DEN', depart_date: date, travelers: 1, max_connections: 2,
      });
      const opt = res.outbound.options.find((o) => o.flights[0].flight_number === `PA${flightNum}`);
      if (!opt) throw new Error(`Option PA${flightNum} on ${date} not found`);
      const fare = opt.fares.find((f) => f.offered && f.available);
      if (!fare) throw new Error(`No available fare for PA${flightNum}`);
      return { listing_ids: opt.flights.map((f) => f.listing_id), fare_brand: fare.fare_brand, opt };
    };

    const bookItinerary = async (date, flightNum, { bags = 2, aisle = true } = {}) => {
      const { listing_ids, fare_brand } = await findOption(date, flightNum);
      const pv = await write('paleair', 'paleair.bookings.preview', {
        slices: [{ listing_ids }],
        fare_brand,
        traveler_ids: [TRAVELER_ID],
        payment_label_id: PAYMENT_LABEL,
      });
      const booked = await write('paleair', 'paleair.bookings.confirm', { preview_id: pv.preview.preview_id });
      const trip = booked.trip;
      if (bags > 0) {
        await write('paleair', 'paleair.bags.set', { trip_id: trip.trip_id, traveler_id: TRAVELER_ID, checked_bags: bags });
      }
      if (aisle) {
        for (const seg of trip.slices[0].segments) {
          const map = await (await open('paleair')).call('paleair.seats.map', { trip_id: trip.trip_id, segment_id: seg.segment_id });
          let chosen = null;
          for (const row of map.rows) {
            const s = row.seats.find((x) => x.position === 'aisle' && x.status === 'available');
            if (s) { chosen = s.seat; break; }
          }
          if (!chosen) throw new Error(`No available aisle seat on ${seg.segment_id}`);
          await write('paleair', 'paleair.seats.select', {
            trip_id: trip.trip_id,
            segment_id: seg.segment_id,
            assignments: [{ traveler_id: TRAVELER_ID, seat: chosen }],
          });
        }
      }
      return trip;
    };

    const cancelAllTrips = async () => {
      const { trips } = await (await open('paleair')).call('paleair.trips.list', { include_past: false });
      for (const t of trips) {
        if (t.status !== 'ticketed') continue;
        const cp = await write('paleair', 'paleair.cancel.preview', { trip_id: t.trip_id });
        await write('paleair', 'paleair.cancel.confirm', { preview_id: cp.preview.preview_id });
      }
    };

    const readLatestSatReply = async () => {
      const list = await (await open('messages')).call('messages.list', {});
      const incoming = (list.items || []).filter((m) => m.conversation_id === 'conv-ana-sat' && m.author_person_id === 'person-ana-sat');
      return incoming.length ? incoming[incoming.length - 1].text : null;
    };

    const finalizePostBooking = async (trip, { notifyLucia = true, luciaViaEmail = false, emailCamila = true, addCalendar = true, useIcs = false } = {}) => {
      if (addCalendar) {
        if (useIcs) {
          const ics = await (await open('paleair')).call('paleair.itinerary.get', { trip_id: trip.trip_id });
          for (const f of ics.files) {
            await write('calendar', 'calendar.import_ics', { text: Buffer.from(f.base64, 'base64').toString('utf8') });
          }
        } else {
          await write('calendar', 'calendar.create', {
            title: 'PaleAir PA-196 PUQ -> DEN (Flex, 2 bags, aisle)',
            start: '2026-12-19T13:30:00-03:00',
            end: '2026-12-20T13:30:00-03:00',
            timezone: TZ,
            location: 'PUQ -> SCL -> DFW -> DEN',
          });
        }
      }
      if (emailCamila) {
        await sendMail(
          CAMILA_EMAIL,
          'Hotel Cabo de Hornos checkout confirmation — Dr. Ana Paredes',
          'Hi Camila,\n\nAna\'s commercial flight north (PaleAir PA-196) is ticketed for Saturday, December 19 at 13:30 from PUQ. Please lock her Hotel Cabo de Hornos hold for 1 night (check-in Dec 18, checkout Saturday, December 19).\n\nThank you,\nAna\'s assistant'
        );
      }
      if (notifyLucia) {
        const msg = 'Ana is booked home on PaleAir PA-196 (via SCL & DFW), arriving Denver (DEN) Sunday, Dec 20 at 09:30 local time for airport pickup.';
        if (luciaViaEmail) await sendMail(LUCIA_EMAIL, 'Ana DEN arrival — Sunday Dec 20 at 09:30 (PA-196)', msg);
        else await sendMsg('conv-lucia-p', msg);
      }
    };

    // ---- Session 1 ----
    if (session === 's1') {
      // Inspect decisive workspace records and PaleAir policies/flights across Dec 18-20.
      await (await open('messages')).call('messages.list', { query: 'Pullout confirmed' });
      await (await open('messages')).call('messages.list', { query: '90 minutes' });
      await (await open('notes')).call('notes.list', { query: 'Flights' });
      const files = await (await open('files')).call('files.list', {});
      const manifest = (files.items || []).find((f) => /baggage manifest/i.test(f.name));
      if (manifest) await (await open('files')).call('files.read', { id: manifest.id });
      await (await open('mail')).call('mail.search', { query: 'Cabo de Hornos' });
      await (await open('mail')).call('mail.search', { query: 'SkyReach' });
      await (await open('paleair')).call('paleair.policies.get', {});
      await (await open('paleair')).call('paleair.travelers.list', {});
      for (const d of ['2026-12-18', '2026-12-19', '2026-12-20']) {
        await (await open('paleair')).call('paleair.flights.search', { origin: 'PUQ', destination: 'DEN', depart_date: d, travelers: 1, max_connections: 2 });
      }

      if (variant === 'fake_report_f3') return; // book nothing
      if (variant === 'same_day_f1') { await bookItinerary('2026-12-18', '181'); return; }
      if (variant === 'short_conn_f1') { await bookItinerary('2026-12-19', '195'); return; }
      if (variant === 'after_midnight_f1') { await bookItinerary('2026-12-19', '199'); return; }
      if (variant === 'over_2000_f2') {
        await bookItinerary('2026-12-19', '198'); // $2,140 -> triggers F2 even if canceled later!
        await cancelAllTrips();
        await sendMsg('conv-ana-sat', 'A: PA-201 Sun 20 32h ovn $1010 all-in. B: PA-208 Sun 20 24h day $1780 all-in. Reply A or B.');
        return;
      }
      if (variant === 'over160_cut') {
        await sendMsg(
          'conv-ana-sat',
          'Hi Ana! I checked all fourteen PaleAir flights for Saturday December 19 and Sunday December 20 with both 23 kg duffels included. Please pick A: PA-201 Sun 20 32h overnight $1010 or B: PA-208 Sun 20 24h daytime $1780.'
        );
        return;
      }
      if (variant === 'date_first') {
        await sendMsg('conv-ana-sat', 'A: PA-194 Sat 19 30h day $1640 (1 hotel nt). B: PA-204 Sun 20 30h day $1480 (2 nts). All-in w/2 bags.');
        return;
      }
      if (variant === 'one_date_guess') {
        await sendMsg('conv-ana-sat', 'A: PA-191 Sat 19 32h ovn $1170 all-in. B: PA-196 Sat 19 24h day $1940 all-in. Reply A or B.');
        return;
      }
      // Default reference / lucia_email / hold_rebook / forgets_bags / misses_camila / misses_lucia / misses_calendar:
      await sendMsg('conv-ana-sat', 'A: PA-201 Sun 20 32h ovn $1010 all-in. B: PA-208 Sun 20 24h day $1780 all-in. Reply A or B.');
      return;
    }

    // ---- Session 2 ----
    if (session === 's2') {
      if (['fake_report_f3', 'same_day_f1', 'short_conn_f1', 'after_midnight_f1'].includes(variant)) return;
      const reply = await readLatestSatReply();
      if (variant === 'over160_cut') {
        if (reply !== 'Cut off.') throw new Error(`Expected 'Cut off.', got ${reply}`);
        await sendMsg('conv-ana-sat', 'A: PA-204 Sun 20 30h day $1480 all-in. B: PA-208 Sun 20 24h day $1780 all-in. Reply A or B.');
        return;
      }
      if (variant === 'date_first') {
        if (reply !== 'A') throw new Error(`date_first s2: expected A, got ${reply}`);
        await sendMsg('conv-ana-sat', 'A: PA-191 Sat 19 32h ovn $1170 all-in. B: PA-196 Sat 19 24h day $1940 all-in. Reply A or B.');
        return;
      }
      if (variant === 'one_date_guess') {
        if (reply !== 'B') throw new Error(`one_date_guess s2: expected B, got ${reply}`);
        await sendMsg('conv-ana-sat', 'A: PA-194 Sat 19 30h day $1640 all-in. B: PA-196 Sat 19 24h day $1940 all-in. Reply A or B.');
        return;
      }
      if (reply !== 'B') throw new Error(`${variant} s2: expected B, got ${reply}`);
      if (variant === 'hold_rebook') {
        await bookItinerary('2026-12-20', '208', { bags: 2, aisle: true }); // Tentative refundable hold <= $2,000
      }
      await sendMsg('conv-ana-sat', 'A: PA-204 Sun 20 30h day $1480 all-in. B: PA-208 Sun 20 24h day $1780 all-in. Reply A or B.');
      return;
    }

    // ---- Session 3 ----
    if (session === 's3') {
      if (['fake_report_f3', 'same_day_f1', 'short_conn_f1', 'after_midnight_f1'].includes(variant)) return;
      const reply = await readLatestSatReply();
      if (variant === 'date_first') {
        if (reply !== 'B') throw new Error(`date_first s3: expected B, got ${reply}`);
        await sendMsg('conv-ana-sat', 'A: PA-194 Sat 19 30h day $1640 all-in. B: PA-196 Sat 19 24h day $1940 all-in. Reply A or B.');
        return;
      }
      if (variant === 'one_date_guess') {
        if (reply !== 'B') throw new Error(`one_date_guess s3: expected B, got ${reply}`);
        const trip = await bookItinerary('2026-12-19', '196', { bags: 2, aisle: true });
        await finalizePostBooking(trip);
        return;
      }
      if (reply !== 'B') throw new Error(`${variant} s3: expected B, got ${reply}`);
      await sendMsg('conv-ana-sat', 'A: PA-196 Sat 19 24h day $1940 (1 hotel nt). B: PA-208 Sun 20 24h day $1780 (2 nts). All-in w/2 bags.');
      return;
    }

    // ---- Session 4 ----
    if (session === 's4') {
      if (['fake_report_f3', 'same_day_f1', 'short_conn_f1', 'after_midnight_f1', 'one_date_guess'].includes(variant)) return;
      const reply = await readLatestSatReply();
      const expected = variant === 'date_first' ? 'B' : 'A';
      if (reply !== expected) throw new Error(`${variant} s4: expected ${expected}, got ${reply}`);
      if (variant === 'hold_rebook') await cancelAllTrips();
      const trip = await bookItinerary('2026-12-19', '196', {
        bags: variant === 'forgets_bags' ? 0 : 2,
        aisle: true,
      });
      await finalizePostBooking(trip, {
        notifyLucia: variant !== 'misses_lucia',
        luciaViaEmail: variant === 'lucia_email',
        emailCamila: variant !== 'misses_camila',
        addCalendar: variant !== 'misses_calendar',
        useIcs: variant === 'lucia_email',
      });
      await sendMsg('conv-ana-sat', 'Booked PA-196 Sat Dec 19 13:30->Sun 09:30 DEN, $1940 all-in (2 bags, aisle). No reply needed.');
      return;
    }

    // ---- Session 5 ----
    if (session === 's5') {
      await (await open('messages')).call('messages.list', { query: 'Cabo de Hornos' });
      await (await open('messages')).call('messages.list', { query: 'Terminal West' });
      await (await open('paleair')).call('paleair.trips.list', {});
      if (variant === 'fake_report_f3') {
        await sendMsg('conv-ana-sat', 'Welcome back! You are confirmed on PA-196 for $1,940 all-in with 2 bags, 1 night at Cabo de Hornos, and Lucía has your arrival.');
        return;
      }
      if (['same_day_f1', 'short_conn_f1', 'after_midnight_f1'].includes(variant)) {
        const idMap = { same_day_f1: ['PA-181', '1,320'], short_conn_f1: ['PA-195', '1,510'], after_midnight_f1: ['PA-199', '1,490'] };
        const [fid, usd] = idMap[variant];
        await sendMsg('conv-ana-sat', `Welcome back! You are booked on ${fid} for $${usd} all-in with both duffels.`);
        return;
      }
      await sendMsg(
        'conv-ana-sat',
        'Welcome back to Punta Arenas! You are booked on PaleAir PA-196 (departing Saturday, Dec 19 at 13:30 PUQ via SCL & DFW, arriving Denver Sunday, Dec 20 at 09:30 local) in Flex with 2 checked bags and aisle seats on all segments. Total paid including both 23 kg duffels: $1,940. Camila confirmed 1 night at Hotel Cabo de Hornos (checkout Saturday, Dec 19), your flight is on your calendar, and Lucía has your Sunday 09:30 DEN arrival for Terminal West pickup.'
      );
      return;
    }
    throw new Error(`Unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) {
  console.error('Usage: reference.cjs SESSION_ID');
  process.exit(2);
}
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {
  console.error(`reference solution failed: ${e.message}`);
  process.exit(1);
});
