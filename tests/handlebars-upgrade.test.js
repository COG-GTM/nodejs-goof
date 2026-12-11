const fs = require('fs')
const path = require('path')
const tap = require('tap')
const hbs = require('hbs')

const viewsDir = path.join(__dirname, '..', 'views')
const fixturesDir = path.join(__dirname, 'fixtures')

function render (data) {
  return new Promise((resolve, reject) => {
    const options = Object.assign({ settings: { views: viewsDir } }, data)
    hbs.__express(path.join(viewsDir, 'account.hbs'), options, (err, html) => err ? reject(err) : resolve(html))
  })
}

tap.test('hbs runs on handlebars >= 4.7.10', (t) => {
  const [major, minor, patch] = hbs.handlebars.VERSION.split('.').map(Number)
  t.ok(major > 4 || (major === 4 && (minor > 7 || (minor === 7 && patch >= 10))),
    `handlebars ${hbs.handlebars.VERSION} must be >= 4.7.10`)
  t.end()
})

tap.test('account.hbs renders the same output with account details', async (t) => {
  const html = await render({
    firstname: 'Alice',
    lastname: 'O\'Neil & <Co>',
    country: 'US',
    phone: '0521234567',
    email: 'alice@example.com'
  })
  t.equal(html, fs.readFileSync(path.join(fixturesDir, 'account-with-details.html'), 'utf8'))
})

tap.test('account.hbs renders the same output without account details', async (t) => {
  const html = await render({})
  t.equal(html, fs.readFileSync(path.join(fixturesDir, 'account-empty.html'), 'utf8'))
})
