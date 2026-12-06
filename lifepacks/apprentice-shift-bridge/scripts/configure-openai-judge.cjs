'use strict';
// Generate a verifier-only lock without calling the model or reading credentials.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const [output,model,revision,effort,tokens,timeout]=process.argv.slice(2);
assert.equal(process.argv.length,8,'Usage: configure-openai-judge.cjs NEW_CONFIG MODEL EXACT_REVISION REASONING_EFFORT MAX_OUTPUT_TOKENS TIMEOUT_MS');
assert.ok(model&&revision,'Explicit model and resolved version required');
assert.ok(['none','minimal','low','medium','high','xhigh','max'].includes(effort));
const maxTokens=Number(tokens),timeoutMs=Number(timeout);assert.ok(Number.isInteger(maxTokens)&&maxTokens>0);assert.ok(Number.isInteger(timeoutMs)&&timeoutMs>=1000&&timeoutMs<=300000);
const tests=path.resolve(__dirname,'../tasks/apprentice-shift-bridge/tests'),provider=path.join(tests,'openai-judge-provider.cjs');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const config={schema:'apprentice.llm-judge-config/0.1',aggregation:'single',model,model_revision:revision,settings:{reasoning_effort:effort},node_version:process.version,
 timeout_ms:timeoutMs,max_output_tokens:maxTokens,provider_script:provider,provider_sha256:hash(provider),prompt_sha256:hash(path.join(tests,'semantic-judge-prompt.md'))};
fs.writeFileSync(output,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
console.log('Wrote verifier-only configuration. Model availability/version, billing authorization and semantic quality are not verified by this command.');
