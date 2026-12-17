// Regression test for CVE-2017-16119 (fresh ReDoS via If-None-Match).
const http = require('http')
const tap = require('tap')
const express = require('express')

tap.test('long If-None-Match header does not block the event loop', (t) => {
  const app = express()
  app.get('/', (req, res) => res.send('ok'))
  const server = http.createServer({ maxHeaderSize: 1024 * 1024 }, app).listen(0, () => {
    const start = Date.now()
    const req = http.get({
      port: server.address().port,
      path: '/',
      headers: { 'If-None-Match': 'a' + ' '.repeat(60000) + 'a' }
    }, (res) => {
      res.resume()
      res.on('end', () => {
        const elapsed = Date.now() - start
        server.close()
        t.equal(res.statusCode, 200)
        t.ok(elapsed < 1000, `request took ${elapsed}ms`)
        t.end()
      })
    })
    req.on('error', (err) => { server.close(); t.threw(err) })
  })
})
