'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(app, rel), 'utf8');

test('pale.web pages declare the eight routes and call only declared tools', () => {
  const gui = JSON.parse(read('contribution/gui.json'));
  const web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  for (const ref of [web.page, web.controller, gui.renderer_ref]) assert.ok(fs.existsSync(path.join(app, ref)), ref);
  const routes = ['dashboard', 'course', 'assignments', 'quiz', 'discussions', 'announcements', 'calendar', 'grades'];
  assert.deepEqual(gui.routes.map(r => r.route_id), routes);
  assert.deepEqual(gui.routes.map(r => r.path), ['/', '/courses/{course_id}', '/courses/{course_id}/assignments', '/courses/{course_id}/quizzes',
    '/courses/{course_id}/discussion_topics', '/courses/{course_id}/announcements', '/calendar', '/courses/{course_id}/grades']);
  assert.ok(read(web.controller).includes("const PAGES=" + JSON.stringify(routes).replace(/"/g, "'") + ';'));
  const files = dir => fs.readdirSync(path.join(app, dir), {withFileTypes:true}).flatMap(d => d.isDirectory() ? files(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []);
  const source = files('gui/src').map(read).join('\n');
  assert.ok(!source.includes('/shared/'));
  for (const key of ['style', 'icon', 'root']) assert.ok(fs.existsSync(path.join(app, web[key])), key);
  assert.ok(web.spa === true && gui.routes.every(r => r.path.startsWith('/') && !r.path.includes('#')));
  const tools = new Set(JSON.parse(read('tools.json')).map(t => t.name));
  const used = new Set([...source.matchAll(/T\+'([a-z_.]+)'|take\('[a-z]+','([a-z_.]+)'/g)].map(m => 'classquatch.' + (m[1] || m[2])));
  assert.ok(used.size >= 29);
  assert.deepEqual([...used].filter(n => !tools.has(n)), []);
  assert.ok(!/env\./.test(source) && !/weeks 3/.test(source));
});
