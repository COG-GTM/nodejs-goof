var tap = require('tap');
var fs = require('fs');
var os = require('os');
var path = require('path');
var mongoose = require('mongoose');
var AdmZip = require('adm-zip');

mongoose.model('Todo', new mongoose.Schema({ content: Buffer, updated_at: Date }));
mongoose.model('User', new mongoose.Schema({ username: String, password: String }));
var routes = require('../routes');

function fakeRes() {
  var res = { statusCode: 200, body: undefined };
  res.status = function (code) { res.statusCode = code; return res; };
  res.send = function (body) { res.body = body; return res; };
  return res;
}

tap.test('import rejects zip entries that escape the extraction folder', function (t) {
  var outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'goof-zip-slip-'));
  var outsideFile = path.join(outsideDir, 'pwned');
  var insideName = path.basename(outsideDir) + '.txt';
  var insideFile = path.join('/tmp/extracted_files', insideName);
  var zip = new AdmZip();
  zip.addFile(insideName, Buffer.from('safe'));
  zip.addFile('placeholder', Buffer.from('pwned'));
  zip.getEntry('placeholder').entryName = '../..' + outsideFile;
  var zipData = zip.toBuffer();
  t.ok(new AdmZip(zipData).getEntry('../..' + outsideFile), 'crafted traversal entry is present');

  var res = fakeRes();
  try {
    routes.import({ files: { importFile: { data: zipData } } }, res);
  } catch (e) {
    t.fail('import threw: ' + e.message);
  }

  t.equal(res.statusCode, 400);
  t.notOk(fs.existsSync(outsideFile), 'no file written outside /tmp/extracted_files');
  t.notOk(fs.existsSync(insideFile), 'rejected archive is not extracted at all');
  fs.rmSync(outsideDir, { recursive: true, force: true });
  t.end();
});
