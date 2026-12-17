const tap = require('tap');
const fs = require('fs');
const os = require('os');
const path = require('path');
const childProcess = require('child_process');
const mongoose = require('mongoose');

const spawned = [];
const calls = [];
['exec', 'execFile'].forEach(function (name) {
  const real = childProcess[name];
  childProcess[name] = function () {
    const args = Array.prototype.slice.call(arguments);
    calls.push({ name: name, args: args.slice(0, -1) });
    const cb = args.pop();
    const done = new Promise(function (resolve) {
      args.push(function () {
        cb.apply(null, arguments);
        resolve();
      });
    });
    spawned.push(done);
    return real.apply(childProcess, args);
  };
});

mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
mongoose.model('Todo').prototype.save = function () {
  return Promise.resolve(this);
};

const routes = require('../routes');

function postTodo(content) {
  return new Promise(function (resolve, reject) {
    const res = {
      setHeader: function () {},
      status: function () { return res; },
      send: resolve,
    };
    routes.create({ body: { content: content } }, res, reject);
  });
}

tap.test('POST /create does not run shell commands from the image URL', function (t) {
  const marker = path.join(os.tmpdir(), 'goof-cmd-injection-' + process.pid);
  try { fs.unlinkSync(marker); } catch (e) {}
  calls.length = 0;

  return postTodo('![alt text](http://127.0.0.1:1/a.png; touch ' + marker + ' "title")')
    .then(function () { return Promise.all(spawned); })
    .then(function () {
      t.same(calls, [], 'malformed image URL is not passed to identify');
      t.notOk(fs.existsSync(marker), 'injected shell command must not execute');
      try { fs.unlinkSync(marker); } catch (e) {}
    });
});

tap.test('POST /create passes the image URL to identify without a shell', function (t) {
  const marker = path.join(os.tmpdir(), 'goof-cmd-subst-' + process.pid);
  const url = 'http://127.0.0.1:1/$(touch${IFS}' + marker + ').png';
  try { fs.unlinkSync(marker); } catch (e) {}
  calls.length = 0;

  return postTodo('![alt text](' + url + '  "title")')
    .then(function () { return Promise.all(spawned); })
    .then(function () {
      t.same(calls, [{ name: 'execFile', args: ['identify', [url]] }], 'identify runs via execFile with the URL as one argument');
      t.notOk(fs.existsSync(marker), 'command substitution in the URL must not execute');
      try { fs.unlinkSync(marker); } catch (e) {}
    });
});
