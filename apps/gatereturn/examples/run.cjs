'use strict';

const {fixture} = require('../tests/harness.cjs');
const {workflow, replay} = require('./flows.cjs');

const {agent, infra} = fixture();
replay(workflow(agent, infra), 'headphones-shipping')
  .then(result => console.log(JSON.stringify(result, null, 2)))
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
