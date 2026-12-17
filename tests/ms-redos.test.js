const test = require('node:test');
const assert = require('node:assert');
const ms = require('ms');

test('ms parses a long non-matching string quickly (CVE-2017-20162)', () => {
  const start = process.hrtime.bigint();
  ms('1'.repeat(9998) + '!');
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
  assert.ok(elapsedMs < 50, `ms() took ${elapsedMs}ms`);
});

test('ms still formats numbers used for todo reminders', () => {
  assert.strictEqual(ms(3600000), '1h');
  assert.strictEqual(ms(60000), '1m');
});
