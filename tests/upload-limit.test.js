const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');

process.env.MAX_UPLOAD_BYTES = '1024';
const fileUpload = require('../upload');

function startApp() {
  const app = express();
  app.use(fileUpload());
  app.post('/import', function (req, res) {
    res.status(200).send(String(req.files.importFile.data.length));
  });
  app.post('/fields', function (req, res) {
    res.status(200).send(String(Object.keys(req.body || {}).length));
  });
  return new Promise(function (resolve) {
    const server = app.listen(0, function () { resolve(server); });
  });
}

const boundary = 'goofboundary';

function upload(port, size) {
  const body = Buffer.concat([
    Buffer.from('--' + boundary + '\r\n' +
      'Content-Disposition: form-data; name="importFile"; filename="a.txt"\r\n' +
      'Content-Type: text/plain\r\n\r\n'),
    Buffer.alloc(size, 'a'),
    Buffer.from('\r\n--' + boundary + '--\r\n')
  ]);
  return post(port, '/import', 'multipart/form-data; boundary=' + boundary, body);
}

function post(port, path, contentType, body) {
  return new Promise(function (resolve, reject) {
    const req = http.request({
      port: port,
      method: 'POST',
      path: path,
      headers: {
        'Content-Type': contentType,
        'Content-Length': body.length
      }
    }, function (res) {
      let data = '';
      res.on('data', function (c) { data += c; });
      res.on('end', function () { resolve({ status: res.statusCode, body: data }); });
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('upload within the limit is accepted', async function () {
  const server = await startApp();
  try {
    const res = await upload(server.address().port, 512);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body, '512');
  } finally {
    server.close();
  }
});

test('upload over the limit is rejected with 413', async function () {
  const server = await startApp();
  try {
    const res = await upload(server.address().port, 4096);
    assert.strictEqual(res.status, 413);
  } finally {
    server.close();
  }
});

test('multipart text fields are capped', async function () {
  const server = await startApp();
  try {
    let parts = '';
    for (let i = 0; i < 100; i++) {
      parts += '--' + boundary + '\r\nContent-Disposition: form-data; name="f' + i + '"\r\n\r\nv\r\n';
    }
    const body = Buffer.from(parts + '--' + boundary + '--\r\n');
    const res = await post(server.address().port, '/fields', 'multipart/form-data; boundary=' + boundary, body);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body, '20');
  } finally {
    server.close();
  }
});

test('malformed multipart content type does not cause catastrophic backtracking', async function () {
  const server = await startApp();
  try {
    const contentType = 'multipart/form-data; boundary=x' + ';'.repeat(40) + '!';
    const started = Date.now();
    await post(server.address().port, '/fields', contentType, Buffer.from('x'));
    assert.ok(Date.now() - started < 1000);
  } finally {
    server.close();
  }
});
