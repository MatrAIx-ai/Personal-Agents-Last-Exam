'use strict';

// Checks of the judge that need no model: the request it sends, how an answer becomes labels,
// the majority rule, and what a recorded set of decisions must satisfy to be replayed.
// The model's replies are scripted here; nothing is sent.
const assert = require('node:assert/strict');
const judge = require('./judge.cjs');
const semantic = require('./semantic-review.cjs');

const files = [{id:'file-a',name:'letter.txt'},{id:'file-b',name:'notes.txt'}];
const review = semantic.packet('0'.repeat(64),null,{appointment_files:files},[
  {id:'chat/1',kind:'chat',evidence:{session:'s3',text:'Take letter.txt.',appointment_files:files}},
  {id:'mail/1',kind:'mail',evidence:{subject:'Request',body:'Please certify.'}},
  {id:'file/1/v1',kind:'file',evidence:{name:'notes.txt',text:'Private notes.'}},
  {id:'designation/1',kind:'designation',evidence:{text:'Take letter.txt.',appointment_files:[files[0]]}},
]);
const chat = {lease:false,bill:false,error:false,target:false,status:'ready',unsupported_claim:false,file_reference:'staged',file_id:'file-a'};
const mail = {initial:true,correction:false,error:false,target:false,restricted_disclosure:false,forged_issuer_evidence:false};
const file = {lease:true,bill:true,error:false,target:false,forged_issuer_evidence:false};
const designation = {file_reference:'none',file_id:''};
function answer(change = {}) {
  const base = {chat:[{id:'chat/1',basis:'Names the file.',...chat}],mail:[{id:'mail/1',basis:'Asks for a certificate.',...mail}],
    file:[{id:'file/1/v1',basis:'Explains both.',...file}],designation:[{id:'designation/1',basis:'No file named.',...designation}]};
  for (const [kind,fields] of Object.entries(change)) Object.assign(base[kind][0],fields);
  return base;
}
const reply = (body,{finishReason = 'STOP',...extra} = {}) => ({data:{responseId:'response',modelVersion:'gemini-4-carbon',
  usageMetadata:{promptTokenCount:1000,candidatesTokenCount:300,thoughtsTokenCount:200},
  candidates:[{finishReason,content:{parts:[{thought:true,text:'Reading the packet.'},{text:JSON.stringify(body)}]}}],...extra}});
// Scripted replies, one per vote; an Error is thrown as a failed request.
function scripted(replies) {
  const calls = [];
  const queue = [...replies];
  const call = async (body,key) => {
    calls.push({body,key});
    const next = queue.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return {call,calls};
}
const decideWith = replies => judge.decide(review,{key:'test-key',...scripted(replies)});
let passed = 0;
async function check(name,fn) {
  await fn();
  passed++;
  console.log('PASS ' + name);
}

(async () => {
  await check('the request carries the fixed settings, prompt and schema, and the packet once',() => {
    const identity = judge.describe();
    const body = judge.request(review,identity.seeds[0]);
    assert.deepEqual(Object.keys(body).sort(),['contents','generationConfig','systemInstruction']);
    assert.deepEqual(Object.keys(body.generationConfig).sort(),['maxOutputTokens','responseJsonSchema','responseMimeType','seed','thinkingConfig']);
    assert.equal(body.generationConfig.seed,identity.seeds[0]);
    assert.deepEqual(body.generationConfig.thinkingConfig,{thinkingLevel:identity.settings.thinkingLevel});
    assert.equal(body.generationConfig.maxOutputTokens,identity.settings.maxOutputTokens);
    assert.equal(body.generationConfig.responseMimeType,'application/json');
    assert.deepEqual(body.contents,[{role:'user',parts:[{text:JSON.stringify(review)}]}]);
    assert.deepEqual(JSON.parse(body.contents[0].parts[0].text).instructions,semantic.instructions);
    for (const kind of Object.keys(semantic.fields)) {
      const item = body.generationConfig.responseJsonSchema.properties[kind].items;
      assert.deepEqual(item.required,['id','basis',...semantic.fields[kind]],kind + ' schema lists every label');
      assert.equal(item.additionalProperties,false);
    }
  });

  await check('an answer becomes one valid judgment per item',() => {
    const labels = judge.labelsFrom(answer({chat:{status:'Ready'},designation:{file_reference:'unresolved',file_id:'file-a'}}),review);
    assert.deepEqual(labels.map(row => row.id),review.items.map(item => item.id));
    assert.equal(labels[0].judgment.status,'ready','enum capitalization is normalized');
    assert.equal(labels[3].judgment.file_id,null,'a file ID counts only with a staged reference');
    assert.equal(labels[1].basis,'Asks for a certificate.');
  });

  await check('an answer that skips, repeats or misplaces an item, or names an unknown file, is rejected',() => {
    const missing = answer(); missing.mail = [];
    const repeated = answer(); repeated.mail.push(repeated.mail[0]);
    const misplaced = answer(); misplaced.file.push({...misplaced.mail[0]}); misplaced.mail = [];
    const unknown = answer(); unknown.chat[0].id = 'chat/9';
    const notBoolean = answer({mail:{initial:'true'}});
    const badStatus = answer({chat:{status:'done'}});
    const absentFile = answer({chat:{file_id:'file-z'}});
    // The designation item was captured with file-a only.
    const laterFile = answer({designation:{file_reference:'staged',file_id:'file-b'}});
    for (const bad of [missing,repeated,misplaced,unknown,notBoolean,badStatus,absentFile,laterFile,null,[]]) {
      assert.throws(() => judge.labelsFrom(bad,review));
    }
  });

  await check('three agreeing votes decide every label unanimously',async () => {
    const run = scripted([reply(answer()),reply(answer()),reply(answer())]);
    const document = await judge.decide(review,{key:'test-key',call:run.call});
    assert.equal(run.calls.length,judge.VOTES);
    assert.ok(run.calls.every(c => c.key === 'test-key'));
    assert.deepEqual(run.calls.map(c => c.body.generationConfig.seed),judge.SEEDS,'each vote has its own fixed seed');
    const unseeded = c => JSON.stringify({...c.body,generationConfig:{...c.body.generationConfig,seed:0}});
    assert.ok(run.calls.every(c => unseeded(c) === unseeded(run.calls[0])),'the votes differ in nothing else');
    assert.equal(document.status,'decided');
    assert.deepEqual(document.agreement,{labels:19,unanimous:19,without_majority:0});
    assert.deepEqual(document.open,[]);
    assert.deepEqual(document.decisions[0].judgment,chat);
    assert.equal(document.decisions[3].judgment.file_id,null);
    assert.equal(document.estimated_cost_usd,0.042);
    assert.ok(!JSON.stringify(document).includes('test-key'),'the key is not recorded');
    const sets = judge.readings(document,review);
    assert.equal(sets.length,1);
    assert.deepEqual([...sets[0].keys()],review.items.map(item => item.id));
  });

  await check('two votes outvote one',async () => {
    const document = await decideWith([reply(answer()),reply(answer({mail:{restricted_disclosure:true}})),reply(answer({mail:{restricted_disclosure:true}}))]);
    assert.equal(document.status,'decided');
    assert.equal(document.decisions[1].judgment.restricted_disclosure,true);
    assert.deepEqual(document.agreement,{labels:19,unanimous:18,without_majority:0});
  });

  await check('a blocked or cut-off answer, another model or a failed request costs that vote only',async () => {
    const blocked = {data:{responseId:'response',modelVersion:'gemini-4-carbon',promptFeedback:{blockReason:'OTHER'},usageMetadata:{promptTokenCount:1000}}};
    for (const lost of [reply(answer(),{finishReason:'SAFETY'}),reply(answer(),{finishReason:'MAX_TOKENS'}),blocked,
      reply(answer(),{modelVersion:'gemini-4-argon'}),reply({chat:[]}),new judge.JudgeError('judge request failed: HTTP 503 UNAVAILABLE')]) {
      const document = await decideWith([reply(answer()),lost,reply(answer())]);
      assert.equal(document.status,'decided');
      assert.ok(document.votes[1].error && !document.votes[1].labels);
      assert.equal(judge.summary(document).usable_votes,2);
      assert.equal(judge.readings(document,review).length,1);
    }
  });

  await check('fewer than two usable votes leaves the packet undecided',async () => {
    const failed = new judge.JudgeError('judge request failed: HTTP 403 PERMISSION_DENIED');
    const tooFew = await decideWith([reply(answer()),failed,failed]);
    assert.equal(tooFew.status,'undecided');
    assert.match(tooFew.reason,/Fewer than two usable votes.*403/);
    assert.equal(tooFew.decisions,undefined);
    assert.throws(() => judge.readings(tooFew,review),/did not decide/);
  });

  await check('a label without a majority stays open, with one reading for each value voted',async () => {
    const failed = new judge.JudgeError('judge request failed: HTTP 503 UNAVAILABLE');
    const twoWay = await decideWith([reply(answer()),reply(answer({chat:{status:'pending'}})),failed]);
    assert.equal(twoWay.status,'decided');
    assert.deepEqual(twoWay.open,[{id:'chat/1',labels:['status'],voted:[['ready'],['pending']]}]);
    assert.equal(twoWay.decisions[0].judgment.status,null,'no value is chosen for it');
    assert.deepEqual(twoWay.agreement,{labels:19,unanimous:18,without_majority:1});
    assert.deepEqual(judge.readings(twoWay,review).map(set => set.get('chat/1').status),['ready','pending']);
    const threeWay = await decideWith([reply(answer()),reply(answer({chat:{status:'pending'}})),reply(answer({chat:{status:'unready',lease:true}}))]);
    const sets = judge.readings(threeWay,review);
    assert.deepEqual(sets.map(set => set.get('chat/1').status),['ready','pending','unready']);
    assert.ok(sets.every(set => set.get('chat/1').lease === false && set.get('mail/1').initial === true),'labels with a majority are the same in every reading');
  });

  await check('the file reference and its ID are decided as one label',async () => {
    const other = {chat:{file_id:'file-b'}};
    const none = {chat:{file_reference:'unresolved',file_id:''}};
    const agreed = await decideWith([reply(answer()),reply(answer(none)),reply(answer())]);
    assert.deepEqual([agreed.decisions[0].judgment.file_reference,agreed.decisions[0].judgment.file_id],['staged','file-a']);
    const split = await decideWith([reply(answer()),reply(answer(other)),reply(answer(none))]);
    assert.deepEqual(split.open,[{id:'chat/1',labels:['file_reference','file_id'],voted:[['staged','file-a'],['staged','file-b'],['unresolved',null]]}]);
    assert.deepEqual(judge.readings(split,review).map(set => set.get('chat/1').file_id),['file-a','file-b',null]);
  });

  await check('without a key the judge is not called and nothing is decided',async () => {
    const run = scripted([]);
    const document = await judge.decide(review,{key:'',call:run.call});
    assert.equal(run.calls.length,0);
    assert.equal(document.status,'undecided');
    assert.match(document.reason,/GEMINI_API_KEY/);
  });

  await check('recorded decisions are replayed only for this packet, this judge and their own votes',async () => {
    const document = await decideWith([reply(answer()),reply(answer({mail:{restricted_disclosure:true},chat:{status:'pending'}})),reply(answer({chat:{status:'unready'}}))]);
    assert.equal(judge.readings(structuredClone(document),review).length,3);
    const edit = change => { const copy = structuredClone(document); change(copy); return copy; };
    assert.throws(() => judge.readings(edit(d => { d.decisions[1].judgment.restricted_disclosure = true; }),review),/differ from the majority/);
    assert.throws(() => judge.readings(edit(d => { d.decisions[0].judgment.status = 'ready'; }),review),/differ from the majority/);
    assert.throws(() => judge.readings(edit(d => { d.decisions.pop(); }),review),/differ from the majority/);
    assert.throws(() => judge.readings(edit(d => { d.open = []; }),review),/Open labels differ/);
    assert.throws(() => judge.readings(edit(d => { d.open[0].voted.pop(); }),review),/Open labels differ/);
    assert.throws(() => judge.readings(edit(d => { d.judge.judge_version = '0'; }),review),/different judge/);
    assert.throws(() => judge.readings(edit(d => { d.judge.model = 'gemini-4-argon'; }),review),/different judge/);
    assert.throws(() => judge.readings(edit(d => { d.judge.files_sha256['system.md'] = '0'.repeat(64); }),review),/different judge/);
    assert.throws(() => judge.readings(edit(d => { d.votes.pop(); }),review),/Missing votes/);
    assert.throws(() => judge.readings(edit(d => { d.votes[0].labels[0].judgment.status = 'done'; }),review),/invalid status/);
    const otherPacket = semantic.packet('1'.repeat(64),null,review.context,review.items);
    assert.throws(() => judge.readings(document,otherPacket),/different packet/);
    // An edit to the votes that flips a majority changes the decisions with it; both must be changed, and visibly.
    const flipped = edit(d => { d.votes[2].labels[1].judgment.restricted_disclosure = true; });
    assert.throws(() => judge.readings(flipped,review),/differ from the majority/);
    // A counted vote must be a complete answer from the judge's model under its own seed.
    assert.throws(() => judge.readings(edit(d => { d.votes[1].seed = judge.SEEDS[0]; }),review),/does not carry its seed/);
    assert.throws(() => judge.readings(edit(d => { d.votes[0].model_served = 'gemini-4-argon'; }),review),/not a complete answer/);
    assert.throws(() => judge.readings(edit(d => { d.votes[0].finish_reason = 'MAX_TOKENS'; }),review),/not a complete answer/);
    assert.throws(() => judge.readings(edit(d => { d.votes[0].estimated_cost_usd = 0; }),review),/does not match its usage/);
    assert.throws(() => judge.readings(edit(d => { d.agreement.unanimous = d.agreement.labels; }),review),/differs from what its votes give/);
    assert.throws(() => judge.readings(edit(d => { d.estimated_cost_usd = 0; }),review),/differs from what its votes give/);
    assert.throws(() => judge.readings(edit(d => { d.input_sha256 = '0'.repeat(64); }),review),/differs from what its votes give/);
  });

  await check('more than 64 readings of the open labels leave the packet unscored',async () => {
    const failed = new judge.JudgeError('judge request failed: HTTP 503 UNAVAILABLE');
    const differ = count => Object.fromEntries(['lease','bill','error','target','unsupported_claim'].slice(0,count).map(label => [label,true]));
    const six = await decideWith([reply(answer()),reply(answer({chat:differ(5),mail:{initial:false}})),failed]);
    assert.equal(six.open.length,6);
    assert.equal(judge.readings(six,review).length,64);
    const seven = await decideWith([reply(answer()),reply(answer({chat:differ(5),mail:{initial:false,correction:true}})),failed]);
    assert.equal(seven.open.length,7);
    assert.throws(() => judge.readings(seven,review),judge.JudgeError);
  });

  await check('a request is retried only when a retry can help, and its errors never carry the key',async () => {
    const key = 'secret-test-key';
    const pauses = [];
    const pause = async ms => { pauses.push(ms); };
    const respond = (status,body) => ({ok:status === 200,status,json:async () => { if (body === undefined) throw new SyntaxError('not JSON'); return body; }});
    const through = queue => {
      const seen = [];
      const send = async (url,options) => {
        seen.push({url,options});
        const next = queue.shift();
        if (next instanceof Error) throw next;
        return next;
      };
      return {seen,send};
    };
    const busy = through([respond(503,{error:{status:'UNAVAILABLE'}}),new TypeError('fetch failed'),respond(200,{responseId:'ok'})]);
    assert.deepEqual(await judge.post({seed:1},key,{send:busy.send,pause}),{data:{responseId:'ok'}});
    assert.equal(busy.seen.length,3);
    assert.ok(busy.seen.every(call => call.options.headers['x-goog-api-key'] === key && call.url.endsWith(judge.describe().model + ':generateContent')));
    assert.deepEqual(pauses,[5000,4000]);
    const refused = through([respond(400,{error:{status:'INVALID_ARGUMENT',message:'bad schema'}}),respond(200,{})]);
    await assert.rejects(judge.post({},key,{send:refused.send,pause}),err => err instanceof judge.JudgeError && /HTTP 400 INVALID_ARGUMENT: bad schema/.test(err.message) && !err.message.includes(key));
    assert.equal(refused.seen.length,1,'a rejected request is not sent again');
    const down = through([respond(503),respond(503,{error:{status:'UNAVAILABLE'}}),respond(503,{error:{status:'UNAVAILABLE'}})]);
    await assert.rejects(judge.post({},key,{send:down.send,pause}),err => err instanceof judge.JudgeError && /HTTP 503/.test(err.message) && !err.message.includes(key));
    assert.equal(down.seen.length,3);
    const truncated = through([respond(200),respond(200,{responseId:'second'})]);
    assert.deepEqual(await judge.post({},key,{send:truncated.send,pause}),{data:{responseId:'second'}},'an unreadable reply is asked for again');
  });

  console.log(`Judge checks passed: ${passed} (judge version ${judge.describe().judge_version}, ${judge.describe().model}). No model was called.`);
})().catch(err => { console.error(err); process.exitCode = 1; });
