// Zip Slip (CVE-2018-1002204) regression test for POST /import. Runs without MongoDB:
//   node --test tests/zip-slip.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const mongoose = require('mongoose');

mongoose.set('bufferCommands', false);
mongoose.model('Todo', new mongoose.Schema({ content: String, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String }));
const routes = require('../routes');

// Builds a stored (uncompressed) zip with raw entry names, since adm-zip sanitizes names on addFile.
function rawZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const nameBuf = Buffer.from(name);
    const data = Buffer.from(content);
    const crc = zlib.crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, end]);
}

function callImport(data) {
  return new Promise(function (resolve) {
    const res = {
      send: function (body) { resolve({ sent: body }); },
      redirect: function (url) { resolve({ redirected: url }); },
    };
    routes.import({ files: { importFile: { data: data } } }, res, function () {});
  });
}

test('adm-zip resolves to a version with the CVE-2018-1002204 fix (>= 0.4.11)', function () {
  const [major, minor, patch] = require('adm-zip/package.json').version.split('.').map(Number);
  assert.ok(major > 0 || minor > 4 || (minor === 4 && patch >= 11));
});

test('POST /import rejects a zip with a ../ entry and writes nothing outside /tmp/extracted_files', async function () {
  const escapeName = 'zip-slip-' + process.pid + '-' + Date.now() + '.txt';
  const escaped = path.join('/tmp', escapeName);
  try {
    const result = await callImport(rawZip([['../' + escapeName, 'pwned']]));
    assert.deepStrictEqual(result, { sent: 'Invalid zip entry path.' });
    assert.strictEqual(fs.existsSync(escaped), false);
  } finally {
    fs.rmSync(escaped, { force: true });
  }
});

test('POST /import rejects a zip with a backslash ..\\ entry', async function () {
  const result = await callImport(rawZip([['..\\zip-slip-' + process.pid + '.txt', 'pwned']]));
  assert.deepStrictEqual(result, { sent: 'Invalid zip entry path.' });
});

test('POST /import rejects a file entry that resolves to the extraction folder itself', async function () {
  const result = await callImport(rawZip([['.', 'blocks-future-imports']]));
  assert.deepStrictEqual(result, { sent: 'Invalid zip entry path.' });
});

test('POST /import still accepts a zip with safe entry names and a ./ root entry', async function () {
  const safeName = 'zip-slip-safe-' + process.pid + '-' + Date.now() + '.txt';
  const extracted = path.join('/tmp/extracted_files', safeName);
  try {
    const result = await callImport(rawZip([['./', ''], [safeName, 'safe']]));
    assert.deepStrictEqual(result, { redirected: '/' });
    assert.strictEqual(fs.readFileSync(extracted, 'ascii'), 'safe');
  } finally {
    fs.rmSync(extracted, { force: true });
  }
});

test('adm-zip extractAllTo keeps ../ entries inside the target folder', function () {
  const AdmZip = require('adm-zip');
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-slip-'));
  const target = path.join(base, 'out');
  try {
    new AdmZip(rawZip([['../escaped.txt', 'pwned']])).extractAllTo(target, true);
    assert.strictEqual(fs.existsSync(path.join(base, 'escaped.txt')), false);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});
