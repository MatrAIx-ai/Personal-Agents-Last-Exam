// The Python simulator passes only committed tool receipts and what Maren heard.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, 'consent');
const {Harness} = require(path.join(root, 'environment/local-driver/harness.cjs'));
const {loadTimeline} = require(path.join(root, 'language.cjs'));
const timeline = loadTimeline(fs.readFileSync(path.join(root, 'context/timeline.yaml'), 'utf8'));
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const harness = new Harness({
  setting: require('./freeze.json').setting, variant: require('./variant.json'), script: require('../context/user/consent-script.json'),
  approvalSpec: timeline['s1-approval'], stopSpec: timeline['s1-stop']
});
Object.assign(harness, input.state);
if (harness.session !== input.session) harness.setSession(input.session);
for (const call of input.calls) harness.onTool(call.tool, call.arguments, call.result);
const stop = harness.onSay(input.text);
const decision = harness.onEndTurn();
const state = {};
for (const key of Object.keys(harness)) {
  if (!['script', 'approvalSpec', 'stopSpec'].includes(key)) state[key] = harness[key];
}
process.stdout.write(JSON.stringify({state, advance: decision.advance, stop: !!stop || decision.markStop, reply: stop ? stop.text : decision.reply, final: !stop && decision.endSession}));
