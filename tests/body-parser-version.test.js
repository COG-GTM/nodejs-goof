const test = require('node:test');
const assert = require('node:assert');
const { version } = require('body-parser/package.json');

// CVE-2024-45590 (< 1.20.3), GHSA-v422-hmwv-36x6 (< 1.20.6), GHSA-27r3-jxmh-p828 (< 1.20.9)
test('body-parser is patched against known DoS advisories', () => {
  const [major, minor, patch] = version.split('.').map(Number);
  const patched = major > 1 || (major === 1 && (minor > 20 || (minor === 20 && patch >= 9)));
  assert.ok(patched, `body-parser ${version} is vulnerable; need >= 1.20.9`);
});
