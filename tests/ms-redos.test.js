const test = require('node:test');
const assert = require('node:assert');
const ms = require('ms');

// CVE-2017-20162: ms < 2.0.0 parses long crafted strings with a backtracking regex.
test('ms rejects long crafted input without slow regex backtracking', () => {
  const payload = '1'.repeat(9999) + '!';
  const start = process.hrtime.bigint();
  const result = ms(payload);
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;

  assert.strictEqual(result, undefined);
  assert.ok(elapsedMs < 50, `ms() took ${elapsedMs}ms on crafted input`);
});

test('ms still formats numeric periods used by todo reminders', () => {
  assert.strictEqual(ms(60000), '1m');
  assert.strictEqual(ms(3600000), '1h');
});
