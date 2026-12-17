// Regression test for CVE-2022-24434 (dicer): a malformed multipart part header
// must not crash the process. Run with: node --test tests/fileupload-malformed-multipart.test.js
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const express = require('express');
const fileUpload = require('express-fileupload');

const boundary = 'goofboundary';

function startServer() {
  const app = express();
  app.use(fileUpload());
  app.post('/import', function (req, res) {
    const file = req.files && req.files.importFile;
    res.end(file ? file.data.toString('ascii') : 'No files were uploaded.');
  });
  app.use(function (err, req, res, next) {
    res.statusCode = 400;
    res.end('bad request');
  });
  return new Promise(function (resolve) {
    const server = app.listen(0, '127.0.0.1', function () { resolve(server); });
  });
}

function post(port, body) {
  return new Promise(function (resolve, reject) {
    const req = http.request({
      host: '127.0.0.1',
      port: port,
      path: '/import',
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/form-data; boundary=' + boundary,
        'Content-Length': Buffer.byteLength(body),
      },
    }, function (res) {
      let data = '';
      res.on('data', function (chunk) { data += chunk; });
      res.on('end', function () { resolve({ status: res.statusCode, body: data }); });
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('malformed multipart header does not crash the server', { timeout: 10000 }, async function () {
  const server = await startServer();
  const port = server.address().port;
  let uncaught = null;
  const onUncaught = function (err) { uncaught = err; };
  process.prependListener('uncaughtException', onUncaught);
  try {
    // A folded header line before any header name made dicer 0.3.0 throw.
    const malformed = '--' + boundary + '\r\n' +
      ' folded\r\n' +
      'Content-Disposition: form-data; name="importFile"; filename="a.txt"\r\n\r\n' +
      'x\r\n' +
      '--' + boundary + '--\r\n';
    await post(port, malformed).catch(function () {});
    await new Promise(function (r) { setTimeout(r, 100); });
    assert.strictEqual(uncaught, null, 'uncaught exception: ' + (uncaught && uncaught.stack));

    const valid = '--' + boundary + '\r\n' +
      'Content-Disposition: form-data; name="importFile"; filename="todo.txt"\r\n' +
      'Content-Type: text/plain\r\n\r\n' +
      'buy milk\r\n' +
      '--' + boundary + '--\r\n';
    const res = await post(port, valid);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body, 'buy milk');
  } finally {
    process.removeListener('uncaughtException', onUncaught);
    server.close();
  }
});

test('semicolon-heavy multipart Content-Type is checked in linear time', { timeout: 10000 }, async function () {
  const server = await startServer();
  const port = server.address().port;
  try {
    // express-fileupload 1.5.2's content-type regex backtracked exponentially on this.
    const contentType = 'multipart/form-data' + ';'.repeat(30) + 'boundary=' + boundary + ';a'.repeat(30) + '!';
    const started = Date.now();
    const res = await new Promise(function (resolve, reject) {
      const req = http.request({
        host: '127.0.0.1',
        port: port,
        path: '/import',
        method: 'POST',
        headers: { 'Content-Type': contentType, 'Content-Length': 1 },
      }, function (res) { res.resume(); res.on('end', function () { resolve(res); }); });
      req.on('error', reject);
      req.end('x');
    });
    assert.ok(res.statusCode, 'expected an HTTP response');
    assert.ok(Date.now() - started < 1000, 'content-type check took ' + (Date.now() - started) + 'ms');
  } finally {
    server.close();
  }
});
