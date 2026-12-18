const test = require('node:test');
const assert = require('node:assert');
const lock = require('../package-lock.json');

test('npmconf and ini < 1.3.6 are not installed', () => {
  for (const [path, pkg] of Object.entries(lock.packages)) {
    assert.ok(!path.endsWith('node_modules/npmconf'), `${path} is present`);
    if (path.endsWith('node_modules/ini')) {
      const [major, minor, patch] = pkg.version.split('.').map(Number);
      assert.ok(major > 1 || (major === 1 && (minor > 3 || (minor === 3 && patch >= 6))), `${path}@${pkg.version} is vulnerable to CVE-2020-7788`);
    }
  }
});
