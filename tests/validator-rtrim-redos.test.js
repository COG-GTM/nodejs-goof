const test = require('tap').test
const validator = require('validator')

// CVE-2021-3765: rtrim was quadratic on long whitespace runs (routes/index.js account_details)
test('validator.rtrim handles long whitespace runs in linear time', function (t) {
  const payload = 'a' + ' '.repeat(100000) + 'b'
  const start = process.hrtime.bigint()
  const result = validator.rtrim(payload)
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6

  t.equal(result, payload)
  t.equal(validator.rtrim('name   '), 'name')
  t.ok(elapsedMs < 100, 'rtrim took ' + elapsedMs.toFixed(2) + ' ms')
  t.end()
})
