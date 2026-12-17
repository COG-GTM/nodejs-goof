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
  var app = timedRender(t, '['.repeat(32000));
  t.ok(app.elapsed < 1000, 'rendered 32k-char payload in ' + app.elapsed + 'ms');
  ['['.repeat(4990), 'a'.repeat(4990) + '@', '_a'.repeat(2495)].forEach(function (payload) {
    var result = timedRender(t, '**b** ' + payload);
    t.match(result.html, /<strong>b<\/strong>/, 'parsed as Markdown');
    t.ok(result.elapsed < 250, 'rendered ' + result.html.length + '-char output in ' + result.elapsed + 'ms');
  });
  t.end();
});

test('marked renders malformed link definitions without catastrophic backtracking (CVE-2022-21680)', function (t) {
  var result = timedRender(t, '[a]:' + ' '.repeat(2000) + 'b' + ' '.repeat(2000) + '"');
  t.ok(result.elapsed < 1000, 'rendered link definition payload in ' + result.elapsed + 'ms');
  t.end();
});

test('tables with short rows are not padded into huge cell grids', function (t) {
  var result = timedRender(t, '|a'.repeat(600) + '|\n' + '|-'.repeat(600) + '|\n' + '|\n'.repeat(1200));
  t.ok(result.elapsed < 1000, 'rendered 4.8k-char table payload in ' + result.elapsed + 'ms');
  t.ok(result.html.length < 10000, 'output stayed at ' + result.html.length + ' chars');
  t.end();
});

test('long todos with quadratic inline patterns render as escaped text', function (t) {
  var email = timedRender(t, 'a'.repeat(100000) + '@');
  t.ok(email.elapsed < 1000, 'rendered 100k-char email scan payload in ' + email.elapsed + 'ms');
  var emphasis = timedRender(t, '_a'.repeat(50000));
  t.ok(emphasis.elapsed < 1000, 'rendered 100k-char emphasis payload in ' + emphasis.elapsed + 'ms');
  var html = marked('**' + 'a'.repeat(5000) + '** <script>alert(1)</script>');
  t.notMatch(html, /<strong>|<script>/);
  t.match(html, /&lt;script&gt;/);
  t.end();
});

test('marked still renders normal tables', function (t) {
  t.match(marked('| a | b |\n|---|---|\n| 1 | 2 |'), /<td>1<\/td>/);
  t.match(marked('| a | b |\n|---|---|\n| 1 | 2 |\n\n\n\n\n\n\n\n'), /<td>1<\/td>/, 'trailing blank lines');
  t.match(marked('a|b|c|d\n-|-|-|-\n1\n2\n3\n4\n5'), /<td>5<\/td>/, 'small sparse table');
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
