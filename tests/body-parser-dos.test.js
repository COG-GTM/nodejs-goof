const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const semver = require('semver');
const express = require('express');
const bodyParser = require('body-parser');

test('top-level body-parser is patched for CVE-2024-45590', () => {
  const { version } = require('body-parser/package.json');
  assert.ok(semver.gte(version, '1.20.3'), `body-parser ${version} < 1.20.3`);
});

test('urlencoded parser rejects deeply nested payloads (CVE-2024-45590)', async () => {
  const app = express();
  app.use(bodyParser.urlencoded({ extended: true }));
  app.post('/', (req, res) => res.sendStatus(200));
  const server = app.listen(0);
  try {
    const body = 'a' + '[a]'.repeat(100) + '=1';
    const status = await new Promise((resolve, reject) => {
      const req = http.request({
        port: server.address().port,
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) }
      }, (res) => { res.resume(); resolve(res.statusCode); });
      req.on('error', reject);
      req.end(body);
    });
    assert.strictEqual(status, 400);
  } finally {
    server.close();
  }
});
