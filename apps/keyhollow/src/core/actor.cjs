'use strict';
// The account whose view is open. Organizations are shared by the accounts of a seed,
// so "my" membership depends on which account acts. Views open and close in strict
// nesting inside one synchronous call, so a stack is enough and no record has to carry
// the acting account.
const stack = [];
module.exports = {
  push:id => { stack.push(id); },
  pop:() => { stack.pop(); },
  current:() => stack.length ? stack[stack.length - 1] : null
};
