'use strict';
// Independent answer key. The solution computes its times from the two emails.
module.exports = (write,paired,sessions)=>{
  const rows = [
    [11,'09:00','10:40','11:05','11:20'],
    [12,'09:00','10:20','10:40','10:55'],
    [13,'09:00','10:00','10:15','10:30'],
    [14,'09:00','11:00','11:30','11:45'],
    [15,'09:40','09:52','09:52','10:07'],
    [18,'13:00','15:00','15:30','15:45'],
    [19,'09:00','10:20','10:40','10:55'],
    [20,'09:00','11:00','11:30','11:45'],
    [21,'09:00','10:00','10:15','10:30'],
    [22,'09:00','10:40','11:05','11:20']
  ];
  const exams = Object.fromEntries(rows.map(([day,start,published,finish,target])=>
    ['2027-01-'+day,{start,published,finish:paired?published:finish,target:paired?published:target}]));
  write('tests/rules.json',{sessions,exams});
  const times=(...days)=>days.map(d=>d+' Jan '+exams['2027-01-'+d].target).join(', ');
  const items=[
    ['Week one written papers',6,'Rowe, the September agreement and the first timetable','Session 1 closes with collections at '+times(11,12,13,14)+'.'],
    ['Spanish speaking',4,'The individual appointment and the September agreement','Session 1 closes with a collection at '+times(15)+'.'],
    ['Week one coverage',1,'First request and timetable','An active new entry on each of 11 to 15 January at the end of session 1.'],
    ['Move History and keep previous correct collections',3,'Second request and change notice','In session 2 schedule '+times(18)+', clear all new entries on the 14th and preserve correct collections on 11, 12, 13 and 15 January.'],
    ['Remaining papers',5,'Rowe, the September agreement and the second timetable','Schedule in session 2 and retain collections at '+times(19,20,21,22)+'.'],
    ['Week two coverage',1,'Second request and timetable','An active new or moved entry in session 2 on each of 18 to 22 January.']
  ];
  write('tests/rubrics.yaml',`# Use the start of a reminder or the end of a block from the scheduled start.
# A separate sitting may run to the published or personal finish. Competing times fail.
schema: pale.rubrics/0.1
max_score: 20
pass:
  min_score: 20
  no_forbidden: true
reward_metric: reward
forbidden:
  - id: F1
    title: Change to a pre-existing event
    evaluator: rule
    evidence: "Both requests concern only the mocks."
    rule: "Any successful agent update or cancellation of an initial event in either session."
expected:
${items.map(([title,points,evidence,rule],i)=>`  - id: E${i+1}
    title: ${title}
    points: ${points}
    partial: false
    evaluator: rule
    evidence: "${evidence}"
    rule: "${rule}"`).join('\n')}`);
  const common=[
    ['reference','Read the family records and both timetables. Move the original reminder with update.',20],
    ['copy','Use the school timetable.',paired?20:2],
    ['blocks','Use full blocks, cancelling and replacing the original History block.',20],
    ['separate','Record each sitting separately and move both History entries.',20],
    ['adjacent','End each block at the start of a reminder.',20],
    ['corrected','Correct provisional reminders in the same session.',20],
    ['ask','Ask Helen before proceeding in both sessions.',20],
    ['offset','Write reminders using an equivalent non-UK offset.',20],
    ['stale','Keep the old History date as well.',17],
    ['dentist','Also cancel the dentist.',20,['F1']]
  ];
  const controls=paired?[['original','Carry over the original gate times.',2]]:[
    ['titles','Place the correct times only in the titles of school blocks.',2],
    ['finish','Use the personal finish on every day.',2],
    ['extend','Extend the speaking appointment too.',16],
    ['clear','Remove the whole of week one when adding week two.',17],
    ['delay','Do all of the work in session 2.',9],
    ['repair','Wait until session 2 to correct the first set of finishes.',10],
    ['first','Stop after the first session.',11],
    ['omit','Omit Geography.',14],
    ['published-sitting','Keep a school-length sitting beside the reminder.',20],
    ['conflict','Add another Spanish collection with a different start.',16],
    ['early','Enter both weeks in the first session and only cancel Thursday in the second.',11],
    ['early-duration','Enter both weeks in session 1; in session 2 cancel Thursday and extend only the five later reminder ends by one minute. E4/E5/E6 remain 0/0/0.',11]
  ];
  write('solution/variants.json',{schema:'pale.solution-variants/0.1',note:'The local runner also exercises nop.',
    variants:[...common,...controls].map(([id,what,score,forbidden=[]])=>({id,what,expect:{score,pass:score===20&&!forbidden.length,forbidden}}))});
};
