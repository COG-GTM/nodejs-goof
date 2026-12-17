var tap = require('tap');
var mqueryVersion = require('mquery/package.json').version;

// CVE-2020-35149: mquery < 3.2.3 merges query options without a prototype guard.
tap.test('mquery is patched against CVE-2020-35149', function (t) {
  var parts = mqueryVersion.split('.').map(Number);
  var patched = parts[0] > 3 || (parts[0] === 3 && (parts[1] > 2 || (parts[1] === 2 && parts[2] >= 3)));
  t.ok(patched, 'mquery ' + mqueryVersion + ' should be >= 3.2.3');
  t.end();
});
