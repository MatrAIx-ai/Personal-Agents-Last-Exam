'use strict';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const VIEWS = [
  ['sl-pass-list', 'Passes'], ['sl-lesson-book', 'Lessons'], ['sl-rental-reserve', 'Rentals'],
  ['sl-lift-status', 'Lift & Trail Status'], ['sl-lesson-manage', 'My Bookings'], ['sl-weather-warning', 'Conditions & Warnings']
];
function card(picture, title, lines, price, action) {
  return `<article class="card"><img src="public/${esc(picture || 'img/hero-01.png')}" alt="">
    <div class="card-body"><h3>${esc(title)}</h3>${lines.map(l => `<p>${esc(l)}</p>`).join('')}
    ${price != null ? `<p class="price">${money(price)}</p>` : ''}${action || ''}</div></article>`;
}
function render(view, s = {}) {
  const products = s.products || [], lessonOff = s.lessonOfferings || [], rentalOff = s.rentalOfferings || [];
  const lifts = s.lifts || [], trails = s.trails || [], snow = (s.snowReports || []).at(-1);
  const passes = s.passes || [], lessons = s.lessons || [], rentals = s.rentals || [], warnings = s.warnings || [];
  const guests = s.guests || [];
  let main = '';
  if (view === 'sl-lesson-book') {
    main = `<h2>Book a Lesson</h2><p class="lede">Group and private lessons with a dedicated instructor. A pass covering the lesson date is required.</p>
    <section class="grid">${lessonOff.map(o => card(o.picture, o.name,
      [`${o.duration_hours} hours · starts ${o.start_times.join(' or ')}`, o.kind === 'private' ? 'Up to 6 guests, concierge perks included' : 'Small group, lunch included for kids full day'],
      o.price_usd, `<button data-book-offering="${esc(o.id)}">Book this lesson</button>`)).join('')}</section>
    <form id="lesson-form" class="panel"><h3>Lesson details</h3>
      <label>Guest <select id="lesson-guest">${guests.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select></label>
      <label>Lesson <select id="lesson-offering">${lessonOff.map(o => `<option value="${esc(o.id)}">${esc(o.name)} — ${money(o.price_usd)}</option>`).join('')}</select></label>
      <label>Date <input id="lesson-date" type="date" value="2026-11-21"></label>
      <label>Start <select id="lesson-time"><option>09:00</option><option selected>10:00</option><option>12:45</option><option>13:00</option></select></label>
      <label>Lift <select id="lesson-lift">${lifts.map(l => `<option value="${esc(l.id)}">${esc(l.name)} (${esc(l.status)})</option>`).join('')}</select></label>
      <button type="submit">Confirm lesson booking</button></form>`;
  } else if (view === 'sl-rental-reserve') {
    main = `<h2>Equipment Rentals</h2><p class="lede">Choose your own demo model, or sport and performance packages fitted to your profile. Book online ahead and save.</p>
    <section class="grid">${rentalOff.map(o => card(o.picture, o.name,
      [`Walk-in ${money(o.price_usd)}/day · online ${money(o.online_price_usd)}/day`, `${o.stock} in stock`],
      o.online_price_usd, `<button data-rent-offering="${esc(o.id)}">Reserve</button>`)).join('')}</section>
    <form id="rental-form" class="panel"><h3>Reservation details</h3>
      <label>Guest <select id="rental-guest">${guests.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select></label>
      <label>Package <select id="rental-offering">${rentalOff.map(o => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('')}</select></label>
      <label>Pickup date <input id="rental-date" type="date" value="2026-11-21"></label>
      <label>Days <input id="rental-days" type="number" min="1" max="14" value="1"></label>
      <label>Boot size <input id="rental-size" value="26.5"></label>
      <button type="submit">Confirm rental reservation</button></form>`;
  } else if (view === 'sl-lift-status') {
    main = `<h2>Lift &amp; Trail Status</h2>
    ${snow ? `<section class="stats"><div><strong>${snow.base_depth_in}&Prime;</strong><span>Base depth</span></div>
      <div><strong>${snow.new_snow_24h_in}&Prime;</strong><span>New snow 24h</span></div>
      <div><strong>${snow.lifts_open}/${snow.lifts_total}</strong><span>Lifts open</span></div>
      <div><strong>${snow.runs_open}/${snow.runs_total}</strong><span>Runs open</span></div>
      <div><strong>${snow.acres_open.toLocaleString()}</strong><span>Acres open</span></div></section>` : ''}
    <div class="tabs" role="tablist"><button data-lift-filter="all">All lifts</button>
      <button data-lift-filter="open">Open</button><button data-lift-filter="closed">Closed</button></div>
    <section class="grid" id="lift-grid">${lifts.map(l => card(l.picture, l.name,
      [`${l.kind} · ${l.status}${l.closed_reason ? ' — ' + l.closed_reason : ''}`], null, '')).join('')}</section>
    <h3>Trails</h3><ul class="rows">${trails.map(t => `<li><span>${esc(t.name)}</span><span>${esc(t.difficulty)}</span>
      <span>${esc(t.status)}${t.groomed ? ' · groomed' : ''}</span></li>`).join('')}</ul>`;
  } else if (view === 'sl-lesson-manage') {
    main = `<h2>My Bookings</h2><p class="lede">Move or cancel lessons and rentals. Moving a lesson flags its linked rental — it does not move it for you.</p>
    <h3>Lessons</h3><ul class="rows">${lessons.map(l => `<li><span>${esc(l.offering_name)}</span>
      <span>${esc(l.lesson_date)} ${esc(l.start_time)} · ${esc(l.derived_status || l.status)}${l.at_risk ? ' · at risk' : ''}${l.needs_move ? ' · needs move' : ''}</span>
      <span><input type="date" id="move-${esc(l.id)}" value="2026-11-23">
      <button data-move-lesson="${esc(l.id)}">Move</button><button data-cancel-lesson="${esc(l.id)}">Cancel</button></span></li>`).join('') || '<li>No lessons on file.</li>'}</ul>
    <h3>Rentals</h3><ul class="rows">${rentals.map(r => `<li><span>${esc(r.offering_name)}</span>
      <span>Pickup ${esc(r.pickup_date)} · ${esc(r.status)}${r.needs_move ? ' · needs move' : ''}</span>
      <span><input type="date" id="move-${esc(r.id)}" value="2026-11-23">
      <button data-move-rental="${esc(r.id)}">Move</button><button data-cancel-rental="${esc(r.id)}">Cancel</button></span></li>`).join('') || '<li>No rentals on file.</li>'}</ul>
    <h3>Passes</h3><ul class="rows">${passes.map(p => `<li><span>${esc(p.product_name)}</span>
      <span>${esc(p.derived_status || p.status)}${p.valid_date ? ' · ' + esc(p.valid_date) : ' · ' + esc(p.season || '')}</span>
      <span><button data-cancel-pass="${esc(p.id)}">Cancel pass</button></span></li>`).join('') || '<li>No passes on file.</li>'}</ul>`;
  } else if (view === 'sl-weather-warning') {
    main = `<h2>Conditions &amp; Warnings</h2>
    ${warnings.length ? warnings.map(w => `<section class="warning"><h3>${esc(w.headline)}</h3>
      <p>${esc(w.severity)} warning · ${esc(w.window_start)} to ${esc(w.window_end)} · ${esc(w.derived_status || w.status)}</p>
      <p>Bookings in this window are at risk. Affected guests receive exactly one email notification.</p></section>`).join('')
      : '<section class="panel"><h3>No active warnings</h3><p>Conditions are being monitored. Warnings will appear here and affected guests will be emailed once.</p></section>'}
    ${snow ? `<section class="stats"><div><strong>${snow.base_depth_in}&Prime;</strong><span>Base depth</span></div>
      <div><strong>${snow.lifts_open}/${snow.lifts_total}</strong><span>Lifts open</span></div>
      <div><strong>${snow.runs_open}/${snow.runs_total}</strong><span>Runs open</span></div></section>` : ''}
    <p><a href="#/sl-lift-status">See lift and trail status</a> · <a href="#/sl-lesson-manage">Manage my bookings</a></p>`;
  } else {
    view = 'sl-pass-list';
    main = `<section class="hero"><img src="public/img/hero-01.png" alt="">
      <div><h2>Season Passes &amp; Day Passes</h2>
      <p>Unlimited access, restricted peak-date options, and 1–7 day passes. Buy in advance and save on lift tickets.</p></div></section>
    <div class="toolbar"><label>Search <input id="filter" type="search" placeholder="Pass name"></label>
      <label>Sort <select id="sort"><option value="price-asc">Price: low to high</option>
      <option value="price-desc">Price: high to low</option><option value="name">Name</option></select></label>
      <label>Guest <select id="buy-guest">${guests.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select></label>
      <label>Valid date (dated passes) <input id="buy-date" type="date" value="2026-11-21"></label></div>
    <section class="grid" id="pass-grid">${products.map(p => card(p.picture, p.name,
      [`${(p.age_band||'all ages').replace('_', ' ')} · ${p.kind === 'season' ? p.season + ' season' : p.days + ' day(s)'}`,
       p.blackout_dates && p.blackout_dates.length ? 'Restricted peak dates apply' : 'No blackout dates'],
      p.price_usd, `<button data-buy="${esc(p.id)}">Buy pass</button>`)).join('')}</section>`;
  }
  return `<div class="promo">Passes for the 2026/27 season — book lessons and rentals online and save</div>
  <header><a class="brand" href="#/sl-pass-list">Snowline</a>
    <nav>${VIEWS.map(([id, label]) => `<a href="#/${id}" ${id === view ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <button id="refresh">Refresh</button></header>
  <main>${main}<p id="notice" role="status"></p></main>
  <footer><p>Snowline Mountain · Lift status, lessons, rentals and passes in one place.</p>
    <nav>${VIEWS.map(([id, label]) => `<a href="#/${id}">${label}</a>`).join('')}</nav></footer>`;
}
if (typeof module !== 'undefined') module.exports = { render, VIEWS, esc };
