var test = require('tap').test;
var marked = require('../markdown');

function timedRender(t, payload) {
  var start = Date.now();
  var html = marked(payload);
  var elapsed = Date.now() - start;
  t.notMatch(html, /An error occurred/, 'rendered without a silent marked error');
  return { html: html, elapsed: elapsed };
}

test('marked renders todo content without quadratic inline.text scanning (SNYK-JS-MARKED-174116)', function (t) {
  var result = timedRender(t, '['.repeat(32000));
  t.ok(result.elapsed < 1000, 'rendered 32k-char payload in ' + result.elapsed + 'ms');
  t.end();
});

test('marked renders malformed link definitions without catastrophic backtracking (CVE-2022-21680)', function (t) {
  var result = timedRender(t, '[a]:' + ' '.repeat(2000) + 'b' + ' '.repeat(2000) + '"');
  t.ok(result.elapsed < 1000, 'rendered link definition payload in ' + result.elapsed + 'ms');
  t.end();
});

test('tables with short rows are not padded into huge cell grids', function (t) {
  var result = timedRender(t, '|a'.repeat(12500) + '|\n' + '|-'.repeat(12500) + '|\n' + '|\n'.repeat(25000));
  t.ok(result.elapsed < 2000, 'rendered 100k-char table payload in ' + result.elapsed + 'ms');
  t.ok(result.html.length < 200000, 'output stayed at ' + result.html.length + ' chars');
  t.end();
});

test('many paragraphs and table cells lex in linear time', function (t) {
  var paragraphs = timedRender(t, 'a\n\n'.repeat(33000));
  t.ok(paragraphs.elapsed < 1000, 'rendered 33k paragraphs in ' + paragraphs.elapsed + 'ms');
  var table = timedRender(t, '|a'.repeat(30) + '|\n' + '|-'.repeat(30) + '|\n' + ('|b'.repeat(30) + '|\n').repeat(1500));
  t.ok(table.elapsed < 1000, 'rendered 45k table cells in ' + table.elapsed + 'ms');
  t.end();
});

test('marked still renders normal tables', function (t) {
  var html = marked('| a | b |\n|---|---|\n| 1 | 2 |');
  t.match(html, /<td>1<\/td>/);
  t.end();
});

test('marked still sanitizes HTML in todo content', function (t) {
  var html = marked('**buy** <script>alert(1)</script>');
  t.match(html, /<strong>buy<\/strong>/);
  t.notMatch(html, /<script>/);
  t.end();
});

test('todo list view renders todo content through the app markdown renderer', function (t) {
  var ejs = require('ejs');
  var path = require('path');
  var view = require('fs').readFileSync(path.join(__dirname, '..', 'views', 'index.ejs'), 'utf8');
  var todoLink = view.match(/<a class="update-link".*<\/a>/)[0];
  var html = ejs.render(todoLink, { todo: { _id: '1', content: '**buy milk**' }, marked: marked });
  t.match(html, /<strong>buy milk<\/strong>/);
  t.end();
});
