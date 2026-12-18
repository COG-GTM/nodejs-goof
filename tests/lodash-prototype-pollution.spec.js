// CHAR-198: regression guard for lodash prototype pollution (CVE-2018-3721,
// CVE-2018-16487, CVE-2019-10744, CVE-2020-8203) and template injection
// (CVE-2021-23337). Runs without MongoDB.
const t = require('tap');
const mongoose = require('mongoose');
const _ = require('lodash');
const semver = require('semver');

mongoose.model('Todo', new mongoose.Schema({}));
mongoose.model('User', new mongoose.Schema({}));
const routes = require('../routes');

function fakeRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
  };
}

t.afterEach(() => {
  delete Object.prototype.canDelete;
  delete Object.prototype.polluted;
});

t.test('lodash resolves to a patched version (>= 4.17.21)', async (t) => {
  t.ok(semver.gte(_.VERSION, '4.17.21'), `lodash ${_.VERSION}`);
});

t.test('every lodash copy in package-lock.json is patched', async (t) => {
  const { packages } = require('../package-lock.json');
  const copies = Object.keys(packages).filter((p) => p === 'node_modules/lodash' || p.endsWith('/node_modules/lodash'));
  t.ok(copies.length > 0);
  for (const p of copies) {
    t.ok(semver.gte(packages[p].version, '4.17.21'), `${p}@${packages[p].version}`);
  }
});

t.test('PUT /chat with __proto__ payload does not pollute Object.prototype', async (t) => {
  const add = fakeRes();
  routes.chat.add({
    body: {
      auth: { name: 'user', password: 'pwd' },
      message: JSON.parse('{"text":"hi","__proto__":{"canDelete":true}}'),
    },
  }, add);
  t.same(add.body, { ok: true });
  t.equal(({}).canDelete, undefined);

  const del = fakeRes();
  routes.chat.delete({ body: { auth: { name: 'user', password: 'pwd' }, messageId: 1 } }, del);
  t.equal(del.statusCode, 403);
});

t.test('deep-merge helpers ignore prototype keys', async (t) => {
  _.merge({}, JSON.parse('{"__proto__":{"polluted":true}}'));
  _.defaultsDeep({}, JSON.parse('{"constructor":{"prototype":{"polluted":true}}}'));
  _.zipObjectDeep(['__proto__.polluted'], [true]);
  _.set({}, '__proto__.polluted', true);
  t.equal(({}).polluted, undefined);
});

t.test('_.template rejects code in the variable option', async (t) => {
  t.throws(() => _.template('', { variable: '){process.exit(1)}; with(obj' }));
});
