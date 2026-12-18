const test = require('node:test');
const assert = require('node:assert');

const saved = [];
function FakeTodo(doc) {
  this.content = doc.content;
}
FakeTodo.prototype.save = function () {
  saved.push(this.content);
  return Promise.resolve(this);
};
require.cache[require.resolve('mongoose')] = {
  id: 'mongoose', loaded: true, exports: { model: () => FakeTodo },
};
const routes = require('../routes/index');

function create(content) {
  return new Promise((resolve, reject) => {
    const res = {
      setHeader() {},
      status() { return this; },
      send: resolve,
    };
    routes.create({ body: { content } }, res, reject);
  });
}

test('todo reminder is formatted with ms', async () => {
  await create('call mom in 2 hours');
  assert.strictEqual(saved.pop(), 'call mom [2h]');
});

test('overflowing reminder period does not block todo creation', async () => {
  await create('call mom in ' + '9'.repeat(400) + ' days');
  assert.strictEqual(saved.pop(), 'call mom');
});
