const tap = require('tap')
const mongooseUtils = require('mongoose/lib/utils')

const payloads = ['__proto__.polluted', 'constructor.prototype.polluted']

payloads.forEach((path) => {
  tap.test(`mongoose path setter ignores ${path}`, (t) => {
    try {
      mongooseUtils.setValue(path, 'yes', {})
    } catch (err) {
      // Rejecting the path outright is also safe.
    }
    t.equal({}.polluted, undefined, 'Object.prototype was not polluted')
    delete Object.prototype.polluted
    t.end()
  })
})
