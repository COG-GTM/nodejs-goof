const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const http = require('http');
const express = require('express');
const errorHandler = require('errorhandler');

function versionOf(pkg, fromDir) {
  const pkgJson = require.resolve(pkg + '/package.json', { paths: [fromDir] });
  return { version: require(pkgJson).version, dir: path.dirname(pkgJson) };
}

function atLeast(version, min) {
  const a = version.split('.').map(Number);
  const b = min.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
}

test('errorhandler resolves negotiator >= 0.6.1 (CVE-2016-10539)', () => {
  const errorhandlerDir = path.dirname(require.resolve('errorhandler/package.json'));
  const accepts = versionOf('accepts', errorhandlerDir);
  const negotiator = versionOf('negotiator', accepts.dir);
  assert.ok(atLeast(negotiator.version, '0.6.1'),
    'negotiator ' + negotiator.version + ' via errorhandler is vulnerable to CVE-2016-10539');
});

test('errorhandler still negotiates error responses', async (t) => {
  const app = express();
  app.get('/boom', () => { throw new Error('boom'); });
  app.use(errorHandler({ log: false }));
  const server = http.createServer(app).listen(0);
  t.after(() => server.close());
  const { port } = server.address();

  const get = (accept) => new Promise((resolve, reject) => {
    http.get({ port, path: '/boom', headers: { Accept: accept } }, (res) => {
      res.resume();
      res.on('end', () => resolve(res));
    }).on('error', reject);
  });

  const html = await get('text/html');
  assert.strictEqual(html.statusCode, 500);
  assert.match(html.headers['content-type'], /text\/html/);

  const json = await get('application/json');
  assert.strictEqual(json.statusCode, 500);
  assert.match(json.headers['content-type'], /application\/json/);
});
