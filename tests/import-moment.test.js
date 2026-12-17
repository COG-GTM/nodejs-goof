var fs = require('fs');
var os = require('os');
var path = require('path');
var tap = require('tap');
var mongoose = require('mongoose');

mongoose.model('Todo', new mongoose.Schema({ content: String, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
var Todo = mongoose.model('Todo');
var saved = [];
Todo.prototype.save = function (cb) { saved.push(this.content); cb(null, this); };

var moment = require('moment');
moment.suppressDeprecationWarnings = true;
var routes = require('../routes');

function runImport(text) {
  saved = [];
  routes.import({ files: { importFile: { data: Buffer.from(text, 'ascii') } } },
    { redirect: function () {} }, function (err) { throw err; });
  return new Promise(function (resolve) { setTimeout(function () { resolve(saved); }, 50); });
}

tap.test('import does not require files outside moment/locale', function (t) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goof-locale-'));
  fs.writeFileSync(path.join(dir, 'payload.js'), 'global.__goofPayloadLoaded = true;');
  var traversal = path.relative(path.join(path.dirname(require.resolve('moment')), 'locale'),
    path.join(dir, 'payload'));
  t.match(traversal, /^\.\.[\\/]/);

  return runImport('a,2020-01-01,' + traversal + ',YYYY').then(function (items) {
    t.notOk(global.__goofPayloadLoaded, 'payload must not be loaded via the import route');
    t.same(items, ['a']);

    moment.locale(traversal);
    t.notOk(global.__goofPayloadLoaded, 'payload must not be loaded via moment.locale');
    moment.locale('en');
  });
});

tap.test('import still formats dates with a known locale', function (t) {
  return runImport('a,2020-01-15,FR,MMMM').then(function (items) {
    t.same(items, ['a [janvier]']);
    moment.locale('en');
  });
});

tap.test('import resolves regional locale variants', function (t) {
  return runImport('a,2020-01-15,en_GB,L\nb,2020-01-15,fr-FR,MMMM\nc,2020-01-15,en-GB-x-demo,L\nd,2020-01-15,zh-TW-x-demo,L')
    .then(function (items) {
      t.same(items, ['a [15/01/2020]', 'b [janvier]', 'c [15/01/2020]', 'd [2020/01/15]']);
      moment.locale('en');
    });
});

tap.test('long locale strings are matched quickly', function (t) {
  var start = Date.now();
  return runImport('a,2020-01-15,' + 'a-'.repeat(25000) + ',L').then(function (items) {
    t.same(items, ['a']);
    t.ok(Date.now() - start < 500, 'imported in ' + (Date.now() - start) + 'ms');
  });
});

tap.test('long date strings parse quickly (ReDoS)', function (t) {
  var start = Date.now();
  moment('1'.repeat(50000) + '!', 'MMM');
  moment('('.repeat(50000));
  t.ok(Date.now() - start < 500, 'parsed in ' + (Date.now() - start) + 'ms');
  t.end();
});
