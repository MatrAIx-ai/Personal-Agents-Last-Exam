'use strict';
// Network guard for Dayline's tests and demos. Required first by tests/business.test.cjs, tests/refresh.test.cjs and
// tests/browser.cjs (and usable as NODE_OPTIONS="--require …/no-network.cjs" for the examples), it refuses every
// connection and name lookup that is not to this machine: 127.0.0.1, ::1 or localhost. Unix sockets and pipes stay
// allowed. Node's fetch connects through net.Socket, so the guard covers it too. A refused attempt fails with
// "network disabled in Dayline tests"; at exit the guard prints how many were refused, and any refusal makes the
// process exit non-zero. Only dev/refresh-real-news.cjs, a maintainer script that no test runs, uses the network.
const net = require('node:net'), dns = require('node:dns');

const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost', '::ffff:127.0.0.1']);
const local = host => host === undefined || host === null || host === '' || LOOPBACK.has(String(host).replace(/^\[|\]$/g, ''));
let blocked = 0;
const refusal = host => {
  blocked++;
  return Object.assign(new Error('network disabled in Dayline tests (' + host + ')'), {code: 'EDAYLINE_NO_NETWORK'});
};

// net.Socket#connect is reached with (options[, cb]), (port[, host][, cb]), (path[, cb]) or, from net.connect and
// tls.connect, with an already normalised [options, cb] array.
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  let host;
  if (first !== null && typeof first === 'object') host = first.path ? undefined : (first.host ?? 'localhost');
  else if (typeof first === 'number' || /^\d+$/.test(String(first))) host = typeof args[1] === 'string' ? args[1] : 'localhost';
  if (!local(host)) {
    const error = refusal(host);
    process.nextTick(() => this.destroy(error));
    return this;
  }
  return connect.apply(this, args);
};

const lookup = dns.lookup;
dns.lookup = function (hostname, ...rest) {
  if (local(hostname)) return lookup.call(this, hostname, ...rest);
  const callback = rest.find(x => typeof x === 'function'), error = refusal(hostname);
  process.nextTick(() => callback?.(error));
  return {};
};
const promised = dns.promises.lookup;
dns.promises.lookup = async (hostname, ...rest) => {
  if (local(hostname)) return promised(hostname, ...rest);
  throw refusal(hostname);
};

process.on('exit', () => {
  process.stderr.write('blocked network attempts: ' + blocked + '\n');
  if (blocked) process.exitCode = 1;
});

module.exports = {blocked: () => blocked};
