'use strict';
// Visitwise GUI browser tests (Playwright + node:test). Run them from the repository root inside the Playwright image
// (evidence/runs/README.md has the exact docker command):
//
//   node --test --test-reporter=spec apps/visitwise/tests/browser/gui.test.cjs
//
// One PALE Web Host runs on 127.0.0.1 (port VISITWISE_TEST_PORT, default 8860; Mail's GUI on the next port, another seed on
// port + 3). The seed is the one gui/serve.cjs opens (seeds/default.json, else the first seed in the App's format, else
// fixtures/minimal.json); VISITWISE_SEED=minimal|NAME|FILE chooses. Each test starts from the loaded seed: Infra env.reset
// also puts the clock back. Records are picked by querying the App, never by a fixed id. Steps are real clicks, keystrokes and
// page loads in Chromium. A few steps are staged, and steps.md labels them: replies the test answers itself with page.route
// (each carries injected_by_test), a connection the test cuts, and requests no control can send, which the test sends through
// the page's own bridge module. A separate Agent MCP connection reads back each GUI write.
//
// The cases are in cases/: site (header, footer, directories, addresses, phone width), search (search, filters, places,
// profiles, other cities), booking, visits (reschedule, cancel, review, changes by the office), account (log in, insurance,
// family, settings, messages), walk, walk2 and walk3 (what an agent that had not built the App ran into), signed-in (the account menu, Well Guide, saved doctors, Settings, Share, Map and List) and whole (every control, accessibility, access, every seed). VISITWISE_CASES=site,search runs
// some of them. The tests write ordered screenshot sequences to apps/visitwise/evidence/sequences/<workflow>/ (NN-<step>.png
// and steps.md), or under VISITWISE_SEQUENCES_DIR.
const test = require('node:test');
const {setup, teardown} = require('./support/kit.cjs');

test.before(setup);
test.after(teardown);
for (const name of (process.env.VISITWISE_CASES || 'site,search,walk,walk2,walk3,booking,visits,account,signed-in,whole').split(',')) require('./cases/' + name.trim() + '.cjs');
