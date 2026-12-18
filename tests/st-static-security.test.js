// Regression check for st CVE-2014-3744 (directory traversal) and CVE-2017-16224 (open redirect).
// Mounts st exactly as app.js does and fails if either issue is reachable. Run: node tests/st-static-security.test.js
const assert = require('assert');
const http = require('http');
const path = require('path');
const st = require('st');

const mount = st({ path: path.join(__dirname, '..', 'public'), url: '/public', cache: false });
const server = http.createServer((req, res) => {
  if (!mount(req, res)) { res.statusCode = 404; res.end('not found'); }
});

const get = (port, reqPath) => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port, path: reqPath }, (res) => {
    let body = '';
    res.on('data', (c) => { body += c; });
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
  }).on('error', reject);
});

const traversal = [
  '/public/%2e%2e/package.json',
  '/public/%2e%2e/%2e%2e/%2e%2e/%2e%2e/etc/passwd',
  '/public/..%2fpackage.json',
  '/public/%2e%2e%2fpackage.json',
];

server.listen(0, '127.0.0.1', async () => {
  const { port } = server.address();
  let failed = false;
  try {
    const ok = await get(port, '/public/robots.txt');
    assert.strictEqual(ok.status, 200, 'expected /public/robots.txt to be served');

    for (const p of traversal) {
      const r = await get(port, p);
      const leaked = r.status === 200 && /"name"\s*:\s*"goof"|root:/.test(r.body);
      console.log(`${leaked ? 'FAIL' : 'ok  '} traversal ${p} -> ${r.status}`);
      if (leaked) failed = true;
    }

    const redirect = await get(port, '/public//evil.example.com/%2e%2e');
    const loc = redirect.headers.location || '';
    const offsite = /^\/\/|^https?:\/\//i.test(loc) && loc.includes('evil.example.com');
    console.log(`${offsite ? 'FAIL' : 'ok  '} open redirect -> ${redirect.status} ${loc}`);
    if (offsite) failed = true;
  } catch (e) {
    console.error(e);
    failed = true;
  }
  console.log(`st@${require('st/package.json').version}: ${failed ? 'VULNERABLE' : 'not vulnerable'}`);
  server.close();
  process.exitCode = failed ? 1 : 0;
});
