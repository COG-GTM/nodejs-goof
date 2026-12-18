// Regression check: jQuery < 3.5.0 has XSS bugs (CVE-2015-9251, CVE-2019-11358, CVE-2020-11022, CVE-2020-11023).
// Run with: node tests/jquery-version.test.js
const assert = require('assert');
const { version } = require('jquery/package.json');

const [major, minor] = version.split('.').map(Number);
assert(major > 3 || (major === 3 && minor >= 5), `jquery ${version} is vulnerable; need >= 3.5.0`);
console.log(`ok - jquery ${version} >= 3.5.0`);
