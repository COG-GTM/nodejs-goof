// Regression test for CVE-2020-8158 / SNYK-JS-TYPEORM-590152.
// Run with: node tests/typeorm-prototype-pollution.test.js
const assert = require('assert')
const { OrmUtils } = require('typeorm/util/OrmUtils')

const where = JSON.parse('{"__proto__": {"polluted": "yes"}, "constructor": {"prototype": {"polluted2": "yes"}}}')
OrmUtils.mergeDeep({}, { where })

assert.strictEqual({}.polluted, undefined, 'typeorm mergeDeep polluted Object.prototype via __proto__')
assert.strictEqual({}.polluted2, undefined, 'typeorm mergeDeep polluted Object.prototype via constructor.prototype')
console.log('ok - typeorm where clause does not pollute Object.prototype')
