// Regression test for mongoose CVE-2019-17426 and NoSQL injection on POST /login.
// Requires a running MongoDB: `npx tap tests/login-nosql.test.js`
// Always uses a dedicated test database so app data is never touched.
delete process.env.VCAP_SERVICES;
delete process.env.MONGOLAB_URI;
process.env.MONGODB_URI = process.env.GOOF_TEST_MONGODB_URI || 'mongodb://localhost/goof-login-test';

const tap = require('tap');
const mongoose = require('mongoose');
require('../mongoose-db');
const routes = require('../routes');
const User = mongoose.model('User');

const ADMIN = { username: 'login-test@example.com', password: 'test-password' };

function login(body) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      send() { resolve({ status: this.statusCode }); },
      redirect(url) { resolve({ status: 302, location: url }); },
    };
    routes.loginHandler({ body, session: {} }, res, reject);
  });
}

tap.test('setup', async () => {
  if (mongoose.connection.readyState !== 1) await new Promise((r) => mongoose.connection.once('open', r));
  await User.deleteMany({ username: ADMIN.username });
  await new User(ADMIN).save();
});

tap.test('mongoose is patched against known CVEs', async (t) => {
  const [major, minor, patch] = require('mongoose/package.json').version.split('.').map(Number);
  t.ok(major > 5 || (major === 5 && (minor > 13 || (minor === 13 && patch >= 23))), 'mongoose >= 5.13.23');
});

tap.test('_bsontype in a query does not match every document (CVE-2019-17426)', async (t) => {
  const users = await User.find({ _bsontype: 'a', username: 'nobody@example.com' });
  t.equal(users.length, 0);
});

tap.test('valid credentials log in', async (t) => {
  t.same(await login(ADMIN), { status: 302, location: '/admin' });
});

tap.test('operator objects in password are rejected', async (t) => {
  t.same(await login({ username: ADMIN.username, password: { $ne: null } }), { status: 401 });
  t.same(await login({ username: ADMIN.username, password: { $gt: '' } }), { status: 401 });
});

tap.test('operator objects in username are rejected', async (t) => {
  t.same(await login({ username: { $ne: null }, password: ADMIN.password }), { status: 401 });
});

tap.test('teardown', async () => {
  await User.deleteMany({ username: ADMIN.username });
  await mongoose.disconnect();
});
