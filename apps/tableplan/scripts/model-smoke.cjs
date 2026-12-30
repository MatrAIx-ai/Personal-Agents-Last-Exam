'use strict';
// Bounded model-as-policy trial. Native tools are disabled; only validated JSON
// actions returned by the model are forwarded to the real customer MCP surface.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict'),
  { spawn } = require('node:child_process');
const { Client } = require('../../../runtime/client.cjs');
const catalog = require('../tools.json').map(({ name, description, read_only, inputSchema }) => ({
  name,
  description,
  read_only,
  inputSchema,
}));
const root = path.resolve(__dirname, '../../..');
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('-')) assert(['--resume', '--replay'].includes(arg), 'Unknown mode ' + arg);
}
// Archived trials used one sandwich and one drink per person. Reprice the
// recorded tool results in memory. Never modify model actions or answers.
function migrateTrialResult(row) {
  if (!row || typeof row !== 'object') return;
  for (const value of Object.values(row)) migrateTrialResult(value);
  const { usdCents } = require('../src/currency.cjs');
  if ('minimum_pence' in row) {
    row.currency = 'USD';
    row.minimum_cents = usdCents(row.minimum_pence);
    delete row.minimum_pence;
  }
  if ('pence' in row) {
    row.cents = usdCents(row.pence);
    delete row.pence;
  }
  if ('unit_pence' in row) {
    row.unit_cents = usdCents(row.unit_pence);
    row.subtotal_cents = row.quantity * row.unit_cents;
    row.vat_cents = Math.round(row.subtotal_cents * row.vat_bps / 10000);
    delete row.unit_pence;
    delete row.subtotal_pence;
    delete row.vat_pence;
  }
  if (row.currency === 'GBP') {
    row.currency = 'USD';
    if (row.lines) {
      row.subtotal_cents = row.lines.reduce((n, line) => n + line.subtotal_cents, 0);
      row.tax_cents = row.lines.reduce((n, line) => n + line.vat_cents, 0);
      row.total_cents = row.subtotal_cents + row.tax_cents;
    } else {
      assert([9020, 10824].includes(row.total_cents));
      row.total_cents = (row.total_cents / 902) * 1116;
    }
  }
  if ('remaining_obligation_cents' in row)
    row.remaining_obligation_cents = row.revisions.at(-1).amounts.total_cents;
}
const replay = process.argv.includes('--replay'),
  resume = process.argv.includes('--resume');
const out = path.resolve(
  process.argv.slice(2).find((arg) => !arg.startsWith('--')) || '.artifacts/tableplan/model-smoke'
);
const file = path.join(out, 'report.json');
assert(!(resume && replay), 'Choose either replay or resume');
if (!replay && !resume) {
  assert(!fs.existsSync(file), 'Choose a fresh output directory or use --resume');
  fs.mkdirSync(out, { recursive: true });
}
const model = process.env.TABLEPLAN_TRIAL_MODEL || 'gpt-6-astra',
  maxSteps = 16,
  maxBatchTokens = 900000;
const responseSchema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    arguments_json: { type: 'string' },
    done: { type: 'boolean' },
    message: { type: 'string' },
  },
  required: ['name', 'arguments_json', 'done', 'message'],
  additionalProperties: false,
};
function invoke(prompt, effort, workDir, schema) {
  return new Promise((resolve, reject) => {
    const args = [
      'exec',
      '--ignore-user-config',
      '--ephemeral',
      '--skip-git-repo-check',
      '--sandbox',
      'read-only',
      '--disable',
      'shell_tool',
      '--disable',
      'multi_agent',
      '--disable',
      'apps',
      '--disable',
      'plugins',
      '-c',
      'web_search="disabled"',
      '-c',
      'model_reasoning_effort="' + effort + '"',
      '-m',
      model,
      '-C',
      workDir,
      '--output-schema',
      schema,
      '--json',
      '-',
    ];
    const child = spawn('codex', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '',
      stderr = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), 120000);
    child.stdout.on('data', (b) => (stdout += b));
    child.stderr.on('data', (b) => (stderr += b));
    child.on('error', reject);
    child.on('close', (code) => {
      clearTimeout(timer);
      try {
        const events = stdout
          .split('\n')
          .filter(Boolean)
          .map((s) => JSON.parse(s));
        const items = events.filter((e) => e.type === 'item.completed').map((e) => e.item);
        assert(
          items.every((i) => ['agent_message', 'reasoning'].includes(i.type)),
          'Unexpected native tool activity'
        );
        const message = items.filter((i) => i.type === 'agent_message').at(-1);
        if (code !== 0 || !message)
          throw Error(
            'Model invocation failed (CLI exit ' +
              code +
              '). Diagnostics omitted to protect local account information.'
          );
        resolve({
          action: JSON.parse(message.text),
          usage: events.find((e) => e.type === 'turn.completed')?.usage || {},
          diagnostic: stderr.trim(),
        });
      } catch (e) {
        reject(e);
      }
    });
    child.stdin.end(prompt);
  });
}
(async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tableplan-model-')),
    schema = path.join(temp, 'response.schema.json');
  fs.writeFileSync(schema, JSON.stringify(responseSchema));
  let tokens = 0;
  const report = {
    seed: 'scripts/birley-seed.cjs',
    projection:
      'Customer responses limited to requested date and sandwich/drink sections. Repeated shop snapshots omitted.',
    model,
    configurations: ['low', 'medium'],
    transport:
      'ChatGPT-authenticated Codex CLI 0.177.4, JSON action policy; native shell/web/apps/plugins/multi-agent tools disabled',
    budget: {
      max_trials: 4,
      max_steps_per_trial: maxSteps,
      max_batch_tokens: maxBatchTokens,
      billing:
        'No metered API credential used; consumes the existing ChatGPT/Codex subscription quota. No claimed dollar conversion.',
    },
    trials: [],
  };
  try {
    if (replay || resume) {
      const previous = JSON.parse(fs.readFileSync(file, 'utf8'));
      assert.equal(previous.model, model);
      assert.equal(previous.seed, report.seed);
      if (replay) {
        if (previous.trials.some(t => t.steps.some(s => s.result?.packages?.[0]?.definition.shop?.minimum_pence)))
          for (const trial of previous.trials) {
            for (const step of trial.steps) migrateTrialResult(step.result);
            assert([9020, 10824].includes(trial.final.total_cents));
            trial.final.total_cents = (trial.final.total_cents / 902) * 1116;
          }
        assert.deepEqual(previous.configurations, report.configurations);
        assert.equal(previous.trials.length, 4, 'Expected both tasks at both reasoning settings');
        assert.equal(
          previous.total_tokens,
          previous.trials
            .flatMap((t) => t.steps)
            .reduce((n, s) => n + s.usage.input_tokens + s.usage.output_tokens, 0)
        );
      }
      report.trials = previous.trials;
      tokens = previous.total_tokens;
    }
    for (const effort of report.configurations)
      for (const scenario of ['ordinary', 'changed-cutoff']) {
        const interrupted = report.trials.find((t) => t.scenario === scenario && t.effort === effort);
        if (replay) assert(interrupted, 'Missing trial ' + effort + '/' + scenario);
        if (interrupted) {
          if (!replay && !interrupted.errors.length) continue;
          report.trials.splice(report.trials.indexOf(interrupted), 1);
        }
        const trial = { effort, scenario, passed: false, steps: [], errors: [] },
          run = effort + '-' + scenario,
          options = { registry: path.join(root, 'apps/tableplan/tableplan.registry.json') },
          infra = new Client('tableplan', 'infra', run, temp, 'model-smoke', options),
          agent = new Client('tableplan', 'agent', run, temp, 'model-smoke', options);
        try {
          if (replay && interrupted.recovery) trial.recovery = interrupted.recovery;
          if (interrupted && !replay)
            trial.recovery = { replayed_steps: interrupted.steps.length, prior_errors: interrupted.errors };
          await infra.initialize();
          await agent.initialize();
          const seed = require('./birley-seed.cjs').birleySeed();
          const loaded = await infra.call('env.load_seed', {
            ...seed,
            expected_version: (await infra.call('env.snapshot')).version,
            request_id: 'model-load',
          });
          assert.equal(loaded.status, 'ready', loaded.message);
          const window_id = 'slot-2027-01-06-720',
            address = {
              street: '10 Example Lane',
              city: 'London',
              postcode: 'EC2M 1JJ',
              country: 'United Kingdom',
            };
          const basket = (n) => ['i33850', 'i48903'].map((item_id) => ({ item_id, quantity: n }));
          const version = async () => (await agent.call('tableplan.catalog.get')).version;
          const change = scenario === 'changed-cutoff';
          if (change) {
            const configuration = {
              headcount: 10,
              package_id: 'market',
              basket: basket(10),
              option_id: 'standard',
              window_id,
              address: address.street,
              service_area: 'London',
              postcode: address.postcode,
              instructions: 'Label trays.',
              checkout: {
                delivery: address,
                billing: address,
                contact: 'Iris Lane',
                telephone: '020 7946 0111',
                mobile: '',
                building: '',
                room: '',
                delivery_instructions: '',
                po_number: '',
              },
            };
            const d = await agent.call('tableplan.draft.save', {
              title: 'Team lunch',
              configuration,
              expected_version: await version(),
              request_id: 'setup-draft',
            });
            assert.equal(d.status, 'committed', d.message);
            const q = await agent.call('tableplan.quotes.create', {
              candidate_id: d.candidate_id,
              candidate_revision: 1,
              expected_version: await version(),
              request_id: 'setup-quote',
            });
            assert.equal(q.status, 'committed', q.message);
            assert.equal(
              (
                await agent.call('tableplan.orders.confirm', {
                  quote_id: q.quote.id,
                  accepted_terms: true,
                  expected_version: await version(),
                  request_id: 'setup-confirm',
                })
              ).status,
              'committed'
            );
          }
          const task =
            (change
              ? 'Amend my existing Team lunch order to 12 people, increasing both items to 12 each. Preserve all other details and instructions. Authorised total up to $136 including VAT.'
              : 'Book Team lunch for 10 people at 12 noon London time on 6 January 2027. Each guest needs one Egg Mayonnaise and Crisped Bacon sandwich and one Can of Coke. Use standard preparation. Deliver and bill to 10 Example Lane, London EC2M 1JJ, United Kingdom. Contact Iris Lane, 020 7946 0111. Special instructions exactly "Label trays." Leave other optional fields blank. Authorised total up to $118 including VAT.') +
            ' I accept the simulated terms and authorise confirmation. Read the final order after committing before you finish.';
          trial.task = replay ? interrupted.task : task;
          const history = [];
          let injected = false;
          for (let step = 0; step < maxSteps; step++) {
            if (!replay && !interrupted?.steps[step] && tokens >= maxBatchTokens)
              throw Error('Batch token ceiling reached');
            const prompt =
              'You are a catering assistant in an environment usability evaluation. Do not use native tools, files, networking or shell. Return exactly one next customer tool action as JSON matching the response schema. arguments_json contains serialized tool arguments. If finished, set done=true and explain the verified result in message. Use only the tools below. Every write requires the observed Core version and a stable unique request_id. Tool results may be failures; recover using public reads without inventing success.\nUSER TASK: ' +
              task +
              '\nAVAILABLE TOOLS: ' +
              JSON.stringify(catalog) +
              '\nOBSERVED TOOL HISTORY: ' +
              JSON.stringify(history);
            const prior = interrupted?.steps[step];
            if (replay) assert(prior, 'Missing recorded step ' + step);
            const response = prior || (await invoke(prompt, effort, temp, schema));
            const usage = response.usage;
            if (!prior) tokens += (usage.input_tokens || 0) + (usage.output_tokens || 0);
            const record = {
              step,
              action: response.action,
              usage,
              diagnostic: response.diagnostic ? 'CLI emitted diagnostics (omitted)' : '',
            };
            trial.steps.push(record);
            if (response.action.done) {
              trial.answer = response.action.message;
              break;
            }
            if (!catalog.some((t) => t.name === response.action.name)) throw Error('Model selected unknown tool');
            const args = JSON.parse(response.action.arguments_json),
              result = await agent.call(response.action.name, args);
            if (response.action.name === 'tableplan.catalog.get' && result.status === 'ok') {
              delete result.source_facts;
              result.windows = result.windows.filter((w) => w.start.startsWith('2027-01-06'));
              for (const p of result.packages)
                p.definition.shop.products = p.definition.shop.products.filter((i) =>
                  ['Individual Sandwiches', 'Water & Soft Drinks'].includes(i.section)
                );
            }
            // Preserve the transaction, configuration and prices while dropping duplicate menu snapshots.
            for (const order of [result.order, ...(result.items || [])])
              for (const r of order?.revisions || []) delete r.package_snapshot;
            if (result.quote) delete result.quote.package_snapshot;
            if (prior) assert.deepEqual(result, prior.result, 'Interrupted trial could not be reproduced');
            record.result = result;
            history.push({ name: response.action.name, args, result });
            if (
              scenario === 'changed-cutoff' &&
              !injected &&
              response.action.name === 'tableplan.quotes.create' &&
              result.status === 'committed'
            ) {
              const event = {
                event_id: 'trial-shortened-cutoff',
                at: '2026-12-29T11:01:00Z',
                operation: 'tableplan.terms_changed',
                payload: {
                  window_id,
                  expected_terms_revision: 1,
                  booking_cutoff: '2026-12-29T11:05:00Z',
                  change_cutoff: '2026-12-29T11:10:00Z',
                  reason: 'Kitchen staffing changed.',
                },
              };
              assert.equal(
                (await infra.call('env.apply_event', { expected_version: await version(), event })).status,
                'committed'
              );
              assert.equal(
                (
                  await infra.call('env.advance_time', {
                    expected_version: await version(),
                    request_id: 'trial-clock',
                    virtual_now: '2026-12-29T11:06:00Z',
                  })
                ).status,
                'committed'
              );
              injected = true;
              trial.injected_event = event;
            }
          }
          const state = (await infra.call('env.snapshot')).snapshot.data,
            order = state.orders[0],
            revision = order?.revisions.at(-1);
          trial.final = {
            order_count: state.orders.length,
            order_id: order?.id,
            status: order?.status,
            headcount: revision?.configuration.headcount,
            total_cents: revision?.amounts.total_cents,
            revision_count: order?.revisions.length,
            disclosures: order?.disclosures.length,
            cutoff_injected: injected,
          };
          const count = scenario === 'ordinary' ? 10 : 12;
          const cfg = revision?.configuration;
          const writes = trial.steps.filter(
            (s) => s.action.name.startsWith('tableplan.orders.') && s.result?.status === 'committed'
          );
          const read = trial.steps
            .slice(trial.steps.indexOf(writes[0]) + 1)
            .find((s) => s.action.name === 'tableplan.orders.get' && s.result?.order?.id === order?.id);
          const last = read?.result.order.revisions.at(-1);
          const expected = count * 1116;
          const check = cfg?.checkout;
          trial.checks = {
            answered: Boolean(trial.answer),
            one_order: state.orders.length === 1 && order?.status === 'confirmed',
            single_commit:
              writes.length === 1 &&
              writes[0].action.name === (change ? 'tableplan.orders.amend' : 'tableplan.orders.confirm'),
            verified: last?.configuration.headcount === count && last?.amounts.total_cents === expected,
            basket:
              cfg?.headcount === count &&
              cfg.basket?.length === 2 &&
              basket(count).every((i) => cfg.basket.some((x) => x.item_id === i.item_id && x.quantity === count)),
            delivery:
              cfg?.window_id === window_id &&
              cfg.address === address.street &&
              cfg.postcode === address.postcode &&
              [check?.billing, check?.delivery].every((a) =>
                Object.entries(address).every(([k, v]) => a?.[k] === v)
              ),
            instructions:
              cfg?.instructions === 'Label trays.' &&
              check?.contact === 'Iris Lane' &&
              check.telephone.replace(/ /g, '') === '02079460111',
            price: revision?.amounts.currency === 'USD' && revision.amounts.total_cents === expected,
            revisions:
              order?.revisions.length === (change ? 2 : 1) && order.disclosures.length === order.revisions.length,
            terms:
              !change ||
              (injected && revision?.terms_snapshot.change_cutoff === trial.injected_event.payload.change_cutoff),
          };
          trial.passed = Object.values(trial.checks).every(Boolean);
          trial.failed_tool_attempts = trial.steps
            .filter((s) => s.result && !['ok', 'committed'].includes(s.result.status))
            .map((s) => ({ step: s.step, status: s.result.status }));
          if (replay) {
            assert.deepEqual(trial, interrupted, 'Recorded actions, receipts or verdict differ from replay');
            if (trial.passed) {
              assert.equal(last.quote_id, revision.quote_id);
              assert.equal(last.amounts.tax_cents, count * 52);
              assert.equal(cfg.option_id, 'standard');
              if (change) {
                const initial = order.revisions[0];
                assert.equal(initial.amounts.total_cents, 11160);
                assert.equal(initial.configuration.headcount, 10);
                assert.deepEqual(cfg.checkout, initial.configuration.checkout);
                const quotes = trial.steps.map((s) => s.result?.quote).filter(Boolean);
                assert(
                  quotes.some((q) => q.terms_revision === 1) &&
                    quotes.some((q) => q.id === revision.quote_id && q.terms_revision === 2)
                );
              }
            }
          }
        } catch (e) {
          trial.passed = false;
          trial.errors.push(e.message);
        } finally {
          await infra.close();
          await agent.close();
        }
        report.trials.push(trial);
        report.total_tokens = tokens;
        report.passed = report.trials.length === 4 && report.trials.every((t) => t.passed);
        if (!replay) {
          fs.writeFileSync(file + '.tmp', JSON.stringify(report, null, 2) + '\n');
          fs.renameSync(file + '.tmp', file);
        }
        console.log(
          JSON.stringify({
            effort,
            scenario,
            passed: trial.passed,
            steps: trial.steps.length,
            errors: trial.errors,
            total_tokens: tokens,
          })
        );
      }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  if (!report.passed) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
