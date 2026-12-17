const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const express = require('express');

// CVE-2024-43799: send < 0.19.0 echoes the request path unencoded into the
// directory-redirect Location header and HTML template.
test('static directory redirect does not reflect the raw request path', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'goof-static-'));
  fs.mkdirSync(path.join(root, '"><svg onload=alert(1)>'));

  const app = express();
  app.use('/public', express.static(root));
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const res = await new Promise((resolve, reject) => {
      http.get({ port, path: '/public/%22%3E%3Csvg%20onload=alert(1)%3E' }, (r) => {
        let body = '';
        r.on('data', (c) => { body += c; });
        r.on('end', () => resolve({ status: r.statusCode, location: r.headers.location, body }));
      }).on('error', reject);
    });

    assert.ok([301, 303].includes(res.status));
    assert.doesNotMatch(res.location, /[<>"]/);
    assert.doesNotMatch(res.body, /<svg/i);
    assert.doesNotMatch(res.body, /href=/i);
  } finally {
    server.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
