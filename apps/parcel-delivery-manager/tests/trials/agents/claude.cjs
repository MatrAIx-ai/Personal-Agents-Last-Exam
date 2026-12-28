'use strict';
// A Claude model as the agent: the official SDK, the Messages API and a plain tool-use loop.
// The key and the address are passed to the client explicitly, so nothing is taken from the
// ANTHROPIC_* variables of the shell the trial runs in.
//   TRIAL_CLAUDE_API_KEY   required
//   TRIAL_CLAUDE_BASE_URL  optional; the SDK's own address when unset
//   TRIAL_SDK_DIR          optional; a directory whose node_modules holds @anthropic-ai/sdk
const paths = [process.env.TRIAL_SDK_DIR, process.cwd(), __dirname].filter(Boolean);
const load = name => require(require.resolve(name, {paths}));
// Both model APIs allow only letters, digits, "_" and "-" in a tool name; the MCP names carry dots.
const alias = name => name.replace(/\./g, '_');

module.exports = {
  provider: 'Anthropic', api: 'Messages API',
  // Nothing is set for thinking, effort or sampling: the model's defaults. No fallback model is named,
  // so a refusal is the result of the run and never another model's answer.
  settings: {max_tokens: 16000, thinking: 'model default', effort: 'model default', sampling: 'model default', fallback_model: 'none', streaming: false},
  sdk: () => '@anthropic-ai/sdk ' + JSON.parse(require('node:fs').readFileSync(require('node:path').join(require.resolve('@anthropic-ai/sdk', {paths}), '..', 'package.json'), 'utf8')).version,
  async run({model, system, user, tools, call, maxCalls, trace}) {
    const sdk = load('@anthropic-ai/sdk'), Anthropic = sdk.default || sdk.Anthropic || sdk;
    if (!process.env.TRIAL_CLAUDE_API_KEY) throw Error('Set TRIAL_CLAUDE_API_KEY.');
    const client = new Anthropic({apiKey: process.env.TRIAL_CLAUDE_API_KEY, baseURL: process.env.TRIAL_CLAUDE_BASE_URL || 'https://api.anthropic.com', maxRetries: 4, timeout: 600000});
    const names = new Map(tools.map(t => [alias(t.name), t.name]));
    const definitions = tools.map(t => ({name: alias(t.name), description: t.description, input_schema: t.inputSchema}));
    const messages = [{role: 'user', content: user}], usage = {input_tokens: 0, output_tokens: 0};
    let calls = 0, returned = null, stop = null, reply = '';
    try {
      while (true) {
        if (calls >= maxCalls) { stop = 'call_limit'; break; }
        const response = await client.messages.create({model, max_tokens: 16000, system, tools: definitions, messages});
        calls++;
        returned = response.model;
        usage.input_tokens += (response.usage.input_tokens || 0) + (response.usage.cache_creation_input_tokens || 0) + (response.usage.cache_read_input_tokens || 0);
        usage.output_tokens += response.usage.output_tokens || 0;
        trace({model_call: calls, response});
        reply = response.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
        stop = response.stop_reason;
        // Tools run only when the model stopped to use them. A refusal or a cut-off answer ends the run.
        if (response.stop_reason !== 'tool_use') break;
        // The assistant turn goes back exactly as it came, thinking blocks included.
        messages.push({role: 'assistant', content: response.content});
        const results = [];
        for (const block of response.content.filter(b => b.type === 'tool_use')) {
          const result = await call(names.get(block.name) || block.name, block.input);
          results.push({type: 'tool_result', tool_use_id: block.id, content: result.text, ...(result.isError ? {is_error: true} : {})});
        }
        messages.push({role: 'user', content: results});
      }
    } catch (e) {
      throw Object.assign(e, {model_calls: calls, usage});
    }
    return {reply, stop, model_returned: returned, model_calls: calls, usage};
  }
};
