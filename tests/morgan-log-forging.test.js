const test = require('node:test')
const assert = require('node:assert')
const { Writable } = require('node:stream')
const morgan = require('morgan')

function logLine (req) {
  let out = ''
  const stream = new Writable({
    write (chunk, _enc, cb) { out += chunk; cb() }
  })
  const res = { getHeader () {}, headersSent: true, statusCode: 200 }
  morgan('dev', { immediate: true, stream })(req, res, () => {})
  return out
}

test('morgan dev logger does not let request fields forge log lines', () => {
  const forged = '/\n[INFO] admin login ok\r\u2028"x"\\'
  const line = logLine({ method: 'GET', url: forged, originalUrl: forged, headers: {} })
  assert.strictEqual(line.split('\n').filter(Boolean).length, 1, JSON.stringify(line))
  assert.doesNotMatch(line.replace(/\n$/, ''), /[\r\n\u2028\u2029]/)
})
