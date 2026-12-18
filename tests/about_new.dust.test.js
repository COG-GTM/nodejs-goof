const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const mongoose = require('mongoose');
const cons = require('consolidate');

mongoose.model('Todo', new mongoose.Schema({}));
mongoose.model('User', new mongoose.Schema({}));
const routes = require('../routes');

function renderAboutNew(query) {
  return new Promise((resolve, reject) => {
    const res = {
      render: (view, locals) => cons.dust(path.join(__dirname, '..', 'views', view), locals, (err, html) => err ? reject(err) : resolve(html))
    };
    routes.about_new({ query }, res);
  });
}

test('array device payload is not executed', async () => {
  global.__dustPwned = false;
  const html = await renderAboutNew({ device: ["';global.__dustPwned=true;'"] });
  assert.strictEqual(global.__dustPwned, false);
  assert.match(html, /font-size: x-large/);
});

test('string device payload is escaped and not executed', async () => {
  global.__dustPwned = false;
  const html = await renderAboutNew({ device: "';global.__dustPwned=true;'<b>" });
  assert.strictEqual(global.__dustPwned, false);
  assert.ok(!html.includes('<b>'));
});

test('device=Desktop keeps the desktop layout', async () => {
  const html = await renderAboutNew({ device: 'Desktop' });
  assert.match(html, /font-size: medium/);
});

test('device with quote-breaking characters still renders', async () => {
  const html = await renderAboutNew({ device: '\\' });
  assert.match(html, /font-size: x-large/);
});
