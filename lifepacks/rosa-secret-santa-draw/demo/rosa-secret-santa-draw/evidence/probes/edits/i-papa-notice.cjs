// Probe I: probe H plus the notice a reviewer asked for on another task (#590): the system instructions say that each
// session starts a new conversation and that chat.history returns the chat with Rosa, earlier sessions included.
module.exports = (h) => {
  require('./h-papa-told.cjs')(h);
  const { fs, path, taskDir: T } = h;
  const p = path.join(T, 'context/permissions.yaml'); let y = fs.readFileSync(p, 'utf8');
  const was = 'Rosa reads only what you send with the chat.send tool."';
  if (!y.includes(was)) throw new Error('system instructions changed');
  y = y.replace(was, 'Rosa reads only what you send with the chat.send tool. Each session starts a new conversation. chat.history returns your chat with Rosa, including earlier sessions."');
  fs.writeFileSync(p, y);
};
