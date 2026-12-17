var tap = require('tap');
var fs = require('fs');
var os = require('os');
var path = require('path');
var childProcess = require('child_process');
var mongoose = require('mongoose');

var spawned = [];
var calls = [];
['exec', 'execFile'].forEach(function (name) {
  var real = childProcess[name];
  childProcess[name] = function () {
    var args = Array.prototype.slice.call(arguments);
    calls.push({ name: name, args: args.slice(0, -1) });
    var cb = args.pop();
    var done = new Promise(function (resolve) {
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
mongoose.model('Todo').prototype.save = function (cb) {
  cb(null, this);
};

var routes = require('../routes');

function postTodo(content) {
  return new Promise(function (resolve, reject) {
    var res = {
      setHeader: function () {},
      status: function () { return res; },
      send: resolve,
    };
    routes.create({ body: { content: content } }, res, reject);
  });
}

tap.test('POST /create does not run shell commands from the image URL', function (t) {
  var marker = path.join(os.tmpdir(), 'goof-cmd-injection-' + process.pid);
  try { fs.unlinkSync(marker); } catch (e) {}

  return postTodo('![alt text](http://example.com/a.png; touch ' + marker + ' "title")')
    .then(function () { return Promise.all(spawned); })
    .then(function () {
      t.notOk(fs.existsSync(marker), 'injected shell command must not execute');
      try { fs.unlinkSync(marker); } catch (e) {}
    });
});

tap.test('POST /create passes the image URL to identify without a shell', function (t) {
  var marker = path.join(os.tmpdir(), 'goof-cmd-subst-' + process.pid);
  var url = 'http://example.com/$(touch${IFS}' + marker + ').png';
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
