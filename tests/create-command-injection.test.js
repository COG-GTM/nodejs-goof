const t = require('tap');
const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');

mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
mongoose.model('Todo').prototype.save = function () {
  const todo = { content: this.content };
  return new Promise(function (resolve) { resolve(todo); });
};

const routes = require('../routes/index');

function createTodo(content) {
  return new Promise(function (resolve, reject) {
    const res = {
      setHeader: function () {},
      status: function () { return { send: resolve }; },
    };
    routes.create({ body: { content: content } }, res, reject);
  });
}

t.test('image todo URL is not executed by a shell', async function (t) {
  const marker = path.join(os.tmpdir(), 'goof-cmd-injection-' + process.pid);
  t.teardown(function () { fs.rmSync(marker, { force: true }); });

  await createTodo('![alt text](http://example.com/a.png;touch ' + marker + ' "title")');
  await new Promise(function (r) { setTimeout(r, 1500); });

  t.notOk(fs.existsSync(marker), 'injected command must not run');
});

t.test('plain and image todos are still created', async function (t) {
  t.ok(await createTodo('buy milk'));
  t.ok(await createTodo('![alt text](http://example.com/a.png "title")'));
});
