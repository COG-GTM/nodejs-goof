const test = require('node:test');
const assert = require('node:assert');
const { version } = require('jquery/package.json');

// CVE-2015-9251, CVE-2019-11358, CVE-2020-11022, CVE-2020-11023 are fixed in jquery 3.5.0
test('bundled jquery is >= 3.5.0', () => {
  const [major, minor] = version.split('.').map(Number);
  assert.ok(major > 3 || (major === 3 && minor >= 5), `jquery ${version} is vulnerable`);
});
