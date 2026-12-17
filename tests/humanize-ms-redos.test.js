var tap = require('tap');
var hms = require(process.env.HMS_PATH || 'humanize-ms');

tap.test('humanize-ms parses a crafted 50 KB reminder quickly (CVE-2015-8315)', function (t) {
  var payload = new Array(50 * 1024).join('5') + ' minutea';
  var start = Date.now();
  hms(payload);
  var elapsed = Date.now() - start;
  t.ok(elapsed < 1000, 'parsed in ' + elapsed + 'ms');
  t.end();
});

tap.test('humanize-ms still parses normal reminders', function (t) {
  t.equal(hms('5 minutes'), 300000);
  t.equal(hms('1d'), 86400000);
  t.end();
});

var mongoose = require('mongoose');
mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
mongoose.model('Todo').prototype.save = function (cb) { cb(null, this); };
var routes = require('../routes');

function createTodo(content, cb) {
  var res = {
    setHeader: function () {},
    status: function () { return res; },
    send: function (body) { cb(null, Buffer.from(body, 'base64').toString()); }
  };
  routes.create({ body: { content: content } }, res, cb);
}

tap.test('create appends a parsed reminder', function (t) {
  createTodo('call mom in 5 minutes', function (err, saved) {
    t.error(err);
    t.equal(saved, 'call mom [5m]');
    t.end();
  });
});

tap.test('create saves a todo with an empty reminder', function (t) {
  createTodo('call mom in ', function (err, saved) {
    t.error(err);
    t.equal(saved, 'call mom');
    t.end();
  });
});

tap.test('create skips a crafted 50 KB reminder quickly', function (t) {
  var start = Date.now();
  createTodo('x in ' + new Array(50 * 1024).join('5') + ' minutea', function (err, saved) {
    var elapsed = Date.now() - start;
    t.error(err);
    t.equal(saved, 'x');
    t.ok(elapsed < 1000, 'created in ' + elapsed + 'ms');
    t.end();
  });
});

tap.test('create ignores a negative reminder', function (t) {
  createTodo('call mom in -5 minutes', function (err, saved) {
    t.error(err);
    t.equal(saved, 'call mom');
    t.end();
  });
});
