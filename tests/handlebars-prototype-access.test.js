const test = require('node:test')
const assert = require('node:assert')
const path = require('path')
const hbs = require('hbs')

const views = path.join(__dirname, '..', 'views')

// handlebars < 4.6 resolves inherited properties such as __proto__, the
// primitive behind CVE-2019-19919 / CVE-2021-23369 / CVE-2021-23383.
test('handlebars denies template access to the prototype chain', () => {
  const out = hbs.handlebars.compile('{{#if __proto__}}reachable{{/if}}')({})
  assert.strictEqual(out, '')
})

test('account.hbs still renders posted profile data escaped', (t, done) => {
  const data = { firstname: 'Alice<script>', lastname: 'Smith', settings: { views }, cache: false }
  hbs.__express(path.join(views, 'account.hbs'), data, (err, html) => {
    assert.ifError(err)
    assert.ok(html.includes('Account details for: Alice&lt;script&gt;'))
    assert.ok(!html.includes('Alice<script>'))
    done()
  })
})
