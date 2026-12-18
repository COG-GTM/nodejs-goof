const t = require('tap')
const semver = require('semver')
const lock = require('../package-lock.json')

t.test('package-lock has no tar below 8.0.2', t => {
  const tars = Object.entries(lock.packages)
    .filter(([path]) => /(^|\/)node_modules\/tar$/.test(path))
  for (const [path, { version }] of tars) {
    t.ok(semver.gte(version, '8.0.2'), `${path}@${version} >= 8.0.2`)
  }
  t.end()
})
