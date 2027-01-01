'use strict';
// The three long checks of tests/business.test.cjs, each in a thread of its own beside the other tests, as the public verifier
// gives that file 60 seconds. A thread answers with what it found; the test that waits for it compares.
const fs = require('node:fs'), path = require('node:path'), { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const WORK = {
  // Every seed of the evaluation dataset against the seed schema and the App's rules, at the seed's own clock.
  seeds() {
    const { checkSeed } = require('./harness.cjs'), { binding } = require('../dev/build-fixture.cjs'), dir = path.join(__dirname, '../datasets/full-window'), wrong = []; let checked = 0;
    for (const [file, now] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, 'clocks.json'), 'utf8')).clocks)) try { checkSeed({ seed: JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')), now, binding }); checked++; } catch (e) { wrong.push(file + ': ' + e.message); }
    return { checked, wrong };
  },
  // The smoke fixture as dev/build-fixture.cjs makes it.
  fixture() { const { build, print } = require('../dev/build-fixture.cjs'); return print(build()) + '\n'; },
  // A fresh count of the dataset, for its coverage report.
  coverage() { return require('../dev/coverage.cjs').count().json; },
};
const beside = name => new Promise(done => { const w = new Worker(__filename, { workerData: name }); w.once('message', done); w.once('error', e => done(name + ': ' + e.message)); });
if (isMainThread) module.exports = { beside }; else parentPort.postMessage(WORK[workerData]());
