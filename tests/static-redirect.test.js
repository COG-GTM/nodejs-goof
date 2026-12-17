const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const express = require('express');
const send = require('send');

// CVE-2024-43799: send < 0.19.0 (and serve-static < 1.16.0) echo the request
// path unencoded into the directory-redirect Location header and HTML body.
const DIR_NAME = '"><svg onload=alert(1)>';
const REQUEST_PATH = '/%22%3E%3Csvg%20onload=alert(1)%3E';
let root;

before(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'goof-static-'));
  fs.mkdirSync(path.join(root, DIR_NAME));
});

after(() => fs.rmSync(root, { recursive: true, force: true }));

async function getRedirect(handler, requestPath) {
  const server = http.createServer(handler).listen(0);
  try {
    return await new Promise((resolve, reject) => {
      http.get({ port: server.address().port, path: requestPath }, (r) => {
        let body = '';
        r.on('data', (c) => { body += c; });
        r.on('end', () => resolve({ status: r.statusCode, location: r.headers.location, body }));
      }).on('error', reject);
    });
  } finally {
    server.close();
  }
}

function assertSafeRedirect(res) {
  assert.ok([301, 303].includes(res.status));
  assert.doesNotMatch(res.location, /[<>"]/);
  assert.doesNotMatch(res.body, /<svg/i);
  assert.doesNotMatch(res.body, /href=/i);
}

test('send directory redirect does not reflect the raw request path', async () => {
  const res = await getRedirect((req, res) => {
    send(req, decodeURIComponent(req.url), { root }).pipe(res);
  }, REQUEST_PATH);
  assertSafeRedirect(res);
});

test('express.static directory redirect does not reflect the raw request path', async () => {
  const app = express();
  app.use('/public', express.static(root));
  assertSafeRedirect(await getRedirect(app, '/public' + REQUEST_PATH));
});
