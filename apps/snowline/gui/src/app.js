'use strict';
// Pages and MCP tools share one run state/clock through the paleBridge.
// Without a bridge (standalone file preview) the bundled demo data is shown
// and writes are reported as unavailable rather than faked.
let state = null, version = null, requestSeq = 0;
async function callTool(name, args) {
  if (!window.paleBridge) throw new Error('Demo preview: connect the Web Host bridge to make changes.');
  const r = await window.paleBridge.call(name, args);
  const result = r.result || r;
  if (result.version) version = result.version;
  return result;
}
async function load() {
  const lists = [['products', 'snowline.pass_products.list'], ['lessonOfferings', 'snowline.lesson_offerings.list'],
    ['rentalOfferings', 'snowline.rental_offerings.list'], ['lifts', 'snowline.lifts.list'],
    ['trails', 'snowline.trails.list'], ['snowReports', 'snowline.snow_reports.list'],
    ['guests', 'snowline.guests.list'], ['passes', 'snowline.passes.list'],
    ['lessons', 'snowline.lessons.list'], ['rentals', 'snowline.rentals.list'], ['warnings', 'snowline.warnings.list']];
  state = {};
  for (const [key, tool] of lists) state[key] = (await callTool(tool, { limit: 200 })).items || [];
  state.passes = state.passes.filter(p => p.guest_id === 'guest-001');
  state.lessons = state.lessons.filter(l => l.guest_id === 'guest-001' && l.status === 'booked');
  state.rentals = state.rentals.filter(r => r.guest_id === 'guest-001' && r.status === 'reserved');
}
function notice(text) { const n = document.getElementById('notice'); if (n) n.textContent = text; }
async function write(tool, args, done) {
  try {
    await callTool(tool, { ...args, expected_version: version, request_id: 'gui-' + (++requestSeq) + '-' + Date.now() });
    await load(); draw(); notice(done);
  } catch (e) { notice('Not completed: ' + (e.message || e)); }
}
function draw() {
  const view = location.hash.replace('#/', '') || 'sl-pass-list';
  document.getElementById('app').innerHTML = render(view, state || {});
  document.getElementById('refresh').onclick = async () => { try { await load(); } catch { /* keep demo */ } draw(); };
  const filter = document.getElementById('filter');
  if (filter) filter.oninput = e => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('#pass-grid .card').forEach(a =>
      a.style.display = a.textContent.toLowerCase().includes(q) ? '' : 'none');
  };
  const sort = document.getElementById('sort');
  if (sort) sort.onchange = () => {
    const grid = document.getElementById('pass-grid');
    const cards = [...grid.children];
    const price = el => Number(el.querySelector('.price').textContent.replace(/[^0-9.]/g, ''));
    cards.sort((a, b) => sort.value === 'name' ? a.textContent.localeCompare(b.textContent)
      : sort.value === 'price-desc' ? price(b) - price(a) : price(a) - price(b));
    cards.forEach(c => grid.appendChild(c));
  };
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () =>
    write('snowline.passes.purchase', { guest_id: document.getElementById('buy-guest').value,
      product_id: b.dataset.buy, valid_date: document.getElementById('buy-date').value }, 'Pass purchased.'));
  document.querySelectorAll('[data-book-offering]').forEach(b => b.onclick = () => {
    document.getElementById('lesson-offering').value = b.dataset.bookOffering;
    document.getElementById('lesson-form').scrollIntoView();
  });
  document.querySelectorAll('[data-rent-offering]').forEach(b => b.onclick = () => {
    document.getElementById('rental-offering').value = b.dataset.rentOffering;
    document.getElementById('rental-form').scrollIntoView();
  });
  document.querySelectorAll('[data-lift-filter]').forEach(b => b.onclick = () => {
    document.querySelectorAll('#lift-grid .card').forEach(a =>
      a.style.display = b.dataset.liftFilter === 'all' || a.textContent.includes('· ' + b.dataset.liftFilter) ? '' : 'none');
  });
  const lessonForm = document.getElementById('lesson-form');
  if (lessonForm) lessonForm.onsubmit = e => { e.preventDefault();
    write('snowline.lessons.book', { guest_id: document.getElementById('lesson-guest').value,
      offering_id: document.getElementById('lesson-offering').value, lesson_date: document.getElementById('lesson-date').value,
      start_time: document.getElementById('lesson-time').value, lift_id: document.getElementById('lesson-lift').value,
      instructor_id: 'instructor-001' }, 'Lesson booked.'); };
  const rentalForm = document.getElementById('rental-form');
  if (rentalForm) rentalForm.onsubmit = e => { e.preventDefault();
    write('snowline.rentals.reserve', { guest_id: document.getElementById('rental-guest').value,
      offering_id: document.getElementById('rental-offering').value, pickup_date: document.getElementById('rental-date').value,
      days: Number(document.getElementById('rental-days').value), size: document.getElementById('rental-size').value },
      'Rental reserved.'); };
  document.querySelectorAll('[data-move-lesson]').forEach(b => b.onclick = () =>
    write('snowline.lessons.move', { lesson_id: b.dataset.moveLesson,
      new_lesson_date: document.getElementById('move-' + b.dataset.moveLesson).value }, 'Lesson moved; linked rental flagged.'));
  document.querySelectorAll('[data-cancel-lesson]').forEach(b => b.onclick = () =>
    write('snowline.lessons.cancel', { lesson_id: b.dataset.cancelLesson }, 'Lesson cancelled.'));
  document.querySelectorAll('[data-move-rental]').forEach(b => b.onclick = () =>
    write('snowline.rentals.move', { rental_id: b.dataset.moveRental,
      new_pickup_date: document.getElementById('move-' + b.dataset.moveRental).value }, 'Rental moved.'));
  document.querySelectorAll('[data-cancel-rental]').forEach(b => b.onclick = () =>
    write('snowline.rentals.cancel', { rental_id: b.dataset.cancelRental }, 'Rental cancelled.'));
  document.querySelectorAll('[data-cancel-pass]').forEach(b => b.onclick = () =>
    write('snowline.passes.cancel', { pass_id: b.dataset.cancelPass }, 'Pass cancelled.'));
}
addEventListener('hashchange', draw);
(async () => {
  try { await load(); } catch { state = window.SNOWLINE_DEMO || {}; }
  draw();
  if (!window.paleBridge) notice('Demo preview data — connect the Web Host bridge for live state.');
})();
