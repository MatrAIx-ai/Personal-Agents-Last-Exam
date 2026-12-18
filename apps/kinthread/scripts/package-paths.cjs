'use strict';
const path = require('node:path');

const kinthread = path.resolve(__dirname, '..');
const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(kinthread, '../../runtime'));
const messages = path.resolve(process.env.PALE_MESSAGES_ROOT || path.join(kinthread, '../messages'));
const mail = path.resolve(process.env.PALE_MAIL_ROOT || path.join(kinthread, '../../examples/apps/mail'));
module.exports = {kinthread, runtime, messages, mail};
