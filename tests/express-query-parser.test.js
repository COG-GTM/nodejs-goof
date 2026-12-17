const tap = require('tap')
const http = require('http')
const express = require('express')

function request (app, path, headers) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const req = http.get({ port: server.address().port, path, headers, timeout: 2000 }, res => {
        let body = ''
        res.on('data', chunk => { body += chunk })
        res.on('end', () => { server.close(); resolve({ status: res.statusCode, headers: res.headers, body }) })
      })
      req.on('timeout', () => req.destroy(new Error('request timed out')))
      req.on('error', err => { server.close(); reject(err) })
    })
  })
}

function queryApp () {
  const app = express()
  app.get('/', (req, res) => res.json(req.query))
  return app
}

tap.test('query parser drops __proto__ keys (CVE-2022-24999)', async t => {
  const res = await request(queryApp(), '/?a[__proto__]=b&a[__proto__]&a[length]=100000000')
  t.equal(res.status, 200)
  t.same(JSON.parse(res.body), { a: { length: '100000000' } })
})

tap.test('query parser keeps Object.prototype-named keys as plain fields (CVE-2022-24999)', async t => {
  const res = await request(queryApp(), '/?a[toString]=b&a[x]=1')
  t.equal(res.status, 200)
  t.same(JSON.parse(res.body), { a: { toString: 'b', x: '1' } }, 'prototype-named key is kept as a plain field, not merged into an array')
})

tap.test('res.redirect does not render the target as an HTML link (CVE-2024-43796)', async t => {
  const app = express()
  app.get('/r', (req, res) => res.redirect(req.query.u))
  const target = 'javascript:alert(1)//"><img src=x onerror=alert(1)>'
  const res = await request(app, '/r?u=' + encodeURIComponent(target), { accept: 'text/html' })
  t.equal(res.status, 302)
  t.notMatch(res.body, /<a href=/)
  t.notMatch(res.body, /<img/)
})
