// Regression test for Zip Slip in POST /import (routes/index.js).
// Run with: npm run test:unit
var fs = require('fs');
var os = require('os');
var path = require('path');
var tap = require('tap');
var express = require('express');
var fileUpload = require('express-fileupload');
var AdmZip = require('adm-zip');
var mongoose = require('mongoose');

var savedTodos = [];
var Todo = mongoose.model('Todo', new mongoose.Schema({ content: String, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
Todo.prototype.save = function (cb) {
  savedTodos.push(this.content);
  if (cb) cb(null, this);
};

var routes = require('../routes');

var EXTRACT_DIR = '/tmp/extracted_files';
var FIXTURES = path.join(__dirname, '..', 'exploits');
var outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-slip-outside-'));
var outsideFile = path.join(path.dirname(EXTRACT_DIR), 'zip-slip-test-' + process.pid + '.txt');

function reset() {
  savedTodos = [];
  fs.rmSync(EXTRACT_DIR, { recursive: true, force: true });
  fs.rmSync(outsideFile, { force: true });
  fs.rmSync(path.join(outsideDir, 'pwned.txt'), { force: true });
}

function buildZip(entries) {
  var zip = new AdmZip();
  entries.forEach(function (entry, i) {
    zip.addFile('entry' + i, Buffer.from(entry.content));
    // addFile normalises names, so set the raw (possibly malicious) name afterwards.
    zip.getEntry('entry' + i).entryName = entry.name;
  });
  return zip.toBuffer();
}

var app = express();
app.use(fileUpload());
app.post('/import', routes.import);
var server = app.listen(0, '127.0.0.1');
var listening = new Promise(function (resolve) { server.once('listening', resolve); });

async function upload(buffer, filename) {
  await listening;
  var form = new FormData();
  form.append('importFile', new Blob([buffer]), filename);
  return fetch('http://127.0.0.1:' + server.address().port + '/import', { method: 'POST', body: form, redirect: 'manual' });
}

tap.tearDown(function () {
  server.close();
  reset();
  fs.rmSync(outsideDir, { recursive: true, force: true });
});

[
  { label: '../ traversal', name: '../' + path.basename(outsideFile), escaped: outsideFile },
  { label: 'nested ../ traversal', name: 'a/../../' + path.basename(outsideFile), escaped: outsideFile },
  { label: 'backslash traversal', name: '..\\' + path.basename(outsideFile), escaped: outsideFile },
  { label: 'absolute path', name: outsideFile, escaped: outsideFile },
].forEach(function (c) {
  tap.test('rejects zip entry with ' + c.label, async function (t) {
    reset();
    var res = await upload(buildZip([
      { name: 'backup.txt', content: 'legit' },
      { name: c.name, content: 'pwned' },
    ]), 'evil.zip');
    t.equal(res.status, 400);
    t.notOk(fs.existsSync(c.escaped), 'nothing written outside the extraction folder');
    t.notOk(fs.existsSync(path.join(EXTRACT_DIR, 'backup.txt')), 'archive rejected as a whole');
    t.same(savedTodos, []);
  });
});

tap.test('rejects bundled exploits/zip-slip/malicious_backup.zip', async function (t) {
  reset();
  var res = await upload(fs.readFileSync(path.join(FIXTURES, 'zip-slip', 'malicious_backup.zip')), 'malicious_backup.zip');
  t.equal(res.status, 400);
  t.notOk(fs.existsSync(path.join(EXTRACT_DIR, 'backup.txt')));
});

tap.test('rejects entries that would be written through a symlink in the extraction folder', async function (t) {
  reset();
  fs.mkdirSync(EXTRACT_DIR, { recursive: true });
  fs.symlinkSync(outsideDir, path.join(EXTRACT_DIR, 'link'));
  var res = await upload(buildZip([{ name: 'link/pwned.txt', content: 'pwned' }]), 'evil.zip');
  t.equal(res.status, 400);
  t.notOk(fs.existsSync(path.join(outsideDir, 'pwned.txt')));
});

tap.test('still extracts a legitimate zip (exploits/zip-slip/my_backup.zip)', async function (t) {
  reset();
  var res = await upload(fs.readFileSync(path.join(FIXTURES, 'zip-slip', 'my_backup.zip')), 'my_backup.zip');
  t.equal(res.status, 302);
  t.equal(res.headers.get('location'), '/');
  t.ok(fs.existsSync(path.join(EXTRACT_DIR, 'backup.txt')));
});

tap.test('still imports a plain CSV file', async function (t) {
  reset();
  var res = await upload(fs.readFileSync(path.join(FIXTURES, 'moment-todo-good.csv')), 'todos.csv');
  t.equal(res.status, 302);
  t.ok(savedTodos.length > 0, 'todos imported');
});
