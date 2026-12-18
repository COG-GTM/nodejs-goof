const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const bodyParser = require('body-parser');
const hbs = require('hbs');
const mongoose = require('mongoose');

mongoose.model('Todo', new mongoose.Schema({ content: String }));
mongoose.model('User', new mongoose.Schema({ username: String }));
const routes = require('../routes');

const MARKER = 'CHAR199_SECRET_MARKER';

function buildApp() {
  const app = express();
  app.engine('hbs', hbs.__express);
  app.set('views', path.join(__dirname, '..', 'views'));
  app.set('view engine', 'ejs');
  app.use(bodyParser.json());
  app.post('/account_details', routes.save_account_details);
  return app;
}

test('POST /account_details ignores caller-supplied hbs view options', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'char199-'));
  const secretFile = path.join(dir, 'secret.hbs');
  fs.writeFileSync(secretFile, MARKER);
  const server = buildApp().listen(0);
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/account_details`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.com',
        phone: '0501234567',
        firstname: 'Alice',
        lastname: 'Example',
        country: 'IL',
        layout: path.relative(path.join(__dirname, '..', 'views'), secretFile),
      }),
    });
    const body = await res.text();
    assert.strictEqual(res.status, 200);
    assert.ok(!body.includes(MARKER), 'caller-supplied layout file must not be rendered');
    assert.ok(body.includes('Account details for: Alice'), 'profile should still render');
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
