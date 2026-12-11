// Regression test: the /import locale column must not be usable to require() arbitrary files.
// Run with: npm run test:regression
var fs = require('fs');
var os = require('os');
var path = require('path');
var http = require('http');
var tap = require('tap');
var express = require('express');
var fileUpload = require('express-fileupload');
var mongoose = require('mongoose');

mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));

var saved = [];
mongoose.model('Todo').prototype.save = function (cb) {
  saved.push(String(this.content));
  cb(null, { content: String(this.content) }, 1);
};

var moment = require('moment');
var localeCalls = [];
var originalLocale = moment.locale;
moment.locale = function (name) {
  if (name !== undefined) localeCalls.push(name);
  return originalLocale.apply(this, arguments);
};

var routes = require('../routes');

var app = express();
app.use(fileUpload());
app.post('/import', routes.import);

function postImport(port, csv, cb) {
  var boundary = '----goofimporttest';
  var body = Buffer.from(
    '--' + boundary + '\r\n' +
    'Content-Disposition: form-data; name="importFile"; filename="import.csv"\r\n' +
    'Content-Type: text/plain\r\n\r\n' +
    csv + '\r\n' +
    '--' + boundary + '--\r\n'
  );
  var req = http.request({
    host: '127.0.0.1',
    port: port,
    method: 'POST',
    path: '/import',
    headers: {
      'Content-Type': 'multipart/form-data; boundary=' + boundary,
      'Content-Length': body.length,
    },
  }, function (res) {
    res.resume();
    res.on('end', function () { cb(res); });
  });
  req.end(body);
}

tap.test('import does not require files outside moment/locale', function (t) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goof-locale-'));
  var marker = path.join(dir, 'pwned');
  fs.writeFileSync(path.join(dir, 'evil.js'),
    'require("fs").writeFileSync(' + JSON.stringify(marker) + ', "ran");\n');
  var localeDir = path.join(path.dirname(require.resolve('moment')), 'locale');
  var traversal = path.relative(localeDir, path.join(dir, 'evil'));
  t.match(traversal, /^\.\.[\/\\]/, 'payload is a ../ traversal');

  var csv = [
    'b,2020-01-01,fr,dddd',
    'c,2020-01-01,en_GB,MMMM',
    'd,2020-01-01,fr-CA-extra,dddd',
    'e,2020-01-01,x-pseudo,YYYY',
    'a,2020-01-01,' + traversal + ',YYYY',
  ].join('\n');

  var server = app.listen(0, '127.0.0.1', function () {
    postImport(server.address().port, csv, function (res) {
      server.close();
      t.equal(res.statusCode, 302, 'import redirects');
      t.notOk(fs.existsSync(marker), 'uploaded evil.js was not executed');
      t.same(localeCalls, ['fr', 'en-gb', 'fr-ca', 'x-pseudo'], 'only shipped locales reach moment.locale');
      t.same(saved, ['b [mercredi]', 'c [January]', 'd [mercredi]', 'e [2020]', 'a [2020]'],
        'valid locales still format dates');
      fs.rmSync(dir, { recursive: true, force: true });
      t.end();
    });
  });
});
