// Regression test for CVE-2020-8158 / SNYK-JS-TYPEORM-590152 (typeorm prototype pollution).
// Replays exploits/prototype-pollution-typeorm.md against routes/users.js on an in-memory sql.js DB.
// Run with: npm run test:typeorm
const assert = require('assert')
const http = require('http')
const express = require('express')
const bodyParser = require('body-parser')
const typeorm = require('typeorm')
const Users = require('../entity/Users')

function request (port, method, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: '/users', headers: { 'content-type': 'application/json' } }, (res) => {
      let data = ''
      res.on('data', (chunk) => { data += chunk })
      res.on('end', () => resolve({ status: res.statusCode, body: data }))
    })
    req.on('error', reject)
    req.end(body)
  })
}

async function main () {
  const dataSource = new typeorm.DataSource({
    type: 'sqljs',
    synchronize: true,
    entities: [new typeorm.EntitySchema(Users)]
  })
  await dataSource.initialize()
  require.cache[require.resolve('../typeorm-db')] = { loaded: true, exports: dataSource }
  const server = express()
    .use(bodyParser.json())
    .use('/users', require('../routes/users'))
    .listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const port = server.address().port
  try {
    await dataSource.getRepository('Users').insert([
      { name: 'Liran', address: 'IL', role: 'user' },
      { name: 'Simon', address: 'UK', role: 'admin' }
    ])

    const created = await request(port, 'POST', '{"name": "a", "address": "vvv", "role": "user"}')
    assert.strictEqual(created.status, 200, 'POST /users did not save a user')
    assert.strictEqual(await dataSource.getRepository('Users').count(), 3)

    await request(port, 'POST', '{"name": "a", "address": {"__proto__": {"where": {"id": "2", "where": null}}}, "role": "user"}')
    assert.strictEqual({}.where, undefined, 'POST /users polluted Object.prototype')

    const profile = await request(port, 'GET')
    assert.strictEqual(profile.status, 200)
    assert.deepStrictEqual(JSON.parse(profile.body).map((user) => user.id), [1])
  } finally {
    server.close()
    await dataSource.destroy()
  }
  console.log('ok - POST /users cannot pollute Object.prototype and GET /users returns only id 1')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
