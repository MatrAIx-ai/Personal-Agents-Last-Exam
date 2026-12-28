'use strict';
// Resolve examples independently of the GUI router. Reuse a loaded stay only
// when it has the actual records, permissions and terms the action requires.
const assert = require('node:assert/strict');
const {routes} = require('../contribution/gui.json');
const services = {arrival:'late_arrival', access:'step_free_access', breakfast:'breakfast'};

function example({route_id:id, path}, view) {
  if (path.includes(':photo')) return path.replace(':photo', 'exterior');
  if (path.includes(':request')) {
    const i = view.requests.findIndex(r => id === 'request' ||
      ['submitted','acknowledged','needs_clarification'].includes(r.status));
    return i < 0 ? null : path.replace(':request', i + 1);
  }
  if (path.includes(':commitment')) {
    const i = view.commitments.findIndex(c => c.status === 'active');
    return i < 0 ? null : path.replace(':commitment', i + 1);
  }
  const [category, action] = id.split('-');
  if (!services[category] || action === 'options') return path;
  const need = view.needs.find(n => {
    if (n.service !== services[category] || !n.is_current || !n.conditions || n.review_required) return false;
    const active = view.commitments.some(c => c.need_id === n.id && c.status === 'active');
    if (action === 'review') return !active;
    if (action === 'cancel' || action === 'change') return active;
    return true;
  });
  if (!need) return null;
  return path.replace(':person', view.people.findIndex(p => p.id === need.person_ids[0]) + 1);
}

async function readPage(page, hash) {
  await page.locator('body[data-route="' + hash.slice(1) + '"] .workspace[aria-busy=false]').waitFor();
  assert.equal(new URL(page.url()).hash, hash);
  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    const dialog = document.querySelector('dialog[open]');
    const scope = dialog || document.querySelector('main');
    const form = scope.querySelector('form');
    return {
      text:scope.innerText,
      title:document.title,
      view:document.body.dataset.view,
      error:document.querySelector('#status').dataset.code,
      overflow:document.documentElement.scrollWidth > innerWidth || Boolean(dialog && dialog.scrollWidth > dialog.clientWidth),
      form:form?.querySelector('h2').textContent,
      dialog:!!dialog
    };
  });
  assert.equal(result.error, undefined, hash + ' ' + result.error);
  assert.notEqual(result.view, 'missing', hash);
  assert.equal(result.overflow, false, hash + ' overflow at ' + page.viewportSize().width);
  assert.doesNotMatch(hash, /person-|hotel-request-|commitment-/);
  assert.doesNotMatch(result.text, /\b(?:person-|hotel-request-|commitment-)\w+/i);
  const operation = hash.split('/').pop();
  const heading = {review:'Review hotel request', change:'Review change request', cancel:'Review cancellation',
    remove:'Remove this preference', companion:'Change companion', withdraw:'Withdraw request'}[operation];
  if (heading) assert.equal(result.form, heading, hash);
  if (operation === 'edit') assert.match(result.form, /^Choose /, hash);
  if (hash.includes('/hotel/')) assert(result.dialog, hash);
  return result;
}

exports.declaredRoutes = report => {
  const pending = new Set(routes);
  report.route_matrix = [];
  return {
    async visit(page, host, scenario, view) {
      if (!pending.size) return;
      const original = page.viewportSize();
      for (const route of pending) {
        const hash = example(route, view);
        if (!hash) continue;
        const parent = hash === '#/stay' ? '#/hotel' : '#/stay';
        for (const viewport of [{width:1280,height:900}, {width:390,height:844}]) {
          await page.setViewportSize(viewport);
          await page.goto(host.url + '/' + parent);
          const previous = await readPage(page, parent);
          await page.goto(host.url + '/' + hash);
          const direct = await readPage(page, hash);
          await page.reload();
          assert.deepEqual(await readPage(page, hash), direct, 'Reload ' + hash);
          await page.goBack();
          assert.deepEqual(await readPage(page, parent), previous, 'Back from ' + hash);
          await page.goForward();
          assert.deepEqual(await readPage(page, hash), direct, 'Forward ' + hash);
          report.route_matrix.push({id:route.route_id, scenario, hash, viewport, title:direct.title,
            form:direct.form, direct:true, reload:true, back:true, forward:true, overflow:false});
        }
        pending.delete(route);
      }
      await page.setViewportSize(original);
    },
    finish() {
      assert.deepEqual([...pending].map(route => route.route_id), [], 'All declared routes must be exercised');
      assert.equal(report.route_matrix.length, 2 * routes.length);
    }
  };
};
