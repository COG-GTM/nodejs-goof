const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const test = require('node:test');
const express = require('express');

const serveStatic = express.static;

test('directory redirect does not reflect unescaped request input (CVE-2024-43800)', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'goof-static-'));
  fs.mkdirSync(path.join(root, 'dir'));

  const app = express();
  app.use(serveStatic(root));
  const server = app.listen(0);
  const { port } = server.address();

  const payload = '/dir?"><script>alert(1)</script>';
  const res = await new Promise((resolve, reject) => {
    http.get({ port, path: payload }, (r) => {
      let body = '';
      r.on('data', (c) => { body += c; });
      r.on('end', () => resolve({ status: r.statusCode, location: r.headers.location, body }));
    }).on('error', reject);
  });
  server.close();

  assert.strictEqual(res.status, 301);
  assert.ok(!/[<>"]/.test(res.location), `Location header not encoded: ${res.location}`);
  assert.ok(!res.body.includes('<script>'), 'redirect body contains unescaped script');
});
