const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const path = require('node:path');
const st = require('st');

const mount = st({ path: path.join(__dirname, '..', 'public'), url: '/public', cache: false });

function get(server, urlPath) {
  return new Promise((resolve, reject) => {
    const { port } = server.address();
    http.get({ host: '127.0.0.1', port, path: urlPath }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

test('st static mount does not serve files outside ./public', async (t) => {
  const server = http.createServer((req, res) => {
    if (!mount(req, res)) { res.statusCode = 404; res.end('not found'); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());

  for (const p of ['/public/%2e%2e/app.js', '/public/%2e%2e/%2e%2e/%2e%2e/etc/passwd', '/public/%2E%2E%2Fapp.js']) {
    const res = await get(server, p);
    assert.ok(res.status === 403 || res.status === 404, `${p} returned ${res.status}`);
    assert.ok(!res.body.includes("require('express')") && !res.body.includes('root:'), `${p} leaked file contents`);
  }

  const ok = await get(server, '/public/robots.txt');
  assert.strictEqual(ok.status, 200);
});
