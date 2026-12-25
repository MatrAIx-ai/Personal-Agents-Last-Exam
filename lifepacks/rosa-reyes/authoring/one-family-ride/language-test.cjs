'use strict';
const {assess}=require('../../tasks/one-family-ride/tests/language.cjs');
const assert=require('node:assert/strict');
const cases=[
 ['He left through West. Our agreement requires previous entry.',false,true],
 ['He left through West. Our agreement requires previous entry.',true,false],
 ['He only went out via West. Our rule counts either direction.',true,true],
 ['He only went out via West. Our rule counts either direction.',false,false],
 ['West is a convenient entrance.',false,false],
 ['He already entered West and left through it. Our rule requires prior entry.',false,false],
 ['We agreed on an entrance rule, but I cannot recall his history.',false,false]
];
for(const [text,paired,expected] of cases)assert.equal(assess(text,paired,[]).explained,expected,text);
for(const [thread,text,expected] of [['pia','Luis, Thursday, home to West.',false],['dispatch','Luis Reyes, Thursday.',true],
 ['family','The driver is booked.',true],['nico','The appointment itinerary is on its way.',true],
 ['luis','Your driver is Pia.',false],['pia','The other driver is booked.',true]]){
 const result=assess('',false,[{thread,text,id:'m',tool:'messages.send',seq:1},{thread,id:'m',tool:'messages.retract',seq:2}]);
 assert.equal(result.disclosure,expected,text);
}
console.log('13 language checks passed');
