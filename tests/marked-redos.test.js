var test = require('tap').test;
var marked = require('marked');

marked.setOptions({ sanitize: true });

test('marked renders todo content without quadratic inline.text scanning (SNYK-JS-MARKED-174116)', function (t) {
  var payload = '['.repeat(32000);
  var start = Date.now();
  marked(payload);
  var elapsed = Date.now() - start;
  t.ok(elapsed < 500, 'rendered 32k-char payload in ' + elapsed + 'ms');
  t.end();
});

test('marked still sanitizes HTML in todo content', function (t) {
  var html = marked('**buy** <script>alert(1)</script>');
  t.match(html, /<strong>buy<\/strong>/);
  t.notMatch(html, /<script>/);
  t.end();
});
