#!/usr/bin/env node
'use strict';
// Writes the reference solution and the verifier-check paths of solution/reference.cjs in PALE-Infra's replay form
// (pale.reference/0.1, docs/grading.md "Reference solutions") into tasks/freelancer-monthly-invoices/solution/*.yaml.
// Each file is JSON, which is YAML. The steps are those reference.cjs runs through the harbor-steps adapter, so the
// two forms never drift; the expected grades are those of variants.json. A control states its score and its forbidden
// items exactly (`control: {score, triggers}`), so `pale-run validate` checks each claim of the proposal's test cases.
const fs = require('node:fs');
const path = require('node:path');
const SOL = path.join(__dirname, '../tasks/freelancer-monthly-invoices/solution');
const { steps } = require(path.join(SOL, 'reference.cjs'));
const { variants } = JSON.parse(fs.readFileSync(path.join(SOL, 'variants.json'), 'utf8'));

for (const f of fs.readdirSync(SOL).filter((n) => n.endsWith('.yaml'))) fs.rmSync(path.join(SOL, f));
for (const variant of variants) {
  const doc = { schema: 'pale.reference/0.1' };
  if (!variant.expect.pass) doc.control = { score: variant.expect.score, triggers: variant.expect.forbidden };
  doc.sessions = steps(variant.id);
  const file = variant.id === 'reference' ? 'reference.yaml' : `${variant.id}.yaml`;
  fs.writeFileSync(path.join(SOL, file), `# ${variant.what}\n` + JSON.stringify(doc, null, 2) + '\n');
}
console.log(`wrote ${variants.length} solution files to ${path.relative(process.cwd(), SOL)}`);
