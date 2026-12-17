var tap = require('tap');
var hms = require(process.env.HMS_PATH || 'humanize-ms');

tap.test('humanize-ms parses a crafted 50 KB reminder quickly (CVE-2015-8315)', function (t) {
  var payload = new Array(50 * 1024).join('5') + ' minutea';
  var start = Date.now();
  hms(payload);
  var elapsed = Date.now() - start;
  t.ok(elapsed < 10, 'parsed in ' + elapsed + 'ms');
  t.end();
});

tap.test('humanize-ms still parses normal reminders', function (t) {
  t.equal(hms('5 minutes'), 300000);
  t.equal(hms('1d'), 86400000);
  t.end();
});
