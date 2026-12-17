const path = require('path')
const tap = require('tap')

const copies = {
  root: require.resolve('minimist'),
  typeorm: require.resolve('minimist', { paths: [path.dirname(require.resolve('typeorm/package.json'))] })
}

const payloads = [
  ['--__proto__.polluted', 'yes'],
  ['--constructor.prototype.polluted', 'yes'],
  ['--_.__proto__.polluted', 'yes'],
  ['--_.constructor.prototype.polluted', 'yes'],
  ['--_.constructor.constructor.prototype.polluted', 'yes']
]

Object.keys(copies).forEach((name) => {
  const minimist = require(copies[name])
  payloads.forEach((args) => {
    tap.test(`${name} minimist ignores ${args[0]}`, (t) => {
      minimist(args)
      t.equal(({}).polluted, undefined)
      t.equal([].polluted, undefined)
      t.equal((() => {}).polluted, undefined)
      delete Object.prototype.polluted
      delete Array.prototype.polluted
      delete Function.prototype.polluted
      t.end()
    })
  })
})
