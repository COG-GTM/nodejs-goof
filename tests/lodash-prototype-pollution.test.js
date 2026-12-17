const test = require('node:test');
const assert = require('node:assert');
const _ = require('lodash');

test('_.merge does not pollute Object.prototype via __proto__ (PUT /chat)', () => {
  const message = { icon: '👋' };
  const body = JSON.parse('{"message": {"__proto__": {"canDelete": true}, "text": "hi"}}');

  _.merge(message, body.message, { id: 1, timestamp: Date.now(), userName: 'user' });

  assert.strictEqual(({}).canDelete, undefined);
  assert.strictEqual(message.text, 'hi');
});

test('_.defaultsDeep does not pollute Object.prototype via constructor.prototype', () => {
  _.defaultsDeep({}, JSON.parse('{"constructor": {"prototype": {"polluted": true}}}'));

  assert.strictEqual(({}).polluted, undefined);
});
