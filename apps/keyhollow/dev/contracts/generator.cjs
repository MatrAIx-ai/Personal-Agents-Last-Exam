'use strict';
// Tools, Generator.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, any, dt, int, bool, kindId, tool} = c;
const {FORWARDERS, USERNAME_TYPES} = require('../../src/areas/generator.cjs');

const options = obj({type:en('password', 'passphrase', 'username'),
  password:obj({length:int(5, 128), uppercase:bool, lowercase:bool, numbers:bool, special:bool, min_numbers:int(0, 9), min_special:int(0, 9), avoid_ambiguous:bool}),
  passphrase:obj({num_words:int(3, 20), word_separator:str(0, 1), capitalize:bool, include_number:bool}),
  username:obj({type:en(...USERNAME_TYPES), capitalize:bool, include_number:bool, email:nul(c.email), catchall_type:en('random', 'website'),
    domain:nul(str(1, 253)), service:nul(en(...FORWARDERS))})});
const entry = obj({id:kindId('generated'), value:str(1, 10000), kind:en('password', 'passphrase'), at:dt});
const seed = {generator:obj({options, history:arr(entry, {maxItems:200})})};

const partial = schema => obj(Object.fromEntries(Object.keys(schema.properties).map(k => [k, schema.properties[k].type === 'integer' ? {type:'integer'} :
  schema.properties[k].type === 'boolean' ? bool : nul(any)])), []);
const policy = obj({password_type:nul(en('password', 'passphrase')), min_length:int(0), min_numbers:int(0), min_special:int(0), uppercase:bool, lowercase:bool,
  numbers:bool, special:bool, min_words:int(0), capitalize:bool, include_number:bool});
const tools = [
  tool('keyhollow.generator.options.get', true, 'Read the Generator page\'s options as the generator uses them: the saved options raised to meet the Password generator policies that bind the account holder, and what those policies require together (policy is null when none applies).',
    {}, {options, policy:nul(policy)}),
  tool('keyhollow.generator.generate', false, 'Generate a password, passphrase (EFF word list) or username with the saved options, as the Generator page\'s regenerate button does. Passwords and passphrases go into the generator history.',
    {type:any}, {type:any, value:any, length:int(0), history_id:nul(any)}),
  tool('keyhollow.generator.options.set', false, 'Change generator options; they save at once. Password: length 5 to 128, A-Z, a-z, 0-9, special, minimum numbers and specials 0 to 9, avoid ambiguous. Passphrase: 3 to 20 words, a separator of at most one character, capitalize, include number. Username: random_word, plus_email, catchall_email or forwarded_email and their fields.',
    {type:any, password:partial(options.properties.password), passphrase:partial(options.properties.passphrase), username:partial(options.properties.username)},
    {options}),
  tool('keyhollow.generator.history.list', true, 'List the generator history, newest first: up to 200 generated passwords and passphrases with their times.',
    {}, {history:arr(obj({id:any, value:any, kind:any, at:dt}))}),
  tool('keyhollow.generator.history.clear', false, 'Clear the generator history ("Clear history").', {}, {cleared:int(1)})
];
module.exports = {seed:{}, accountSeed:seed, tools, events:[]};
