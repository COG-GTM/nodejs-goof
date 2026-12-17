const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const cons = require('consolidate');
const mongoose = require('mongoose');

mongoose.model('Todo', new mongoose.Schema({}));
mongoose.model('User', new mongoose.Schema({}));

const routes = require('../routes');

const view = path.join(__dirname, '..', 'views', 'about_new.dust');

function renderAboutNew(query) {
  return new Promise((resolve, reject) => {
    const res = {
      render: (name, locals) => {
        assert.strictEqual(name, path.basename(view));
        cons.dust(view, locals, (err, html) => (err ? reject(err) : resolve(html)));
      }
    };
    routes.about_new({ query }, res);
  });
}

test('about_new uses medium font for Desktop', async () => {
  const html = await renderAboutNew({ device: 'Desktop' });
  assert.match(html, /font-size: medium/);
});

test('about_new does not execute code from an array device parameter', async () => {
  global.__dustPwned = false;
  const payload = "Desktop'-(global.__dustPwned=true)-'";
  const html = await renderAboutNew({ device: [payload] });
  assert.strictEqual(global.__dustPwned, false);
  assert.match(html, /font-size: x-large/);
  assert.doesNotMatch(html, /__dustPwned/);
});

test('about_new HTML-escapes the device string', async () => {
  const html = await renderAboutNew({ device: '<script>x</script>' });
  assert.doesNotMatch(html, /<script>x<\/script>/);
  assert.match(html, /&lt;script&gt;/);
});
