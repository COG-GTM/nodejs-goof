const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const hbs = require('../hbs-engine')

const views = path.join(__dirname, '..', 'views')

function render (file, data, proto = Object.prototype) {
  const options = Object.assign(Object.create(proto), { settings: { views }, cache: false }, data)
  return new Promise((resolve, reject) => {
    hbs.__express(file, options, (err, html) => err ? reject(err) : resolve(html))
  })
}

// handlebars < 4.6 resolves inherited properties such as __proto__, the
// primitive behind CVE-2019-19919 / CVE-2021-23369 / CVE-2021-23383.
test('handlebars denies template access to the prototype chain', () => {
  const out = hbs.handlebars.compile('{{#if __proto__}}reachable{{/if}}')({})
  assert.strictEqual(out, '')
})

test('the registered hbs view engine does not resolve inherited properties', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hbs-'))
  const file = path.join(dir, 'proto.hbs')
  fs.writeFileSync(file, '[{{inherited}}][{{#if toString}}method{{/if}}]')
  try {
    assert.strictEqual(await render(file, { layout: false }, { inherited: 'reachable' }), '[][]')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('account.hbs still renders posted profile data escaped', async () => {
  const html = await render(path.join(views, 'account.hbs'), { firstname: 'Alice<script>', lastname: 'Smith' })
  assert.ok(html.includes('Account details for: Alice&lt;script&gt;'))
  assert.ok(!html.includes('Alice<script>'))
})
