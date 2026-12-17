const path = require('path')
const tap = require('tap')

// CVE-2016-10539: negotiator < 0.6.1 parses Accept headers with a regex whose cost grows quadratically.
const consumers = {
  'errorhandler > accepts': ['errorhandler', 'accepts'],
  'express > accepts': ['express', 'accepts'],
  'st': ['st']
}

function resolveNegotiator (chain) {
  let dir = path.join(__dirname, '..')
  for (const name of chain) {
    dir = path.dirname(require.resolve(name + '/package.json', { paths: [dir] }))
  }
  return require.resolve('negotiator', { paths: [dir] })
}

const payload = 'a' + '-'.repeat(50000) + ' x'

for (const [label, chain] of Object.entries(consumers)) {
  tap.test(label + ' uses a negotiator that parses long headers quickly', t => {
    const Negotiator = require(resolveNegotiator(chain))
    const neg = new Negotiator({ headers: { accept: payload, 'accept-language': payload, 'accept-encoding': payload } })
    const start = Date.now()
    neg.mediaTypes()
    neg.languages()
    neg.preferredEncoding(['gzip', 'identity'])
    t.ok(Date.now() - start < 1000, 'parsed in ' + (Date.now() - start) + 'ms')
    t.end()
  })
}
