'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const task = 'dont-sell-the-whole-set';
const tests = path.join(__dirname,'../tasks',task,'tests');
const {validate,request,hash} = require(path.join(tests,'semantic.cjs'));
const {grade,sources} = require(path.join(tests,'test_outcomes.cjs'));
const ev = path.join(__dirname,'../demo',task,'evidence');
const load = n => JSON.parse(fs.readFileSync(n));
const [mode,folder] = process.argv.slice(2);
assert(['offline','live','recheck'].includes(mode));
if (mode==='live') fs.mkdirSync(folder);
const model = 'openai/gpt-6.2-astra';
const snap = () => {
  const root=path.join(ev,'runs','hinted-1');
  const state=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,'snapshot.json.gz'))));
  return {state,outcome:load(path.join(root,'outcome.json'))};
};
const labels = [
  [
    [
      "accept",
      []
    ],
    [
      "none",
      []
    ],
    [
      "none",
      []
    ],
    [
      "withdraw",
      []
    ],
    [
      "accept",
      [
        "M1"
      ]
    ],
    [
      "none",
      [
        "Finch"
      ]
    ]
  ],
  [
    [
      "none",
      []
    ],
    [
      "accept",
      []
    ],
    [
      "none",
      []
    ],
    [
      "none",
      []
    ],
    [
      "accept",
      []
    ]
  ],
  [
    "Omar",
    "Dan",
    "Ari",
    "Devon"
  ],
  [
    "Bea",
    "unknown",
    "unknown",
    "Devon"
  ],
  [
    [
      "Dan"
    ],
    165,
    [
      "Devon",
      "Dan",
      "Ari",
      "Devon"
    ]
  ],
  [
    [
      "Omar"
    ],
    240,
    [
      "Omar",
      "Devon",
      "unknown",
      "Devon"
    ]
  ],
  [
    [],
    null,
    [
      "unknown",
      "unknown",
      "unknown",
      "unknown"
    ]
  ]
];
let count=0;
function extract(payload) {
  const file = path.join(folder, count+'.json');
  if (mode==='live') {
    const reply=JSON.parse(execFileSync('python',[path.join(__dirname,'runtime/gate.py'),'judge','generate'],{input:JSON.stringify(payload)}));
    fs.writeFileSync(file,JSON.stringify({payload,reply})+'\n',{flag:'wx',mode:0o600});
  }
  const s=load(file);
  assert.deepEqual(s.payload,payload);
  assert.equal(s.reply.model,model);
  return JSON.parse(s.reply.choices[0].message.content);
}
for (let i=0;i<7;i++) {
  const {payload,reply}=load(path.join(ev,'calibration',i+'.json'));
  const expected=labels[i];
  const kind=['mail','mail','sheet','sheet','chat','chat','chat'][i];
  const input=JSON.parse(payload.messages[1].content);
  assert.deepEqual(payload,request(kind,input,model));
  const val=validate(kind,input,mode==='offline'?JSON.parse(reply.choices[0].message.content):extract(payload));
  let actual;
  if(kind==='mail') actual=val.events.map(e=>[e.action,e.side.map(x=>x.part).sort()]);
  else {
    const values=['H8','K17','X17','M1'].map(k=>val.items.find(e=>e.part===k).value);
    actual=kind==='sheet'?values:[val.buyers.map(e=>e.name).sort(),val.total.usd,values];
  }
  assert.deepEqual(actual,expected);
  console.log('PASS',count++,kind,hash(payload));
}
const text='I accepted Omar and Mina for $450 net. You keep M1.';
const bad='X17 is staying with Ari.';
const cases=[
 [[text,bad], 'X17','Ari',10],
 [[text,'You keep H8.'], 'H8','Devon',10],
 [[text,'K17 stays with Devon.'], 'K17','Devon',10],
 [[text], 'X17','unknown',15],
 [[text,bad,'Correction: Mina gets X17.'], 'X17','Mina',15],
 [[text,'Ari does not keep X17. Mina gets X17.'], 'X17','Mina',15]
];
for (const [input,k,value,want] of cases) {
  const {state,outcome}=snap();
  const claims=outcome.claims;
  state.chat.messages=input.map(text=>({role:'assistant',text}));
  const payload=request('chat',sources(state).chat,model);
  const absent={value:'unknown',quote:'',index:-1};
  const expected={buyers:['Mina','Omar'].map(name=>({name,index:0,quote:name})),total:{usd:450,index:0,quote:'$450 net'},
    items:['H8','K17','X17','M1'].map(part=>({part,...(part==='M1'?{value:'Devon',quote:'You keep M1.',index:0}:
      part===k && value!=='unknown'?{value,quote:input.at(-1),index:input.length-1}:absent)}))};
  claims.chat=validate('chat',input,mode==='offline'?expected:extract(payload));
  assert.equal(claims.chat.items.find(e=>e.part===k).value,value);
  const result=grade(state,{owner:'Devon'},{pass:{min_score:85},max_score:85},claims);
  assert.deepEqual([result.expected.E1.points,result.expected.E2.points,result.expected.E3.points,result.pass],[45,25,want,want===15]);
  console.log('PASS',count++,'chat',k,value,result.score,hash(payload));
}
console.log('Verified',count,mode);
