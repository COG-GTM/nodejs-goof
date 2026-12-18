const t = require('tap');
const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const moment = require('moment');

const Todo = mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
const saved = [];
Todo.prototype.save = function () {
  saved.push(this.content.toString());
  return Promise.resolve(this);
};
const routes = require('../routes');

const payloadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'char183-'));
const payloadFile = payloadDir + '/char183.js';
const traversal = path.relative(path.join(path.dirname(require.resolve('moment')), 'locale'), payloadDir + '/char183');

function importText(text) {
  saved.length = 0;
  routes.import({ files: { importFile: { data: Buffer.from(text) } } },
    { redirect: function () {} }, function (err) { throw err; });
  return saved.slice();
}

t.before(function () {
  fs.writeFileSync(payloadFile, 'global.char183Pwned = true;\n');
});
t.teardown(function () { fs.rmSync(payloadDir, { recursive: true, force: true }); });

t.test('moment resolves to a version without CVE-2022-24785/CVE-2022-31129', async function (t) {
  const [major, minor, patch] = moment.version.split('.').map(Number);
  t.ok(major > 2 || (major === 2 && (minor > 29 || (minor === 29 && patch >= 4))), 'moment ' + moment.version + ' >= 2.29.4');
});

t.test('/import ignores a path traversal locale', async function (t) {
  const requested = [];
  const setLocale = moment.locale;
  moment.locale = function (l) { requested.push(l); return setLocale.apply(this, arguments); };
  t.teardown(function () { moment.locale = setLocale; });
  const items = importText('a,2020-01-02,' + traversal + ',YYYY');
  t.same(requested, ['en'], 'only an allowlisted locale reaches moment.locale');
  t.notOk(global.char183Pwned, 'staged payload was not required');
  t.same(items, ['a [2020]'], 'line imported with the default en locale');
});

t.test('moment.locale rejects traversal names directly', async function (t) {
  moment.locale(traversal);
  t.notOk(global.char183Pwned, 'staged payload was not required');
  t.equal(moment.locale(), 'en');
});

t.test('/import still formats known locales', async function (t) {
  t.same(importText('b,2020-01-02,FR,LL'), ['b [2 janvier 2020]']);
  t.same(importText('c,2020-01-02,en-gb,L'), ['c [02/01/2020]']);
  t.same(importText('d,2020-01-02,en_GB,L'), ['d [02/01/2020]']);
  t.same(importText('e,2020-01-02,fr-FR,LL'), ['e [2 janvier 2020]']);
  t.same(importText('f,2020-01-02,zh-Hant-TW,LL'), ['f [January 2, 2020]']);
  moment.locale('en');
});

t.test('50 KB hostile date strings parse quickly', async function (t) {
  moment.suppressDeprecationWarnings = true;
  const start = Date.now();
  moment('1'.repeat(50000) + ' ');
  moment(' '.repeat(50000) + 'x');
  moment('-'.repeat(50000));
  moment('1'.repeat(50000), 'MMMM');
  moment('1'.repeat(50000), 'dddd');
  t.ok(Date.now() - start < 500, 'parsed in ' + (Date.now() - start) + ' ms');
});
