const tap = require('tap');
const mongoose = require('mongoose');

mongoose.model('Todo', new mongoose.Schema({}));
mongoose.model('User', new mongoose.Schema({}));

const routes = require('../routes');

function postChat(body) {
  const res = { status() { return res; }, send() {} };
  routes.chat.add({ body: JSON.parse(body) }, res);
}

tap.test('chat.add does not pollute Object.prototype via __proto__', (t) => {
  postChat('{"auth":{"name":"user","password":"pwd"},"message":{"text":"hi","__proto__":{"canDelete":true}}}');
  t.notOk({}.canDelete, 'Object.prototype.canDelete must not be set');
  delete Object.prototype.canDelete;
  t.end();
});

tap.test('chat.add does not pollute Object.prototype via constructor.prototype', (t) => {
  postChat('{"auth":{"name":"user","password":"pwd"},"message":{"text":"hi","constructor":{"prototype":{"isAdmin":true}}}}');
  t.notOk({}.isAdmin, 'Object.prototype.isAdmin must not be set');
  delete Object.prototype.isAdmin;
  t.end();
});

tap.test('lodash zipObjectDeep does not pollute Object.prototype', (t) => {
  require('lodash').zipObjectDeep(['__proto__.zipPolluted'], [true]);
  t.notOk({}.zipPolluted, 'Object.prototype.zipPolluted must not be set');
  delete Object.prototype.zipPolluted;
  t.end();
});
