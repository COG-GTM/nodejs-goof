const test = require('node:test');
const assert = require('node:assert');
const BSON = require('bson');

// CVE-2020-7610 / GHSA-4jwp-vfvf-657p: bson < 1.1.4 silently serialized objects
// with an unknown _bsontype as plain documents.
test('bson rejects objects with an unrecognized _bsontype', () => {
  const bson = new BSON();
  assert.throws(
    () => bson.serialize({ field: { _bsontype: 'NotARealType', value: 1 } }),
    /_bsontype/
  );
});
