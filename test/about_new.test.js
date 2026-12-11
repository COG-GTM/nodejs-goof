'use strict';

// Regression test for server-side template injection via the `device`
// query parameter on GET /about_new (dustjs-helpers `@if` eval).
var http = require('http');
var path = require('path');
var express = require('express');
var cons = require('consolidate');
var dustHelpers = require('dustjs-helpers');
var mongoose = require('mongoose');
var tap = require('tap');

// routes/index.js looks up these models at require time; register them
// without opening a database connection.
mongoose.model('Todo', new mongoose.Schema({}));
mongoose.model('User', new mongoose.Schema({}));
var routes = require('../routes');

var app = express();
app.engine('dust', cons.dust);
cons.dust.helpers = dustHelpers;
app.set('views', path.join(__dirname, '..', 'views'));
app.get('/about_new', routes.about_new);

function get(server, query, cb) {
  var port = server.address().port;
  http.get({ host: '127.0.0.1', port: port, path: '/about_new?' + query }, function (res) {
    var body = '';
    res.setEncoding('utf8');
    res.on('data', function (chunk) { body += chunk; });
    res.on('end', function () { cb(null, res, body); });
  }).on('error', cb);
}

var server = app.listen(0, '127.0.0.1', function () {
  tap.tearDown(function () { server.close(); });

  tap.test('Desktop device renders medium font', function (t) {
    get(server, 'device=Desktop', function (err, res, body) {
      t.error(err);
      t.equal(res.statusCode, 200);
      t.match(body, /font-size: medium/);
      t.match(body, /Device string \(debug\): Desktop/);
      t.end();
    });
  });

  tap.test('other device renders x-large font', function (t) {
    get(server, 'device=Mobile', function (err, res, body) {
      t.error(err);
      t.equal(res.statusCode, 200);
      t.match(body, /font-size: x-large/);
      t.match(body, /Device string \(debug\): Mobile/);
      t.end();
    });
  });

  tap.test('missing device renders x-large font', function (t) {
    get(server, '', function (err, res, body) {
      t.error(err);
      t.equal(res.statusCode, 200);
      t.match(body, /font-size: x-large/);
      t.end();
    });
  });

  var payload = "x'+(global.__goofAboutNewPwned=1)+'";
  var escapedPayload = 'x&#39;+(global.__goofAboutNewPwned=1)+&#39;';
  [
    ['string', 'device=' + encodeURIComponent(payload), escapedPayload],
    ['array', 'device[]=' + encodeURIComponent(payload), ''],
    ['object', 'device[a]=' + encodeURIComponent(payload), '']
  ].forEach(function (c) {
    tap.test('device ' + c[0] + ' payload is not evaluated', function (t) {
      delete global.__goofAboutNewPwned;
      get(server, c[1], function (err, res, body) {
        t.error(err);
        t.equal(res.statusCode, 200);
        t.equal(global.__goofAboutNewPwned, undefined, 'injected JS must not run');
        t.ok(body.indexOf('Device string (debug): ' + c[2] + '</div>') !== -1,
          'debug line shows the expected escaped value');
        t.match(body, /font-size: x-large/);
        t.end();
      });
    });
  });
});
