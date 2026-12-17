// Regression check for CVE-2020-8158 / CVE-2022-33171: typeorm must be >= 0.3.0.
const assert = require('assert')
const fs = require('fs')
const path = require('path')

const pkgPath = path.join(path.dirname(require.resolve('typeorm')), 'package.json')
const { version } = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const [major, minor] = version.split('.').map(Number)
assert(major > 0 || minor >= 3, `typeorm ${version} is vulnerable; expected >= 0.3.0`)
console.log(`typeorm ${version} OK`)
