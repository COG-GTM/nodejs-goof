const test = require('node:test')
const assert = require('node:assert')
const http = require('node:http')
const { Writable } = require('node:stream')
const express = require('express')
const morgan = require('morgan')

test('morgan dev logger does not let request fields forge log lines', async () => {
  const forged = '/\n[INFO] admin login ok\r\u2028"x"\\'
  let out = ''
  const stream = new Writable({
    write (chunk, _enc, cb) { out += chunk; cb() }
  })
  const app = express()
  app.use((req, res, next) => { req.originalUrl = forged; next() })
  app.use(morgan('dev', { stream }))
  app.get('*', (req, res) => res.send('ok'))

  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    await new Promise((resolve, reject) => {
      http.get({ port: server.address().port, path: '/' }, (res) => {
        res.resume()
        res.on('end', resolve)
      }).on('error', reject)
    })
    await new Promise((resolve) => setImmediate(resolve))
  } finally {
    server.close()
  }

  assert.strictEqual(out.split('\n').filter(Boolean).length, 1, JSON.stringify(out))
  assert.doesNotMatch(out.replace(/\n$/, ''), /[\r\n\u2028\u2029]/)
  assert.ok(out.includes('\\"x\\"\\\\'), 'quotes and backslashes are escaped: ' + JSON.stringify(out))
  assert.match(out.replace(/\u001b\[\d+m/g, '').trim(), /^GET \/.*\[INFO\] admin login ok.* 200 \d+\.\d+ ms - 2$/)
})
