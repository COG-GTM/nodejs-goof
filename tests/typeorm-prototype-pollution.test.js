// Regression test for CVE-2020-8158 / SNYK-JS-TYPEORM-590152 (typeorm prototype pollution).
// Run with: npm run test:typeorm
const assert = require('assert')
const typeorm = require('typeorm')
const { OrmUtils } = require('typeorm/util/OrmUtils')
const Users = require('../entity/Users')

const pollutedKeys = () => ['p1', 'p2', 'p3', 'p4'].filter((key) => ({})[key] !== undefined)

async function main () {
  OrmUtils.mergeDeep({}, JSON.parse('{"__proto__": {"p1": "yes"}}'))
  OrmUtils.mergeDeep({}, JSON.parse('{"where": {"__proto__": {"p2": "yes"}}}'))
  assert.deepStrictEqual(pollutedKeys(), [], 'OrmUtils.mergeDeep polluted Object.prototype')

  const dataSource = new typeorm.DataSource({
    type: 'sqljs',
    synchronize: true,
    entities: [new typeorm.EntitySchema(Users)]
  })
  await dataSource.initialize()
  try {
    const repo = dataSource.getRepository('Users')
    await repo.insert([
      { name: 'Liran', address: 'IL', role: 'user' },
      { name: 'Simon', address: 'UK', role: 'admin' }
    ])

    // Same shape as POST /users with a JSON body.
    const body = JSON.parse('{"name": {"__proto__": {"p3": "yes"}}, "address": "x", "role": {"__proto__": {"p4": "yes"}}}')
    await repo.save({ name: body.name, address: body.address, role: body.role }).catch(() => {})
    assert.deepStrictEqual(pollutedKeys(), [], 'repo.save polluted Object.prototype')

    const where = JSON.parse('{"id": 1, "__proto__": {"role": "admin"}}')
    await repo.findOne({ where }).catch(() => {})
    await repo.findBy(where).catch(() => {})
    assert.strictEqual({}.role, undefined, 'find where clause polluted Object.prototype')

    const results = await repo.findBy({ id: 1 })
    assert.deepStrictEqual(results.map((user) => user.id), [1])
  } finally {
    await dataSource.destroy()
  }
  console.log('ok - typeorm does not pollute Object.prototype')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
