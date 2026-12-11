// Regression test for NoSQL operator injection in POST /login.
// Run with: npm run test:unit
const tap = require('tap')
const http = require('http')
const mongoose = require('mongoose')
const express = require('express')
const bodyParser = require('body-parser')
const session = require('express-session')

mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }))
const User = mongoose.model('User', new mongoose.Schema({ username: String, password: String }))

const ADMIN = { username: 'admin@snyk.io', password: 'test-password' }

// Minimal in-memory stand-in for Mongo's matching of a single field condition.
function matches (value, condition) {
  if (condition === null || typeof condition !== 'object') return value === condition
  return Object.keys(condition).every(function (op) {
    const arg = condition[op]
    switch (op) {
      case '$eq': return value === arg
      case '$ne': return value !== arg
      case '$gt': return value > arg
      case '$regex': return new RegExp(arg).test(value)
      default: throw new Error('unsupported operator ' + op)
    }
  })
}

let findCalls = 0
User.find = function (query, cb) {
  findCalls++
  if (query.username.$eq === 'dberror@snyk.io') return process.nextTick(cb, new Error('db down'))
  const users = [ADMIN].filter(function (user) {
    return Object.keys(query).every(function (field) { return matches(user[field], query[field]) })
  })
  process.nextTick(cb, null, users)
}

const routes = require('../routes')
const app = express()
app.use(session({ secret: 'test', resave: false, saveUninitialized: false }))
app.use(bodyParser.json())
app.use(bodyParser.urlencoded({ extended: false }))
app.post('/login', routes.loginHandler)
app.use(function (err, req, res, next) { res.status(500).send() })

function post (port, body, type) {
  const payload = type === 'form' ? body : JSON.stringify(body)
  return new Promise(function (resolve, reject) {
    const req = http.request({
      port: port,
      method: 'POST',
      path: '/login',
      headers: { 'Content-Type': type === 'form' ? 'application/x-www-form-urlencoded' : 'application/json' }
    }, function (res) {
      res.resume()
      res.on('end', function () { resolve({ status: res.statusCode, location: res.headers.location }) })
    })
    req.on('error', reject)
    req.end(payload)
  })
}

tap.test('POST /login', function (t) {
  const server = http.createServer(app).listen(0, function () {
    const port = server.address().port
    t.tearDown(function () { server.close() })

    const injections = [
      ['password {"$gt": ""}', { username: ADMIN.username, password: { $gt: '' } }],
      ['password {"$ne": "x"}', { username: ADMIN.username, password: { $ne: 'x' } }],
      ['password {"$regex": ".*"}', { username: ADMIN.username, password: { $regex: '.*' } }],
      ['password array', { username: ADMIN.username, password: [ADMIN.password] }],
      ['username {"$gt": ""} with real password', { username: { $gt: '' }, password: ADMIN.password }],
      ['username and password {"$gt": ""}', { username: { $gt: '' }, password: { $gt: '' } }],
      ['missing password', { username: ADMIN.username }]
    ]

    injections.reduce(function (prev, item) {
      return prev.then(function () {
        findCalls = 0
        return post(port, item[1]).then(function (res) {
          t.equal(res.status, 401, item[0] + ' is rejected')
          t.equal(findCalls, 0, item[0] + ' never reaches the database')
        })
      })
    }, Promise.resolve())
      .then(function () { return post(port, { username: ADMIN.username, password: 'wrong' }) })
      .then(function (res) { t.equal(res.status, 401, 'wrong password is rejected') })
      .then(function () { return post(port, { username: 'dberror@snyk.io', password: 'x' }) })
      .then(function (res) { t.equal(res.status, 500, 'database error is passed to the error handler') })
      .then(function () { return post(port, ADMIN) })
      .then(function (res) {
        t.equal(res.status, 302, 'valid JSON login succeeds')
        t.equal(res.location, '/admin', 'valid JSON login redirects to /admin')
      })
      .then(function () { return post(port, 'username=admin%40snyk.io&password=test-password', 'form') })
      .then(function (res) {
        t.equal(res.status, 302, 'valid form login succeeds')
        t.equal(res.location, '/admin', 'valid form login redirects to /admin')
      })
      .then(function () { t.end() }, t.threw)
  })
})
