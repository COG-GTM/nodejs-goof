const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const http = require('http')
const express = require('express')
const bodyParser = require('body-parser')
const hbs = require('hbs')
const mongoose = require('mongoose')

mongoose.model('Todo', new mongoose.Schema({}))
mongoose.model('User', new mongoose.Schema({}))
const routes = require('../routes')

const MARKER = 'SECRET-LAYOUT-MARKER'

function startApp () {
  const app = express()
  app.engine('hbs', hbs.__express)
  app.set('views', path.join(__dirname, '..', 'views'))
  app.use(bodyParser.json())
  app.post('/account_details', routes.save_account_details)
  return new Promise(resolve => {
    const server = app.listen(0, () => resolve(server))
  })
}

function post (port, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body)
    const req = http.request({
      port,
      method: 'POST',
      path: '/account_details',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    }, res => {
      let out = ''
      res.on('data', c => { out += c })
      res.on('end', () => resolve(out))
    })
    req.on('error', reject)
    req.end(data)
  })
}

test('POST /account_details ignores a caller-supplied layout', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goof-layout-'))
  const secret = path.join(dir, 'secret.hbs')
  fs.writeFileSync(secret, MARKER + ' {{{body}}}')
  const server = await startApp()
  try {
    const html = await post(server.address().port, {
      firstname: 'Alice',
      lastname: 'Smith',
      country: 'IL',
      phone: '0501234567',
      email: 'alice@example.com',
      layout: path.relative(path.join(__dirname, '..', 'views'), secret)
    })
    assert.ok(html.includes('Account details for: Alice'), 'profile is rendered')
    assert.ok(!html.includes(MARKER), 'caller-supplied layout file must not be rendered')
  } finally {
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
