const test = require('node:test');
const assert = require('node:assert');
const { version } = require('body-parser/package.json');

// CVE-2024-45590: body-parser < 1.20.3 urlencoded parser DoS
test('body-parser is patched against CVE-2024-45590', () => {
  const [major, minor, patch] = version.split('.').map(Number);
  const patched = major > 1 || (major === 1 && (minor > 20 || (minor === 20 && patch >= 3)));
  assert.ok(patched, `body-parser ${version} is vulnerable; need >= 1.20.3`);
});
