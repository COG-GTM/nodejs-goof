var tap = require('tap');
var http = require('http');
var express = require('express');

function getQuery(path, cb) {
  var app = express();
  app.get('/', function (req, res) {
    res.json(req.query);
  });
  var server = app.listen(0, function () {
    http.get('http://127.0.0.1:' + server.address().port + path, function (res) {
      var body = '';
      res.on('data', function (chunk) { body += chunk; });
      res.on('end', function () {
        server.close();
        cb(JSON.parse(body));
      });
    });
  });
}

tap.test('query parser drops __proto__ keys', function (t) {
  getQuery('/?a[__proto__][polluted]=1', function (query) {
    t.same(query, {});
    t.end();
  });
});

tap.test('query parser ignores Object.prototype property names', function (t) {
  getQuery('/?a[hasOwnProperty]=1&a[b]=2', function (query) {
    t.same(query, { a: { b: '2' } });
    t.end();
  });
});
