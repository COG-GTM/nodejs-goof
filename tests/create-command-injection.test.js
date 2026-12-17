const tap = require('tap');
const childProcess = require('child_process');
const mongoose = require('mongoose');

const execCalls = [];
const execFileCalls = [];
childProcess.exec = function (cmd) { execCalls.push(cmd); };
childProcess.execFile = function (file, args, options) {
  execFileCalls.push(typeof options === 'object' && options.shell ? [file, args, options] : [file, args]);
};

mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
mongoose.model('Todo').prototype.save = function () {};

const routes = require('../routes');

function create(content) {
  execCalls.length = 0;
  execFileCalls.length = 0;
  routes.create({ body: { content: content } }, {}, function () {});
}

tap.test('shell metacharacters in image URL are never run through a shell', function (t) {
  create('![alt text](http://example.com/a.png;id " )');
  t.same(execCalls, []);
  t.same(execFileCalls, [['identify', ['http://example.com/a.png;id']]]);
  t.end();
});

tap.test('image URL that does not parse is not passed to identify', function (t) {
  create('![alt text](http://x; id " )');
  t.same(execCalls, []);
  t.same(execFileCalls, []);
  t.end();
});

tap.test('non-http(s) URL is not passed to identify', function (t) {
  create('![alt text](httpx://example.com/a.png " )');
  t.same(execCalls, []);
  t.same(execFileCalls, []);
  t.end();
});

tap.test('valid https image URL is passed as a single argument', function (t) {
  create('![alt text](https://example.com/a.png " )');
  t.same(execFileCalls, [['identify', ['https://example.com/a.png']]]);
  t.end();
});
