'use strict';
// User verification, as the web vault's shared "Master password" confirmation
// asks for it before protected actions.
const {fail} = require('../domain-utils.cjs');
const {verifySecret} = require('./crypto.cjs');

function needMasterPassword(data, password) {
  if (typeof password !== 'string' || !password) fail('invalid_master_password', 'Master password is required.');
  if (!verifySecret(password, data.account.master_password)) fail('invalid_master_password', 'Invalid master password');
}
// An item with "Master password re-prompt" on asks again before it shows or changes anything.
function needReprompt(data, items, password) {
  if (!items.some(i => i.reprompt)) return;
  if (typeof password !== 'string' || !password) {
    fail('invalid_master_password', 'This action is protected. To continue, please re-enter your master password to verify your identity.');
  }
  needMasterPassword(data, password);
}
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validEmail = email => typeof email === 'string' && email.length <= 256 && emailPattern.test(email);
module.exports = {needMasterPassword, needReprompt, validEmail};
