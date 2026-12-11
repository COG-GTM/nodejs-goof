// Regression test: POST /create must not pass todo content through a shell
// when it calls ImageMagick `identify` on a markdown image URL.
// Run with: npm run test:security
var tap = require('tap');
var fs = require('fs');
var childProcess = require('child_process');
var mongoose = require('mongoose');

mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
mongoose.model('Todo').prototype.save = function (cb) {
  cb(null, this, 1);
};

var calls = [];
['exec', 'execFile'].forEach(function (name) {
  var original = childProcess[name];
  childProcess[name] = function () {
    var args = Array.prototype.slice.call(arguments);
    var cb = args.pop();
    var call = { name: name, args: args };
    call.done = new Promise(function (resolve) {
      args.push(function () {
        cb.apply(null, arguments);
        resolve();
      });
    });
    calls.push(call);
    return original.apply(childProcess, args);
  };
});

var routes = require('../routes');

function create(content) {
  calls = [];
  return new Promise(function (resolve, reject) {
    var res = {
      headers: {},
      setHeader: function (k, v) { this.headers[k] = v; },
      status: function (code) { this.statusCode = code; return this; },
      send: function (body) { this.body = body; resolve(res); },
    };
    routes.create({ body: { content: content } }, res, reject);
  }).then(function (res) {
    return Promise.all(calls.map(function (c) { return c.done; })).then(function () {
      return res;
    });
  });
}

// Payloads with a space are not well-formed URLs and must never reach identify.
// The ${IFS} payload is a valid URL, so it reaches identify as a literal argument.
var payloads = [
  function (m) { return 'http://127.0.0.1:1/a.png;touch ' + m; },
  function (m) { return 'http://127.0.0.1:1/a.png|touch ' + m; },
  function (m) { return 'http://127.0.0.1:1/$(touch ' + m + ')'; },
  function (m) { return 'http://127.0.0.1:1/`touch ' + m + '`'; },
  function (m) { return 'http://127.0.0.1:1/a.png&&touch ' + m; },
  function (m) { return 'http://127.0.0.1:1/$(touch${IFS}' + m + ')'; },
];

payloads.forEach(function (payload, i) {
  tap.test('shell metacharacters in image url are not executed (' + i + ')', function (t) {
    var marker = 'goof-cmdi-' + process.pid + '-' + i;
    try { fs.unlinkSync(marker); } catch (e) {}
    t.teardown(function () { try { fs.unlinkSync(marker); } catch (e) {} });
    var content = '![alt text](' + payload(marker) + ' "title")';
    return create(content).then(function (res) {
      t.equal(res.statusCode, 302);
      t.equal(Buffer.from(res.body, 'base64').toString(), content, 'todo content stored unchanged');
      t.notOk(fs.existsSync(marker), 'injected command did not run');
      t.notOk(calls.some(function (c) { return c.name === 'exec'; }), 'no shell exec used');
      if (payload(marker).indexOf(' ') !== -1) {
        t.equal(calls.length, 0, 'malformed url does not invoke identify');
      } else {
        t.same(calls[0].args.slice(0, 2), ['identify', [payload(marker)]], 'url passed as a single argument');
      }
    });
  });
});

tap.test('legitimate image url is passed to identify as a single argument', function (t) {
  var url = 'http://127.0.0.1:1/img.png';
  var content = '![alt text](' + url + ' "title")';
  return create(content).then(function (res) {
    t.equal(res.statusCode, 302);
    t.equal(Buffer.from(res.body, 'base64').toString(), content);
    t.equal(calls.length, 1);
    t.equal(calls[0].name, 'execFile');
    t.equal(calls[0].args[0], 'identify');
    t.same(calls[0].args[1], [url]);
  });
});

tap.test('extra whitespace before the title still invokes identify', function (t) {
  var url = 'http://127.0.0.1:1/img.png';
  return create('![alt text](' + url + '  "title")').then(function () {
    t.equal(calls.length, 1);
    t.same(calls[0].args[1], [url]);
  });
});

tap.test('plain todo content does not invoke identify', function (t) {
  return create('buy milk').then(function (res) {
    t.equal(res.statusCode, 302);
    t.equal(calls.length, 0);
  });
});
