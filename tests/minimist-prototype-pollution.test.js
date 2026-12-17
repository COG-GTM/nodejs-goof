const tap = require('tap')
const minimist = require('minimist')

const payloads = [
  ['--__proto__.polluted', 'yes'],
  ['--constructor.prototype.polluted', 'yes'],
  ['--_.__proto__.polluted', 'yes'],
  ['--_.constructor.prototype.polluted', 'yes']
]

payloads.forEach((args) => {
  tap.test(`minimist ignores ${args[0]}`, (t) => {
    minimist(args)
    t.equal(({}).polluted, undefined)
    delete Object.prototype.polluted
    t.end()
  })
})
