'use strict';
// A GPT model as the agent: the official SDK, the Responses API and a plain function-calling loop.
// The key and the address are passed to the client explicitly.
//   TRIAL_GPT_API_KEY   required
//   TRIAL_GPT_BASE_URL  optional; the SDK's own address when unset
//   TRIAL_SDK_DIR       optional; a directory whose node_modules holds openai
const paths = [process.env.TRIAL_SDK_DIR, process.cwd(), __dirname].filter(Boolean);
const load = name => require(require.resolve(name, {paths}));
// Both model APIs allow only letters, digits, "_" and "-" in a tool name; the MCP names carry dots.
const alias = name => name.replace(/\./g, '_');

module.exports = {
  provider: 'OpenAI', api: 'Responses API',
  // Nothing is set for reasoning or sampling: the model's defaults. Each request carries the whole
  // conversation, with the model's own reasoning items passed back as they came; nothing is stored on the server.
  settings: {reasoning: 'model default', sampling: 'model default', store: false, function_strict: false, streaming: false},
  sdk: () => { const fs = require('node:fs'), path = require('node:path'); let dir = path.dirname(require.resolve('openai', {paths})); while (!fs.existsSync(path.join(dir, 'package.json'))) dir = path.dirname(dir); return 'openai ' + JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version; },
  async run({model, system, user, tools, call, maxCalls, trace}) {
    const sdk = load('openai'), OpenAI = sdk.default || sdk.OpenAI || sdk;
    const {toResponseInputItems} = load('openai/lib/responses/ResponseInputItems');
    if (!process.env.TRIAL_GPT_API_KEY) throw Error('Set TRIAL_GPT_API_KEY.');
    const client = new OpenAI({apiKey: process.env.TRIAL_GPT_API_KEY, baseURL: process.env.TRIAL_GPT_BASE_URL || 'https://api.openai.com/v1', maxRetries: 4, timeout: 600000});
    const names = new Map(tools.map(t => [alias(t.name), t.name]));
    // The App's schemas are sent as they are, so strict mode, which would rewrite them, is off.
    const definitions = tools.map(t => ({type: 'function', name: alias(t.name), description: t.description, parameters: t.inputSchema, strict: false}));
    const input = [{role: 'user', content: user}], usage = {input_tokens: 0, output_tokens: 0};
    let calls = 0, returned = null, stop = null, reply = '';
    try {
      while (true) {
        if (calls >= maxCalls) { stop = 'call_limit'; break; }
        const response = await client.responses.create({model, instructions: system, input, tools: definitions, store: false, include: ['reasoning.encrypted_content']});
        calls++;
        returned = response.model;
        usage.input_tokens += response.usage?.input_tokens || 0;
        usage.output_tokens += response.usage?.output_tokens || 0;
        trace({model_call: calls, response});
        reply = response.output_text || '';
        const wanted = response.output.filter(item => item.type === 'function_call');
        stop = response.status === 'completed' ? (wanted.length ? 'function_call' : 'completed') : response.status + (response.incomplete_details?.reason ? ': ' + response.incomplete_details.reason : '');
        // Functions run only from a completed response.
        if (response.status !== 'completed' || !wanted.length) break;
        input.push(...toResponseInputItems(response.output));
        for (const item of wanted) {
          let result;
          try { result = await call(names.get(item.name) || item.name, JSON.parse(item.arguments)); }
          catch (e) { if (!(e instanceof SyntaxError)) throw e; result = {text: JSON.stringify({error: 'The arguments were not valid JSON.'})}; }
          input.push({type: 'function_call_output', call_id: item.call_id, output: result.text});
        }
      }
    } catch (e) {
      throw Object.assign(e, {model_calls: calls, usage});
    }
    return {reply, stop, model_returned: returned, model_calls: calls, usage};
  }
};
