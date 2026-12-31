'use strict';
// Connects standard input and output to one App (or the user chat) through the runner's broker socket.
// Usage: node box-client.cjs NAME   (PALE_SOCK names the socket)
const net = require('node:net');
const s = net.connect(process.env.PALE_SOCK, () => { s.write(process.argv[2] + '\n'); process.stdin.pipe(s); s.pipe(process.stdout); });
s.on('error', (e) => { process.stderr.write(String(e)); process.exit(1); });
s.on('close', () => process.exit(0));
