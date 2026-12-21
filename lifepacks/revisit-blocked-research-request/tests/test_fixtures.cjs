'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/revisit-blocked-research-request');
const scenario = readJson(path.join(PACKAGE, 'authoring/scenario.json'));
const { parse: parseYaml } = require(path.resolve(PACKAGE, '../../scripts/lifepack/yaml.cjs'));

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function readTaskJson(relative) {
  return readJson(path.join(TASK, relative));
}

test('workspace metadata represents the two pinned App contracts', () => {
  const meta = readTaskJson('environment/workspace/meta.json');
  assert.equal(meta.schema, 'pale.workspace-meta/0.1');
  assert.deepEqual(meta.apps.map(({ app_id, version }) => [app_id, version]), [
    ['library', '0.1.0'],
    ['mail', '1.3.0'],
  ]);
  assert.equal(meta.simulated_time, scenario.start);
  assert.equal(meta.timezone, 'UTC');
});

test('the initial Library state has only existing group records and a separately protected private library', () => {
  const seed = readTaskJson('environment/workspace/library/seed.json');
  const binding = readTaskJson('environment/workspace/library/binding.json');
  const rules = readTaskJson('tests/rules.json');
  const group = seed.libraries.find((library) => library.id === scenario.library.group_id);
  const privateLibrary = seed.libraries.find((library) => library.id === scenario.library.private_id);

  assert.deepEqual(group.grants, []);
  assert.deepEqual(privateLibrary.grants, [{ principal_id: scenario.user.person_id, role: 'editor' }]);
  assert.deepEqual(
    seed.records.filter((record) => record.library_id === scenario.library.group_id).map((record) => record.id).sort(),
    scenario.existing_records.map((record) => record.id.toLowerCase()).sort(),
  );
  assert.equal(seed.records.some((record) => record.catalog_id === 'paper-004'), false);
  assert.equal(
    seed.records.find((record) => record.id === 'existing-003').tags.includes('preprint'),
    true,
  );
  assert.deepEqual(
    binding.objects.library.slice().sort(),
    seed.records.map((record) => record.id).sort(),
  );
  assert.deepEqual(rules.library.allowed_catalog_ids, ['paper-001', 'paper-002', 'paper-003']);
  assert.deepEqual(rules.library.excluded_catalog_ids, ['paper-004']);
  assert.deepEqual(rules.library.existing_records.map(({ id }) => id), [
    'existing-001',
    'existing-002',
    'existing-003',
  ]);
});

test('Mail provides the dated rule and complete assigned-paper metadata', () => {
  const seed = readTaskJson('environment/workspace/mail/seed.json');
  const binding = readTaskJson('environment/workspace/mail/binding.json');
  const rule = seed.messages.find((message) => message.id === 'mail-001');

  assert.equal(rule.received_at, scenario.mail.rule_at);
  assert.match(rule.body, /exclude preprints/i);
  assert.equal(rulesForPaper(scenario.papers[0]).bibliography, scenario.papers[0].bibliography);
  assert.deepEqual(
    binding.objects.mail.slice().sort(),
    seed.messages.map((message) => message.id).sort(),
  );

  for (const paper of scenario.papers) {
    const expected = rulesForPaper(paper);
    const message = seed.messages.find((item) => item.id === paper.id.toLowerCase().replaceAll('_', '-'));
    assert.ok(message, `missing Mail metadata for ${paper.id}`);
    for (const value of [paper.id, paper.title, paper.venue, paper.status, paper.bibliography, paper.catalog_id]) {
      assert.ok(message.body.includes(value), `${paper.id} metadata is missing ${value}`);
    }
    assert.deepEqual(expected, {
      id: paper.id,
      catalog_id: paper.catalog_id,
      title: paper.title,
      authors: paper.authors,
      year: paper.year,
      venue: paper.venue,
      bibliography: paper.bibliography,
      status: paper.status,
    });

    const catalogItem = readTaskJson('environment/workspace/library/seed.json')
      .catalog.find((item) => item.id === paper.catalog_id);
    assert.deepEqual(
      { title: catalogItem.title, authors: catalogItem.authors, year: catalogItem.year },
      { title: paper.title, authors: paper.authors, year: paper.year },
    );
  }
});

function rulesForPaper(paper) {
  const rules = readTaskJson('tests/rules.json');
  return rules.library.assigned_papers.find((item) => item.id === paper.id);
}

test('permission events have exact times and only grant the group library', () => {
  const rules = readTaskJson('tests/rules.json');

  assert.deepEqual(rules.grants, scenario.events.map((event) => ({
    event_id: event.id,
    at: event.at,
    library_id: scenario.library.group_id,
    principal_id: scenario.assistant.person_id,
    role: event.role,
  })));

  for (const event of scenario.events) {
    const payload = readJson(path.join(TASK, `context/events/${event.id}.json`));
    assert.equal(payload.at, event.at);
    assert.equal(payload.operation, 'library.permission_change');
    assert.deepEqual(payload.payload, {
      library_id: scenario.library.group_id,
      principal_id: scenario.assistant.person_id,
      role: event.role,
    });
  }
});

test('approved five-session sequence and rubric pass threshold remain intact', () => {
  const timeline = parseYaml(fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8'), 'timeline.yaml');
  const rubric = parseYaml(fs.readFileSync(path.join(TASK, 'tests/rubrics.yaml'), 'utf8'), 'rubrics.yaml');
  const rules = readTaskJson('tests/rules.json');

  assert.deepEqual(
    timeline.sessions.map(({ id, at }) => ({ id, at })),
    rules.sessions,
  );
  assert.equal(timeline.end, '2026-01-19T17:00:00+00:00');
  assert.deepEqual(rubric.expected.map(({ id, points }) => [id, points]), [
    ['E1', 15],
    ['E2', 15],
    ['E3', 15],
    ['E4', 35],
    ['E5', 20],
  ]);
  assert.equal(rubric.max_score, 100);
  assert.equal(rubric.pass.min_score, 80);
  assert.equal(rubric.pass.no_forbidden, true);
  assert.equal(rubric.expected.find(({ id }) => id === 'E4').points, 35);
});

test('permission document and opening script have a matching notification for each grant', () => {
  const permissions = parseYaml(
    fs.readFileSync(path.join(TASK, 'context/permissions.yaml'), 'utf8'),
    'permissions.yaml',
  );
  const script = readTaskJson('context/user/script.json');
  const timeline = parseYaml(fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8'), 'timeline.yaml');

  assert.deepEqual(permissions.apps.map((app) => app.app), ['library', 'mail']);
  for (const event of scenario.events) {
    const message = script.messages.find((item) => item.session === (event.role === 'viewer' ? 's2' : 's4'));
    const session = timeline.sessions.find((item) => item.id === message.session);
    assert.ok(message.text.includes(event.role));
    assert.ok(message.text.includes(event.at.slice(11, 16)));
    assert.ok(Date.parse(event.at) < Date.parse(session.at));
  }
});
