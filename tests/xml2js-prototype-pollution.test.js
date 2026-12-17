const assert = require('assert')
const { test } = require('node:test')
const xml2js = require('xml2js')

test('xml2js does not let a __proto__ element replace an object prototype (CVE-2023-0842)', async () => {
  const xml = '<root><__proto__><isAdmin>true</isAdmin></__proto__></root>'
  const result = await xml2js.parseStringPromise(xml)

  assert.strictEqual(Object.getPrototypeOf(result.root), Object.prototype)
  assert.strictEqual(result.root.isAdmin, undefined)
  assert.ok(Object.prototype.hasOwnProperty.call(result.root, '__proto__'))
})
